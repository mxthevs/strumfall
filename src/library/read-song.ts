import { type Chart, DIFFICULTIES } from "../chart/chart";
import type { FormatCode } from "../formats/format-codes";
import { chooseChart, readChart, readValuesInChart } from "../formats/read-chart";
import { KEYS_THAT_CHANGE_CHARTS, type SongIni } from "../formats/song-ini";
import type { FolderFile } from "../storage/folder-files";
import { chooseAudio } from "./audio-files";
import { type FoundSong, isSng, nameIn } from "./find-songs";
import type { LibraryCode } from "./library-codes";
import { readIntensities, readPreviewTimes } from "./list-facts";
import { INSTRUMENTS, type Part, type SongFacts, type SongProblem, wasRead } from "./song";
import { openContents, type SongContents } from "./song-contents";
import { readTitles, type Titles } from "./titles";

export type ReadOptions = {
  /** False where the browser hides song.ini (ADR-0013). */
  seesSettings: boolean;
  /** What is known about the song from before, if anything. */
  known: SongFacts | null;
  /** The files were chosen one by one, without their folder. */
  isLoose: boolean;
  /** Of what the player added. It names a song that lies directly in it. */
  nameOfRoot: string;
};

/** SHA-256, as text. */
async function hashOf(bytes: Uint8Array<ArrayBuffer>) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The order for the player. In the file, it may be any. */
const byPart = (a: Part, b: Part) => {
  const instrument = INSTRUMENTS.indexOf(a.instrument) - INSTRUMENTS.indexOf(b.instrument);
  return instrument || DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty);
};
const partsOf = ({ tracks }: Chart): Part[] => {
  return tracks
    .map(({ instrument, difficulty, notes }) => ({ instrument, difficulty, notes: notes.length }))
    .sort(byPart);
};

const lengthOf = ({ tracks }: Chart, values: SongIni): SongFacts["length"] => {
  const written = Number(values.get("song_length"));
  if (written > 0 && Number.isFinite(written)) return { ms: written, isEstimate: false };
  let seconds = 0;
  for (const { notes } of tracks) {
    for (const { frets } of notes) for (const { end } of frets) seconds = Math.max(seconds, end.seconds);
  }
  return { ms: Math.round(seconds * 1000), isEstimate: true };
};

const settingsIn = (values: SongIni) => {
  return Object.fromEntries([...values].filter(([key]) => KEYS_THAT_CHANGE_CHARTS.includes(key)));
};

const inChart = (code: FormatCode) => ({ part: "formats", code }) as const;
const inLibrary = (code: LibraryCode) => ({ part: "library", code }) as const;

const startFacts = (nameOfFolder: string): SongFacts => {
  return {
    ...readTitles([], nameOfFolder),
    length: null,
    parts: [],
    settings: {},
    chartHash: null,
    audio: [],
    notices: [],
    problem: null,
    intensities: {},
    preview: { start: null, end: null },
  };
};

/** What the chart says, or why it cannot be played. */
function readFromChart(name: string, bytes: Uint8Array, values: SongIni): Partial<SongFacts> {
  const result = readChart(name, bytes, values);
  if ("failure" in result) return { problem: inChart(result.failure) };
  return { length: lengthOf(result.chart, values), parts: partsOf(result.chart), notices: result.notices };
}

/** The titles and settings that count for a song. */
type Written = { titles: Titles; values: SongIni; forList: Pick<SongFacts, "intensities" | "preview"> };

const writtenIn = (contents: SongContents, chartName: string, chart: Uint8Array, nameOfFolder: string): Written => {
  const { values } = contents;
  const inChart = readValuesInChart(chartName, chart);
  const forList = { intensities: readIntensities(values), preview: readPreviewTimes(values, inChart) };
  return { titles: readTitles([values, inChart], nameOfFolder), values, forList };
};

/** What an earlier import read, for a song.ini that the browser hides now. */
function rememberedFrom(known: SongFacts): Written {
  const { title, artist, album, year, genre, charter, settings, length, intensities, preview } = known;
  const values = new Map(Object.entries(settings));
  if (length && !length.isEstimate) values.set("song_length", String(length.ms));
  return { titles: { title, artist, album, year, genre, charter }, values, forList: { intensities, preview } };
}

async function readContents(contents: SongContents, nameOfFolder: string, options: ReadOptions): Promise<SongFacts> {
  const { known, isLoose, seesSettings } = options;
  const facts = startFacts(nameOfFolder);
  const chartName = chooseChart(contents.names);
  const chart = chartName === null ? null : await contents.read(chartName);
  if (chartName === null || !chart) {
    return {
      ...facts,
      ...readTitles([contents.values], nameOfFolder),
      settings: settingsIn(contents.values),
      problem: inLibrary("no-chart"),
    };
  }
  const { play, hasOthers } = chooseAudio(contents.names);
  const found = { ...facts, chartHash: await hashOf(new Uint8Array(chart)), audio: play };
  if (!seesSettings && !known) return { ...found, problem: inLibrary("settings-hidden") };

  const isRemembered = !seesSettings && known;
  const written = isRemembered ? rememberedFrom(known) : writtenIn(contents, chartName, chart, nameOfFolder);
  const { titles, values, forList } = written;
  const read = {
    ...found,
    ...titles,
    ...forList,
    settings: settingsIn(values),
    ...readFromChart(chartName, chart, values),
  };
  if (hasOthers) read.notices = [...read.notices, "other-audio"];
  if (read.problem || play.length) return read;
  return { ...read, problem: inLibrary(isLoose ? "chart-without-audio-chosen" : "no-audio") };
}

/** Never fails: whatever is wrong with a song is in its facts, so the others are still read. */
export async function readSong({ path, files }: FoundSong<FolderFile>, options: ReadOptions): Promise<SongFacts> {
  const nameOfFolder = nameIn(path || options.nameOfRoot).replace(/\.(?:sng|chart|mid|midi)$/i, "");
  const failed = (problem: SongProblem) => ({ ...startFacts(nameOfFolder), problem });
  try {
    const contents = await openContents(files);
    if ("failure" in contents) return failed(inChart(contents.failure));
    // An .sng holds its settings itself, so no browser can hide them
    return await readContents(contents, nameOfFolder, {
      ...options,
      seesSettings: options.seesSettings || isSng(path),
      known: options.known && wasRead(options.known) ? options.known : null,
    });
  } catch (error) {
    // Every error of the browser about a file is a DOMException, and nothing else here is
    return failed(inLibrary(error instanceof DOMException ? "file-not-opened" : "song-failed"));
  }
}
