import { chooseChart } from "../formats/read-chart";
import { chooseAudio } from "./audio-files";

/** Anything with a path. Folders in it are separated by "/". */
type WithPath = { path: string };
export type FoundSong<F extends WithPath> = {
  /** The folder of the song, or its .sng file. Empty for a song without a folder around it. */
  path: string;
  /** By name, as it is written. For an .sng, only the file itself. */
  files: ReadonlyMap<string, F>;
};

const WRITTEN_BY_SYSTEMS = /^(\.|thumbs\.db$|desktop\.ini$)/i; // Such as .DS_Store, and "._notes.chart" on macOS
const { compare: comparePaths } = new Intl.Collator("en", { numeric: true });

export const isSng = (name: string) => /\.sng$/i.test(name);
export const isSongIni = (name: string) => name.toLowerCase() === "song.ini";
export const nameIn = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const folderOf = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf("/")));

/** Every folder that is a song, or looks as if it should be one, in the order of the paths (SPEC-007, F-2). */
export function findSongs<F extends WithPath>(files: readonly F[]): FoundSong<F>[] {
  const folders = new Map<string, Map<string, F>>();
  const found: FoundSong<F>[] = [];
  for (const file of files) {
    const name = nameIn(file.path);
    if (WRITTEN_BY_SYSTEMS.test(name)) continue;
    if (isSng(name)) {
      found.push({ path: file.path, files: new Map([[name, file]]) });
      continue;
    }
    const folder = folderOf(file.path);
    const inside = folders.get(folder) ?? new Map<string, F>();
    folders.set(folder, inside.set(name, file));
  }
  for (const [path, inside] of folders) {
    const names = [...inside.keys()];
    // Other folders with audio may be ordinary music, which is not worth a message
    const isSong = chooseChart(names) !== null || names.some(isSongIni) || chooseAudio(names).play.length > 0;
    if (isSong) found.push({ path, files: inside });
  }
  return found.sort((a, b) => comparePaths(a.path, b.path));
}
