// Decides which notes are hit (SPEC-001, F-21 to F-25). The rules follow YARG's behavior as described in RES-007.
// All times are seconds of the song, on the scale of the notes, with the calibration already subtracted.
import type { LaneFret, Note } from "../chart/chart";
import { bitOf, bitsOf, fretsFit, isPart } from "./frets";
import { createSustains } from "./sustains";
import { EXTRA_STRUM_ALLOWED, LATEST_ARRIVAL, ROUNDING, STRUM_WAIT, STRUM_WAIT_BEFORE_WINDOW, WINDOW } from "./timing";

/** With `needsNoStrum`, pressing a fret also hits notes that are normally strummed (Optional Strumming, F-39). */
export type Press =
  | { kind: "fret down" | "fret up"; fret: LaneFret; seconds: number; needsNoStrum?: boolean }
  | { kind: "strum"; seconds: number };

type JudgedNote = Note & { opens: number; closes: number };
type Verdict = "hit" | "missed";

export function createJudge(track: readonly Note[]) {
  const notes = track.map((note): JudgedNote => {
    return { ...note, opens: note.seconds - WINDOW - ROUNDING, closes: note.seconds + WINDOW + ROUNDING };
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
  /** After a wrong fret, the next note needs its strum, also as a HOPO or tap (SPEC-009, F-25). */
  let isBlocked = false;
  let longestCombo = 0;
  const sustains = createSustains(notes);

  const nextNote = () => notes[verdicts.length];

  function miss() {
    verdicts.push("missed");
    combo = 0;
    restingSinceStrum = false;
    isBlocked = false;
  }

  function hit(index: number, strummed: boolean, seconds: number) {
    while (verdicts.length < index) miss();
    const note = notes[index];
    const byFretAlone = !strummed && note?.type === "strum";
    strumMayFollow = byFretAlone ? note : null;
    verdicts.push("hit");
    hits++;
    combo++;
    longestCombo = Math.max(longestCombo, combo);
    isBlocked = false;
    restingSinceStrum = strummed || byFretAlone;
    strumWaitsUntil = null;
    if (!strummed && !byFretAlone) extraStrumUntil = seconds + EXTRA_STRUM_ALLOWED + ROUNDING;
    sustains.begin(index, seconds);
  }

  function strumWasWrong(seconds: number) {
    strumWaitsUntil = null;
    if (verdicts.length === 0 || (!nextNote() && !sustains.isPlaying)) return;
    wrongStrums++;
    combo = 0;
    sustains.dropAll(seconds);
  }

  /** Frets that stay down for a sustain do not count for the next note, unless it fits only with them. */
  const fits = (note: Note) => fretsFit(note, held & ~sustains.fretsUnderNext) || fretsFit(note, held);

  /** Whether a fret alone can hit the note. */
  function needsNoStrumNow({ type }: Note, index: number, isOptional: boolean) {
    if (type === "strum") return isOptional;
    return !isBlocked && (isOptional || type === "tap" || combo > 0 || index === 0);
  }

  /**
   * Hits the first note that this press can hit. A fret needs a HOPO, a tap, or a strum that waits for it, unless it
   * needs no strum at all.
   */
  function tryToHit(seconds: number, strummed: boolean, needsNoStrum = false) {
    const next = nextNote();
    // The frets of a chord never go down at the same moment, and the first one must not hit a later note
    const beginsChord =
      needsNoStrum && !strummed && next !== undefined && isPart(next, held & ~sustains.fretsUnderNext);
    const end = combo > 0 || beginsChord ? verdicts.length + 1 : notes.length; // With a combo, only the next note
    for (let index = verdicts.length; index < end; index++) {
      const note = notes[index];
      if (!note || note.opens > seconds) return false;
      if ((strummed || needsNoStrumNow(note, index, needsNoStrum)) && fits(note)) {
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
    if (!restingSinceStrum || !note || !fits(note)) return undefined;
    return note.type === "tap" || (note.type === "hopo" && combo > 0) ? note : undefined;
  }

  /** Applies everything that happens by itself before this time, in order. */
  function settle(until: number) {
    for (;;) {
      const closes = nextNote()?.closes ?? Number.POSITIVE_INFINITY;
      const restingHit = restingNote()?.seconds ?? Number.POSITIVE_INFINITY;
      const strumEnds = strumWaitsUntil ?? Number.POSITIVE_INFINITY;
      const first = Math.min(closes, restingHit, strumEnds);
      if (first >= until) break;
      sustains.settle(first);
      if (first === restingHit) hit(verdicts.length, false, first);
      else if (first === strumEnds) strumWasWrong(first);
      else miss();
    }
    sustains.settle(until);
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
    if (strumWaitsUntil !== null) strumWasWrong(seconds);
    const mayBeExtra = seconds <= extraStrumUntil;
    extraStrumUntil = Number.NEGATIVE_INFINITY;
    if (tryToHit(seconds, true) || mayBeExtra) return;
    const note = nextNote();
    const wait = note && note.opens <= seconds ? STRUM_WAIT : STRUM_WAIT_BEFORE_WINDOW;
    strumWaitsUntil = seconds + wait + ROUNDING;
  }

  /** The highest fret that is down has changed to one that the next note does not have. */
  function isWrongFret(fret: LaneFret, before: number, seconds: number) {
    const note = nextNote();
    if (!note || verdicts.length === 0 || note.opens > seconds) return false;
    return before !== 0 && bitOf(fret) > before && (held & bitsOf(note.frets)) === 0;
  }

  function moveFret(fret: LaneFret, down: boolean, seconds: number, needsNoStrum: boolean) {
    const after = down ? held | bitOf(fret) : held & ~bitOf(fret);
    if (after === held) return;
    // The frets were right until now, so the note must not get lost
    const resting = restingNote();
    if (resting && resting.opens <= seconds) hit(verdicts.length, false, seconds);
    const before = held;
    held = after;
    restingSinceStrum = false;
    isBlocked ||= down && isWrongFret(fret, before, seconds);
    tryToHit(seconds, strumWaitsUntil !== null, down && needsNoStrum);
    sustains.hold(held, seconds);
  }

  return {
    /** Presses of one device arrive in order. Each is judged by its own time, also if it arrives late. */
    press(press: Press) {
      settle(press.seconds);
      if (press.kind === "strum") strum(press.seconds);
      else moveFret(press.fret, press.kind === "fret down", press.seconds, press.needsNoStrum ?? false);
    },

    /** While the song waits, frets move without hitting anything. They count from this time on. */
    takeFret(fret: LaneFret, isDown: boolean, seconds: number) {
      const after = isDown ? held | bitOf(fret) : held & ~bitOf(fret);
      if (after === held) return;
      held = after;
      restingSinceStrum = false;
      sustains.hold(held, seconds);
    },

    /** Call this in every frame. Notes count as missed only when no press for them can still arrive. */
    update: (songSeconds: number) => settle(songSeconds - LATEST_ARRIVAL),

    /** Judges what is left when the song is over. */
    finish: () => settle(Number.POSITIVE_INFINITY),

    get state() {
      return { combo, hits, misses: verdicts.length - hits, wrongStrums };
    },

    get longestCombo() {
      return longestCombo;
    },

    /** Sustains that were let go too early. */
    drops: sustains.drops,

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

    /** Average and scatter (standard deviation) of the presses that hit, from this one on. Null without any. */
    timing(first = 0) {
      const counted = errors.slice(first);
      if (counted.length === 0) return null;
      const average = counted.reduce((sum, error) => sum + error, 0) / counted.length;
      const variance = counted.reduce((sum, error) => sum + (error - average) ** 2, 0) / counted.length;
      return { averageSeconds: average, scatterSeconds: Math.sqrt(variance) };
    },
  };
}
