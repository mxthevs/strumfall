// The chart model of ADR-0006. Format rules are already applied, so nothing here says which format a song came from.
// Ticks are the truth. Seconds count from tick 0, without the offset, and are calculated once.

export type Position = { tick: number; seconds: number };

export type Instrument = "lead" | "coop" | "rhythm" | "bass";
export const DIFFICULTIES = ["easy", "medium", "hard", "expert"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** 0 is an open note, 1 is green, and 5 is orange. */
export type Fret = 0 | 1 | 2 | 3 | 4 | 5;
/** Those of the lanes, from green to orange. */
export const FRETS = [1, 2, 3, 4, 5] as const;
export type LaneFret = (typeof FRETS)[number];
export type NoteType = "strum" | "hopo" | "tap";

/** The end is the note's own position if it is not a sustain. */
export type FrettedLength = { fret: Fret; end: Position };
export type Note = Position & {
  type: NoteType;
  /** From the lowest fret to the highest, each at most once. More than one is a chord. */
  frets: readonly FrettedLength[];
};

/** The end does not belong to the phrase. */
export type PhraseKind = "star power" | "solo" | "trill lane" | "tremolo lane" | "big ending";
export type Phrase = { kind: PhraseKind; start: Position; end: Position };
export type Track = {
  instrument: Instrument;
  difficulty: Difficulty;
  notes: readonly Note[];
  phrases: readonly Phrase[];
};

export type Chart = {
  /** Ticks in a quarter note. */
  resolution: number;
  tempos: readonly (Position & { bpm: number })[];
  timeSignatures: readonly (Position & { top: number; bottom: number })[];
  sections: readonly (Position & { name: string })[];
  /** A positive value makes the notes come later than the audio. */
  offsetMs: number;
  tracks: readonly Track[];
};

/** A line across the neck. */
export type Beat = { seconds: number; isBar: boolean };
