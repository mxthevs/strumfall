import { type Beat, DIFFICULTIES, type Instrument, type Note } from "../../../src/chart/chart";
import { beatsOf } from "../chart/beats";
import { chooseChart, readChart } from "../formats/read-chart";
import { ChartError } from "../formats/result";
import { readIni } from "../formats/song-ini";
import { decodeText } from "../formats/text";
import { chooseAudio } from "./audio-files";
import { type Found, type SourceFile, songIni } from "./find-songs";
import type { Part, Song, SongNotice } from "./song";

const instruments: Instrument[] = ["lead", "coop", "rhythm", "bass"];
/** The order for the player. In the file, it may be any. */
const byPart = (a: Part, b: Part) => {
  const instrument = instruments.indexOf(a.instrument) - instruments.indexOf(b.instrument);
  return instrument || DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty);
};

const read = async (file: SourceFile) => new Uint8Array(await file.bytes());

/** Why a song cannot be played. */
function problemOf(error: unknown): string {
  if (error instanceof ChartError) return error.message;
  // Every error of the browser about a file is one, and nothing else here is
  if (error instanceof DOMException) return "A file of this song could not be opened. Choose the folder again.";
  return "The game failed while it read this song. This is a fault of the game.";
}

async function readFiles(files: Found["files"]) {
  const iniFile = songIni(files);
  const ini = readIni(iniFile ? decodeText(await read(iniFile)) : "");
  const chartName = chooseChart([...files.keys()]);
  const chartFile = chartName === null ? undefined : files.get(chartName);
  return { ini, chart: chartName !== null && chartFile ? { name: chartName, file: chartFile } : null };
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
  files: Found["files"],
  { instrument, difficulty }: Pick<Part, "instrument" | "difficulty">,
): Promise<Playable | string> {
  try {
    const { ini, chart: found } = await readFiles(files);
    const chart = found && readChart(found.name, await read(found.file), ini).chart;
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
export async function readSong({ folder, files }: Found, id: number): Promise<Song> {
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
    if (!files.size) throw new ChartError("The game cannot read .sng files yet.");
    const { ini, chart: chartIn } = await readFiles(files);
    song.title = ini.get("name") || song.title;
    song.artist = ini.get("artist") ?? "";
    const names = [...files.keys()];
    if (!chartIn) {
      throw new ChartError("This folder has no chart: no .chart file, and no notes.mid.");
    }
    const { chart, notices } = readChart(chartIn.name, await read(chartIn.file), ini);
    const audio = chooseAudio(names);
    if (!audio.play.length) {
      throw new ChartError(
        "This folder has no audio that the game can play, such as song.ogg, song.opus, or song.mp3.",
      );
    }
    const found: SongNotice[] = [...notices];
    if (audio.others) found.push("audio files with other names or formats");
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
