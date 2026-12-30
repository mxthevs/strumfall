import type { Chart } from "../chart/chart";
import { chooseChart, readChart } from "../formats/read-chart";
import { isSng } from "./find-songs";
import { type FileOpener, openSongFiles } from "./folder-access";
import type { LibraryCode } from "./library-codes";
import type { Song, SongProblem } from "./song";
import { openContents } from "./song-contents";

export type OpenedSong = {
  chart: Chart;
  /** Together they are the song. */
  audio: readonly Blob[];
};

const inLibrary = (code: LibraryCode) => ({ problem: { part: "library", code } }) as const;

/** Reads the chart and finds the audio. Says "song-changed" if the files are not the ones that were read. */
export async function openSong(song: Song, open: FileOpener): Promise<OpenedSong | { problem: SongProblem }> {
  try {
    const files = await openSongFiles(song, open);
    if (!files) return inLibrary("song-changed");
    const contents = await openContents(files);
    if ("failure" in contents) return { problem: { part: "formats", code: contents.failure } };
    const name = chooseChart(contents.names);
    const bytes = name === null ? null : await contents.read(name);
    if (name === null || !bytes) return inLibrary("no-chart");
    const result = readChart(name, bytes, new Map(Object.entries(song.settings)));
    if ("failure" in result) return { problem: { part: "formats", code: result.failure } };

    const audio = song.audio.map(async (each) => {
      // The files of a folder are read bit by bit while they play. Those in an .sng have to be unmasked first
      if (!isSng(song.path)) return files.get(each)?.file ?? null;
      const inside = await contents.read(each);
      return inside && new Blob([new Uint8Array(inside)]);
    });
    const found = (await Promise.all(audio)).filter((each) => each !== null);
    return found.length === song.audio.length ? { chart: result.chart, audio: found } : inLibrary("song-changed");
  } catch {
    return inLibrary("file-not-opened"); // The browser refused to read one of the files
  }
}
