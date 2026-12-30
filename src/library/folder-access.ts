// Opens the files of known songs. Which folders can be opened changes during a session (ADR-0013).
import type { FolderFile } from "../storage/folder-files";
import { type Handles, openFile } from "../storage/remembered-folder";
import { haveSameAudio } from "./compare-audio";
import { isSng } from "./find-songs";
import type { Song } from "./song";
import { openContents, type SongContents } from "./song-contents";

/** Gives a file of one folder, or null if it is not there. */
export type FileOpener = (path: string) => Promise<File | null>;
/** By the identity of the folder. A folder that is not in it cannot be opened now. */
export type FolderAccess = ReadonlyMap<string, FileOpener>;

export const openerOfHandles = (handles: Handles): FileOpener => {
  return (path) => {
    return openFile(handles, path);
  };
};
export function openerOfFiles(files: readonly FolderFile[]): FileOpener {
  const byPath = new Map(files.map(({ path, file }) => [path, file]));
  return async (path) => byPath.get(path) ?? null;
}

const pathOf = ({ path }: Song, name: string) => {
  if (isSng(path)) return path;
  return path ? `${path}/${name}` : name;
};

/** The files of a song, or null if one of them is not the one that was read. A hidden song.ini does not count. */
export async function openSongFiles(song: Song, open: FileOpener): Promise<Map<string, FolderFile> | null> {
  const needed = song.files.filter(({ name }) => name.toLowerCase() !== "song.ini");
  const opened = await Promise.all(
    needed.map(async ({ name, size, modified }) => {
      const path = pathOf(song, name);
      const file = await open(path);
      return file?.size === size && file.lastModified === modified ? ([name, { path, file }] as const) : null;
    }),
  );
  const files = opened.filter((each) => each !== null);
  return files.length === needed.length ? new Map(files) : null;
}

async function contentsOf(song: Song, access: FolderAccess): Promise<SongContents | null> {
  const open = access.get(song.folderId);
  const files = open && (await openSongFiles(song, open));
  if (!files) return null;
  const contents = await openContents(files);
  return "failure" in contents ? null : contents;
}

/** Whether two songs have the same audio, or null if one of them cannot be read now. */
export async function compareAudio(a: Song, b: Song, access: FolderAccess): Promise<boolean | null> {
  try {
    const [contentsA, contentsB] = [await contentsOf(a, access), await contentsOf(b, access)];
    return contentsA && contentsB && (await haveSameAudio(contentsA, contentsB, a.audio));
  } catch {
    return null; // A file went away in the meantime
  }
}
