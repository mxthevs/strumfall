import { beatsOf } from "../../../src/chart/beats";
import { type Beat, DIFFICULTIES, type Instrument, type Note } from "../../../src/chart/chart";
import { chooseChart, readChart } from "../../../src/formats/read-chart";
import { readIni, type SongIni } from "../../../src/formats/song-ini";
import { decodeText } from "../../../src/formats/text";
import { chooseAudio } from "../../../src/library/audio-files";
import { type FoundSong, isSng, isSongIni } from "../../../src/library/find-songs";
import { failureWords, noticeWords } from "./chart-words";
import type { Part, Song } from "./song";

const instruments: Instrument[] = ["lead", "coop", "rhythm", "bass"];
/** The order for the player. In the file, it may be any. */
const byPart = (a: Part, b: Part) => {
  const instrument = instruments.indexOf(a.instrument) - instruments.indexOf(b.instrument);
  return instrument || DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty);
};

/** A file below the chosen folder. The path begins with the name of that folder. */
export type SourceFile = { path: string; bytes: () => Promise<ArrayBuffer> };
type Files = FoundSong<SourceFile>["files"];

const read = async (file: SourceFile) => new Uint8Array(await file.bytes());

/** A song that cannot be played. The message is for the player, and holds only our own words. */
class SongError extends Error {}

/** Why a song cannot be played. */
function problemOf(error: unknown): string {
  if (error instanceof SongError) return error.message;
  // Every error of the browser about a file is one, and nothing else here is
  if (error instanceof DOMException) return "A file of this song could not be opened. Choose the folder again.";
  return "The game failed while it read this song. This is a fault of the game.";
}

async function readFiles(files: Files) {
  const iniFile = [...files].find(([name]) => isSongIni(name))?.[1];
  const ini = readIni(iniFile ? decodeText(await read(iniFile)) : "");
  const chartName = chooseChart([...files.keys()]);
  const chartFile = chartName === null ? undefined : files.get(chartName);
  return { ini, chart: chartName !== null && chartFile ? { name: chartName, file: chartFile } : null };
}

async function readFile({ name, file }: { name: string; file: SourceFile }, ini: SongIni) {
  const result = readChart(name, await read(file), ini);
  if ("failure" in result) throw new SongError(failureWords[result.failure]);
  return result;
}

export type Playable = {
  notes: readonly Note[];
  offsetMs: number;
  /** For each note, whether it belongs to a star power phrase. */
  stars: readonly boolean[];
  beats: readonly Beat[];
};

/** Reads the notes of one part again, because the list does not keep them. Gives a text for the player if that fails. */
export async function readPart(
  files: Files,
  { instrument, difficulty }: Pick<Part, "instrument" | "difficulty">,
): Promise<Playable | string> {
  try {
    const { ini, chart: found } = await readFiles(files);
    const chart = found && (await readFile(found, ini)).chart;
    const track = chart?.tracks.find((each) => each.instrument === instrument && each.difficulty === difficulty);
    if (!chart || !track) return "The chart of this song has changed. Choose the folder again.";
    const { notes, phrases } = track;
    const starPower = phrases.filter(({ kind }) => kind === "star power");
    const lastTick = notes.reduce((last, { frets }) => Math.max(last, ...frets.map(({ end }) => end.tick)), 0);
    return {
      notes,
      offsetMs: chart.offsetMs,
      stars: notes.map(({ tick }) => starPower.some(({ start, end }) => tick >= start.tick && tick < end.tick)),
      beats: beatsOf(chart, lastTick),
    };
  } catch (error) {
    return problemOf(error);
  }
}

/** Never fails: whatever is wrong with a song becomes its problem, so the others are still read (F-4). */
export async function readSong({ path: folder, files }: FoundSong<SourceFile>, id: number): Promise<Song> {
  const song: Song = {
    id,
    folder,
    title: folder.split("/").pop() || "Song without a name",
    artist: "",
    parts: [],
    audio: [],
    problem: null,
    notices: [],
  };
  try {
    if (isSng(folder)) throw new SongError("The game cannot read .sng files yet.");
    const { ini, chart: chartIn } = await readFiles(files);
    song.title = ini.get("name") || song.title;
    song.artist = ini.get("artist") ?? "";
    const names = [...files.keys()];
    if (!chartIn) {
      throw new SongError("This folder has no chart: no .chart file, and no notes.mid.");
    }
    const { chart, notices } = await readFile(chartIn, ini);
    const audio = chooseAudio(names);
    if (!audio.play.length) {
      throw new SongError("This folder has no audio that the game can play, such as song.ogg, song.opus, or song.mp3.");
    }
    const found = notices.map((notice) => noticeWords[notice]);
    if (audio.hasOthers) found.push("audio files with other names or formats");
    song.notices = found;
    song.audio = audio.play;
    song.parts = chart.tracks
      .map(({ instrument, difficulty, notes }) => ({ instrument, difficulty, notes: notes.length }))
      .sort(byPart);
  } catch (error) {
    song.problem = problemOf(error);
  }
  return song;
}
