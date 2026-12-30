// A moment of a made-up song that shows everything at once: every kind of note, sustain, and effect. Drawing it prepares
// the highway (SPEC-001, F-32), and measures how long a full frame takes.
import type { Fret, Note, NoteType } from "../../../src/chart/chart";
import type { HighwayScene } from "./highway-state";

const types: NoteType[] = ["strum", "hopo", "tap"];
const note = (seconds: number, frets: readonly Fret[], type: NoteType, length = 0): Note => {
  return {
    tick: 0,
    seconds,
    type,
    frets: frets.map((fret) => ({ fret, end: { tick: 0, seconds: seconds + length } })),
  };
};
const played = [
  note(-0.02, [2, 3], "strum"),
  note(-0.02, [1, 5], "strum", 1.2),
  note(-0.02, [0], "strum", 0.8),
  note(-0.02, [4], "strum", 0.4), // Missed
];
// Eight times in a second, as densely as a fast song
const coming = Array.from({ length: 22 }, (_, i) => {
  const type = types[i % types.length] ?? "strum";
  const seconds = (i + 1) / 8;
  if (i % 5 === 4) return note(seconds, [0], type, i % 2 ? 0.1 : 0);
  const low = ((i * 3) % 4) + 1;
  return note(seconds, [low as Fret, (low + 1) as Fret], type, i % 4 ? 0 : 0.4);
});
const notes = [...played, ...coming];
const beats = Array.from({ length: 12 }, (_, i) => ({ seconds: i / 4 - 0.25, isBar: i % 4 === 1 }));

const stars = notes.map((_, i) => i % 3 === 0);

/** The frames differ a little, so that nothing can be reused. */
export const rehearsal = (frame: number): HighwayScene => {
  return {
    seconds: (frame % 10) / 1000,
    notes,
    verdicts: ["hit", "hit", "hit", "missed"],
    shownAt: [0, 0, 0, 0],
    held: [true, false, false, false, true],
    stars,
    beats,
    continued: null,
  };
};
