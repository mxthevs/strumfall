// What the library knows and saves about a song and a folder (SPEC-007, F-9). It never holds notes or audio.
import type { Difficulty, Instrument } from "../chart/chart";
import type { FormatCode, NoticeCode } from "../formats/format-codes";
import type { LibraryCode } from "./library-codes";

/** In the order for the player. */
export const INSTRUMENTS: readonly Instrument[] = ["lead", "coop", "rhythm", "bass"];

export type Part = { instrument: Instrument; difficulty: Difficulty; notes: number };
export type SongProblem = { part: "formats"; code: FormatCode } | { part: "library"; code: LibraryCode };
export type SongNotice = NoticeCode | "other-audio";

/** Where the song list begins and ends its preview, in milliseconds. Null where the song does not say it. */
export type PreviewTimes = { start: number | null; end: number | null };

/** What reading its files tells about a song. */
export type SongFacts = {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  charter: string;
  /** Null without a chart. An estimate is the end of the last note. */
  length: { ms: number; isEstimate: boolean } | null;
  parts: readonly Part[];
  /** The values of song.ini that change what the chart becomes. */
  settings: Readonly<Record<string, string>>;
  /** Of the bytes of the chart, also for the chart in an .sng. Null if they could not be read. */
  chartHash: string | null;
  /** Names of the files that play together. */
  audio: readonly string[];
  notices: readonly SongNotice[];
  /** Why the song cannot be played, or null if it can. */
  problem: SongProblem | null;
  /** How hard each instrument is, from 0 to 6. Missing in songs that an earlier version of the game has saved. */
  intensities?: Readonly<Partial<Record<Instrument, number>>> | undefined;
  /** Missing like the intensities. */
  preview?: PreviewTimes | undefined;
};

/** How a changed file is noticed without opening it. */
export type FileState = { name: string; size: number; modified: number };

export type Song = SongFacts & {
  id: string;
  folderId: string;
  /** Inside the folder. Empty if the folder itself is the song. */
  path: string;
  files: readonly FileState[];
  /** Counts up with each new song, so the lower one was there first. */
  order: number;
  /** Its files were not where they used to be. */
  isMissing: boolean;
  /** The player does not want to see it. Its files are untouched. */
  isRemoved: boolean;
  /** Another song is listed in its place: the same one, or one that the player preferred. */
  behind: { id: string; why: "same" | "chosen" } | null;
};

export type Folder = {
  id: string;
  name: string;
  /** Single files that were chosen without a folder. */
  isLoose: boolean;
  /** Only where the browser can remember it. */
  handles: readonly FileSystemHandle[];
  isMissing: boolean;
};

const NOT_READ: readonly string[] = ["settings-hidden", "file-not-opened", "song-failed"];

/** Whether its facts can be trusted, also if they say that it cannot be played. Otherwise it is read again. */
export const wasRead = ({ problem }: SongFacts) => problem === null || !NOT_READ.includes(problem.code);

/** Whether both become the same if their charts are the same. */
export function haveSameSettings({ settings: a }: SongFacts, { settings: b }: SongFacts) {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}
