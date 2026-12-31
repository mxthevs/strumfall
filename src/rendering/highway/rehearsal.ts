// A moment of a made-up song that shows everything at once: every kind of note, sustain, and effect. Drawing it prepares
// the highway, and measures how long a full frame takes (SPEC-005, N-3).
import type { Fret, Note, NoteType } from "../../chart/chart";
import { type HighwayMoment, toHighwaySong } from "./highway-state";

const TYPES: readonly NoteType[] = ["strum", "hopo", "tap"];

function note(seconds: number, frets: readonly Fret[], type: NoteType, length = 0): Note {
  const end = { tick: 0, seconds: seconds + length };
  return { tick: 0, seconds, type, frets: frets.map((fret) => ({ fret, end })) };
}

const PLAYED = [
  note(-0.02, [2, 3], "strum"),
  note(-0.02, [1, 5], "strum", 1.2),
  note(-0.02, [0], "strum", 0.8),
  note(-0.02, [4], "strum", 0.4), // Missed
];
// Eight times in a second, as densely as a fast song
const COMING = Array.from({ length: 22 }, (_, i) => {
  const type = TYPES[i % TYPES.length] ?? "strum";
  const seconds = (i + 1) / 8;
  if (i % 5 === 4) return note(seconds, [0], type, i % 2 ? 0.1 : 0);
  const low = ((i * 3) % 4) + 1;
  return note(seconds, [low as Fret, (low + 1) as Fret], type, i % 4 ? 0 : 0.4);
});
const NOTES = [...PLAYED, ...COMING];
const SONG = toHighwaySong({
  notes: NOTES,
  stars: NOTES.map((_, i) => Math.floor(i / TYPES.length) % 2 === 0),
  beats: Array.from({ length: 12 }, (_, i) => ({ seconds: i / 4 - 0.25, isBar: i % 4 === 1 })),
});

/** The frames differ a little, so that nothing can be reused. */
export function rehearsal(frame: number): HighwayMoment {
  return {
    song: SONG,
    seconds: (frame % 10) / 1000,
    verdicts: ["hit", "hit", "hit", "missed"],
    shownAt: [0, 0, 0, 0],
    held: [true, false, false, false, true],
    drops: new Map(),
    continued: null,
  };
}
