import { difficulties, type Instrument } from "../chart/chart";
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
  return instrument || difficulties.indexOf(a.difficulty) - difficulties.indexOf(b.difficulty);
};

const read = async (file: SourceFile) => new Uint8Array(await file.bytes());

/** Why a song cannot be played. */
function problemOf(error: unknown): string {
  if (error instanceof ChartError) return error.message;
  // Every error of the browser about a file is one, and nothing else here is
  if (error instanceof DOMException) return "A file of this song could not be opened. Choose the folder again.";
  return "The game failed while it read this song. This is a fault of the game.";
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
    const iniFile = songIni(files);
    const ini = readIni(iniFile ? decodeText(await read(iniFile)) : "");
    song.title = ini.get("name") || song.title;
    song.artist = ini.get("artist") ?? "";
    const names = [...files.keys()];
    const chartName = chooseChart(names);
    const chartFile = chartName === null ? undefined : files.get(chartName);
    if (chartName === null || !chartFile) {
      throw new ChartError("This folder has no chart: no .chart file, and no notes.mid.");
    }
    const { chart, notices } = readChart(chartName, await read(chartFile), ini);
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
