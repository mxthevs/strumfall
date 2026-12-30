// One attempt at a song. Turns the place that is heard into the time of the notes, and judges presses there (SPEC-001,
// F-13, F-22, and F-28). "Heard" is always in seconds of the audio.
import type { Fret, Note } from "../../../src/chart/chart";
import { createJudge, latestArrival, windowSeconds } from "./judge";

/** In milliseconds, as the calibration gives them. */
export type Corrections = { sound: number; picture: number };
export type Move =
  { kind: "fret down" | "fret up"; fret: Exclude<Fret, 0>; needsNoStrum?: boolean } | { kind: "strum" };

export function createAttempt(notes: readonly Note[], offsetMs: number) {
  const judge = createJudge(notes);
  const offset = offsetMs / 1000;
  const lastEnd = notes.reduce((last, { frets }) => Math.max(last, ...frets.map(({ end }) => end.seconds)), 0);
  /** The time in the picture at which each verdict was first shown. */
  const shownAt: number[] = [];
  /** Where the song goes on after a pause, in the picture, and how many notes were judged before it. */
  let continued: { seconds: number; judged: number } | null = null;
  let from: number | null = null;
  let sound = 0;
  let picture = 0;
  const pressed = (heard: number) => heard - offset - sound; // Where the player meant to press
  const drawn = (heard: number) => heard - offset + picture;

  const begin = Math.min(0, (notes[0]?.seconds ?? 0) + offset);

  return {
    notes,
    /** Where the song begins: earlier than its audio if a note comes before that. */
    begin,

    /** Before the song starts or continues at this place. The frets may have moved since the pause. */
    start(place: number, corrections: Corrections, held: readonly boolean[]) {
      const isFirst = from === null || place <= begin;
      from = place;
      sound = corrections.sound / 1000;
      picture = corrections.picture / 1000;
      const judged = judge.verdicts.length;
      continued = isFirst ? null : { seconds: drawn(place), judged };
      shownAt.fill(Number.NEGATIVE_INFINITY); // The song goes back, and must not show these hits again
      for (const fret of [1, 2, 3, 4, 5] as const) {
        // Before every note, so that it cannot hit one
        judge.press({ kind: held[fret - 1] ? "fret down" : "fret up", fret, seconds: Number.NEGATIVE_INFINITY });
      }
    },

    press(move: Move, heard: number) {
      const seconds = pressed(heard);
      const isEarly = heard < (from ?? 0);
      if (isEarly && continued) {
        // The song plays again up to the place of the pause. Until then only the frets are taken over (F-16)
        if (move.kind !== "strum") judge.press({ ...move, seconds: Number.NEGATIVE_INFINITY });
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
    },

    /** From here on, no press can change anything, and the last sustain is over. */
    get end() {
      return lastEnd + offset + windowSeconds + latestArrival + Math.max(0, sound);
    },
    finish: judge.finish,

    /** The time of the notes that belongs at the strikeline. */
    drawn,
    shownAt: shownAt as readonly number[],
    get continued() {
      return continued;
    },
    get verdicts() {
      return judge.verdicts;
    },
    get state() {
      return judge.state;
    },
    timing: judge.timing,
    errors: judge.errors,
  };
}
export type Attempt = ReturnType<typeof createAttempt>;
