import type { Difficulty, Instrument } from "../../../src/chart/chart";
import type { Notice } from "../formats/result";

export type Part = { instrument: Instrument; difficulty: Difficulty; notes: number };

/** A song in the list. Without parts it cannot be played, and `problem` says why. */
export type Song = {
  /** Its place in the order of the folders. */
  id: number;
  folder: string;
  title: string;
  artist: string;
  parts: readonly Part[];
  /** Names of the files that play together (F-6). */
  audio: readonly string[];
  /** For the player. Fixed words of our own, so they may be counted in the report (N-2). */
  problem: string | null;
  notices: readonly SongNotice[];
};
export type SongNotice = Notice | "audio files with other names or formats";
