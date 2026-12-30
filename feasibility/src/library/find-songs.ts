import { chooseChart } from "../../../src/formats/read-chart";
import { chooseAudio } from "./audio-files";

/** A file below the chosen folder. The path begins with the name of that folder. */
export type SourceFile = { path: string; bytes: () => Promise<ArrayBuffer> };
export type Found = {
  folder: string;
  /** By name, as it is written. Empty for a song in a single file. */
  files: ReadonlyMap<string, SourceFile>;
};

const isSongIni = (name: string) => name.toLowerCase() === "song.ini";
export const songIni = (files: Found["files"]) => [...files].find(([name]) => isSongIni(name))?.[1];

/** Every folder that is a song, or looks as if it should be one, in the order of the paths. */
export function findSongs(files: readonly SourceFile[]): Found[] {
  const folders = new Map<string, Map<string, SourceFile>>();
  const found: Found[] = [];
  for (const file of files) {
    const cut = file.path.lastIndexOf("/");
    const folder = file.path.slice(0, Math.max(0, cut));
    const name = file.path.slice(cut + 1);
    if (name.startsWith(".")) continue; // Written by the operating system, such as "._notes.chart" on macOS
    if (/\.sng$/i.test(name)) {
      found.push({ folder: file.path, files: new Map() });
      continue;
    }
    const inside = folders.get(folder) ?? new Map<string, SourceFile>();
    folders.set(folder, inside.set(name, file));
  }
  for (const [folder, inside] of folders) {
    const names = [...inside.keys()];
    // Other folders with audio may be ordinary music, which is not worth a message
    const isSong = chooseChart(names) !== null || names.some(isSongIni) || chooseAudio(names).play.length > 0;
    if (isSong) found.push({ folder, files: inside });
  }
  const { compare } = new Intl.Collator("en", { numeric: true });
  return found.sort((a, b) => compare(a.folder, b.folder));
}
