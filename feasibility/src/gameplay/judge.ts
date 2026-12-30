// Decides which notes are hit (SPEC-001, F-21 to F-25). The rules follow YARG's behavior as described in RES-007.
// All times are seconds of the song, on the scale of the notes, with the calibration already subtracted.
import type { Fret, Note } from "../../../src/chart/chart";

/** With `needsNoStrum`, pressing a fret also hits notes that are normally strummed (Optional Strumming, F-39). */
export type Press =
  | { kind: "fret down" | "fret up"; fret: Exclude<Fret, 0>; seconds: number; needsNoStrum?: boolean }
  | { kind: "strum"; seconds: number };

export const windowSeconds = 0.07; // To each side of a note
const strumWait = 0.05; // For the right frets after a strum
const strumWaitBeforeWindow = 0.025;
const extraStrumAllowed = 0.08; // After a HOPO or tap that was hit without a strum
/** Presses may reach the game this late. The longest delay seen was about 20 ms (SPK-021). */
export const latestArrival = 0.05;
const rounding = 1e-6; // Exactly 70 ms must hit, although 10.07 - 10 is a little more than 0.07

type JudgedNote = Note & { opens: number; closes: number };
type Verdict = "hit" | "missed";

/** One bit per fret, without the open note. */
const bit = (fret: Fret) => (fret === 0 ? 0 : 1 << (fret - 1));

function fretsFit(note: Note, held: number) {
  const wanted = note.frets.reduce((bits, { fret }) => bits | bit(fret), 0);
  if (held === wanted) return true;
  if (note.frets[0]?.fret === 0 || (note.frets.length > 1 && note.type === "strum")) return false;
  return (held ^ wanted) < (wanted & -wanted); // The only differences are below the lowest fret of the note
}

/** Whether only frets of this note are held. */
function isPart(note: Note, held: number) {
  const wanted = note.frets.reduce((bits, { fret }) => bits | bit(fret), 0);
  return (held & ~wanted) === 0;
}

export function createJudge(track: readonly Note[]) {
  const notes = track.map((note): JudgedNote => {
    return { ...note, opens: note.seconds - windowSeconds - rounding, closes: note.seconds + windowSeconds + rounding };
  });
  const verdicts: Verdict[] = []; // One for each note before `next`
  const errors: number[] = []; // Seconds, negative if early
  let held = 0;
  let combo = 0;
  let hits = 0;
  let wrongStrums = 0;
  /** The end of the time in which a strum may still find its frets. */
  let strumWaitsUntil: number | null = null;
  let extraStrumUntil = Number.NEGATIVE_INFINITY;
  /** A note to strum that was hit by its fret alone. The strum of a player who strums anyway may still follow. */
  let strumMayFollow: JudgedNote | null = null;
  /** The last note was strummed, and no fret has moved since. */
  let restingSinceStrum = false;

  const nextNote = () => notes[verdicts.length];

  function miss() {
    verdicts.push("missed");
    combo = 0;
    restingSinceStrum = false;
  }

  function hit(index: number, strummed: boolean, seconds: number) {
    while (verdicts.length < index) miss();
    const note = notes[index];
    const byFretAlone = !strummed && note?.type === "strum";
    strumMayFollow = byFretAlone ? note : null;
    verdicts.push("hit");
    hits++;
    combo++;
    restingSinceStrum = strummed || byFretAlone;
    strumWaitsUntil = null;
    if (!strummed && !byFretAlone) extraStrumUntil = seconds + extraStrumAllowed + rounding;
  }

  function strumWasWrong() {
    strumWaitsUntil = null;
    if (verdicts.length === 0 || !nextNote()) return;
    wrongStrums++;
    combo = 0;
  }

  /**
   * Hits the first note that this press can hit. A fret needs a HOPO, a tap, or a strum that waits for it, unless it
   * needs no strum at all.
   */
  function tryToHit(seconds: number, strummed: boolean, needsNoStrum = false) {
    const next = nextNote();
    // The frets of a chord never go down at the same moment, and the first one must not hit a later note
    const beginsChord = needsNoStrum && !strummed && next !== undefined && isPart(next, held);
    for (let index = verdicts.length; index < notes.length; index++) {
      const note = notes[index];
      if (!note || note.opens > seconds) return false;
      const isNext = index === verdicts.length;
      if (!isNext && (combo > 0 || beginsChord)) return false;
      const withoutStrum = needsNoStrum || note.type === "tap" || (note.type === "hopo" && (combo > 0 || index === 0));
      if ((strummed || withoutStrum) && fretsFit(note, held)) {
        errors.push(seconds - note.seconds);
        hit(index, strummed, seconds);
        return true;
      }
    }
    return false;
  }

  /** A HOPO or tap whose frets are still down from a strummed note. There is no press to measure. */
  function restingNote() {
    const note = nextNote();
    if (!restingSinceStrum || !note || !fretsFit(note, held)) return undefined;
    return note.type === "tap" || (note.type === "hopo" && combo > 0) ? note : undefined;
  }

  /** Applies everything that happens by itself before this time, in order. */
  function settle(until: number) {
    for (let note = nextNote(); note; note = nextNote()) {
      const restingHit = restingNote()?.seconds ?? Number.POSITIVE_INFINITY;
      const strumEnds = strumWaitsUntil ?? Number.POSITIVE_INFINITY;
      const first = Math.min(note.closes, restingHit, strumEnds);
      if (first >= until) return;
      if (first === restingHit) hit(verdicts.length, false, first);
      else if (first === strumEnds) strumWasWrong();
      else miss();
    }
  }

  /** Whether this strum belongs to the note that its fret already hit, and not to the next one. */
  function followsItsFret(seconds: number) {
    const played = strumMayFollow;
    strumMayFollow = null;
    if (!played || seconds > played.closes) return false;
    const next = nextNote();
    return !next || seconds - played.seconds < next.seconds - seconds;
  }

  function strum(seconds: number) {
    if (followsItsFret(seconds)) return;
    if (strumWaitsUntil !== null) strumWasWrong();
    const mayBeExtra = seconds <= extraStrumUntil;
    extraStrumUntil = Number.NEGATIVE_INFINITY;
    if (tryToHit(seconds, true) || mayBeExtra) return;
    const note = nextNote();
    const wait = note && note.opens <= seconds ? strumWait : strumWaitBeforeWindow;
    strumWaitsUntil = seconds + wait + rounding;
  }

  function moveFret(fret: Fret, down: boolean, seconds: number, needsNoStrum: boolean) {
    const after = down ? held | bit(fret) : held & ~bit(fret);
    if (after === held) return;
    // The frets were right until now, so the note must not get lost
    const resting = restingNote();
    if (resting && resting.opens <= seconds) hit(verdicts.length, false, seconds);
    held = after;
    restingSinceStrum = false;
    tryToHit(seconds, strumWaitsUntil !== null, down && needsNoStrum);
  }

  return {
    /** Presses of one device arrive in order. Each is judged by its own time, also if it arrives late. */
    press(press: Press) {
      settle(press.seconds);
      if (press.kind === "strum") strum(press.seconds);
      else moveFret(press.fret, press.kind === "fret down", press.seconds, press.needsNoStrum ?? false);
    },

    /** Call this in every frame. Notes count as missed only when no press for them can still arrive. */
    update: (songSeconds: number) => settle(songSeconds - latestArrival),

    /** Judges what is left when the song is over. */
    finish: () => settle(Number.POSITIVE_INFINITY),

    get state() {
      return { combo, hits, misses: verdicts.length - hits, wrongStrums };
    },

    /** Whether the window of the next note is open. */
    canHitAt(seconds: number) {
      const note = nextNote();
      return note !== undefined && note.opens <= seconds;
    },

    /** Between each press that hit and its note, in seconds, negative if early. */
    errors: errors as readonly number[],

    /** One verdict for each judged note, in the order of the notes. */
    get verdicts(): readonly Verdict[] {
      return verdicts;
    },

    /** Average and scatter (standard deviation) of the hits that had a press, or null without any. */
    timing() {
      if (errors.length === 0) return null;
      const average = errors.reduce((sum, error) => sum + error, 0) / errors.length;
      const variance = errors.reduce((sum, error) => sum + (error - average) ** 2, 0) / errors.length;
      return { averageSeconds: average, scatterSeconds: Math.sqrt(variance) };
    },
  };
}
