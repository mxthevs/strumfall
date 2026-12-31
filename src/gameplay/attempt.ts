// One attempt at a song. Turns the place that is heard into the time of the notes, and judges presses there (SPEC-001,
// F-13, F-22, and F-28). "Heard" is always in seconds of the audio.
import { FRETS, type Fret, type LaneFret, type Note } from "../chart/chart";
import { createJudge } from "./judge";
import { LATEST_ARRIVAL, WINDOW } from "./timing";

/** In milliseconds, as the calibration gives them. */
export type Corrections = { sound: number; picture: number };
export type Move = { kind: "fret down" | "fret up"; fret: LaneFret; needsNoStrum?: boolean } | { kind: "strum" };

/** The rest of a sustain that was let go, from this time in the picture on. */
export type ShownDrop = { fret: Fret; shownAt: number };

export function createAttempt(notes: readonly Note[], offsetMs: number) {
  const judge = createJudge(notes);
  const offset = offsetMs / 1000;
  const lastEnd = notes.reduce((last, { frets }) => Math.max(last, ...frets.map(({ end }) => end.seconds)), 0);
  /** The time in the picture at which each verdict was first shown. */
  const shownAt: number[] = [];
  /** Where the song goes on after a pause, in the picture, and how many notes were judged before it. */
  let continued: { seconds: number; judged: number } | null = null;
  /** For each note whose sustain was let go, when that was first shown for each fret. */
  const drops = new Map<number, ShownDrop[]>();
  let from: number | null = null;
  let sound = 0;
  let firstWithSound = 0; // The first press that was corrected with this value
  let picture = 0;
  const pressed = (heard: number) => heard - offset - sound; // Where the player meant to press
  const drawn = (heard: number) => heard - offset + picture;

  /** The judge gives them in the order in which they were found. */
  let shownDrops = 0;
  function showDrops(at: number) {
    for (const { note, fret } of judge.drops.slice(shownDrops)) {
      const drop = { fret, shownAt: at };
      const others = drops.get(note);
      if (others) others.push(drop);
      else drops.set(note, [drop]);
    }
    shownDrops = judge.drops.length;
  }

  const begin = Math.min(0, (notes[0]?.seconds ?? 0) + offset);

  return {
    notes,
    /** Where the song begins: earlier than its audio if a note comes before that. */
    begin,

    /** Before the song starts or continues at this place. The frets may have moved since the pause. */
    start(place: number, corrections: Corrections, held: readonly boolean[]) {
      const isFirst = from === null || place <= begin;
      from = place;
      if (corrections.sound / 1000 !== sound) firstWithSound = judge.errors.length;
      sound = corrections.sound / 1000;
      picture = corrections.picture / 1000;
      const judged = judge.verdicts.length;
      continued = isFirst ? null : { seconds: drawn(place), judged };
      shownAt.fill(Number.NEGATIVE_INFINITY); // The song goes back, and must not show these hits again
      for (const drop of [...drops.values()].flat()) drop.shownAt = Number.NEGATIVE_INFINITY;
      for (const fret of FRETS) judge.takeFret(fret, held[fret - 1] ?? false, pressed(place));
    },

    press(move: Move, heard: number) {
      const seconds = pressed(heard);
      const place = from ?? 0;
      const isEarly = heard < place;
      if (isEarly && continued) {
        // The song plays again up to the place of the pause. Until then only the frets are taken over (F-16)
        if (move.kind !== "strum") judge.takeFret(move.fret, move.kind === "fret down", pressed(place));
        return;
      }
      // A strum in the countdown is not wrong, but the first notes can already be hit
      if (move.kind === "strum" && isEarly && !judge.canHitAt(seconds)) return;
      judge.press({ ...move, seconds });
    },

    /** Once in every frame. */
    update(heard: number) {
      judge.update(pressed(heard));
      while (shownAt.length < judge.verdicts.length) shownAt.push(drawn(heard));
      showDrops(drawn(heard));
    },

    /** From here on, no press can change anything, and the last sustain is over. */
    get end() {
      return lastEnd + offset + WINDOW + LATEST_ARRIVAL + Math.max(0, sound);
    },
    finish: judge.finish,

    /** The time of the notes that belongs at the strikeline. */
    drawn,
    shownAt: shownAt as readonly number[],
    drops: drops as ReadonlyMap<number, readonly ShownDrop[]>,
    get continued() {
      return continued;
    },
    get verdicts() {
      return judge.verdicts;
    },
    get state() {
      return judge.state;
    },
    get longestCombo() {
      return judge.longestCombo;
    },
    /** Of the presses since the correction was last changed, because others say nothing about it. */
    timing: () => judge.timing(firstWithSound),
    errors: judge.errors,
  };
}
export type Attempt = ReturnType<typeof createAttempt>;
