// Files of a song that only add to the song list, such as its picture. No problem with them is worth a message.
import { isSng } from "./find-songs";
import type { FileOpener } from "./folder-access";
import type { Song } from "./song";
import { openContents } from "./song-contents";

type Choose = (names: readonly string[]) => readonly string[];

async function openInFolder({ path, files }: Song, open: FileOpener, choose: Choose) {
  const names = choose(files.map(({ name }) => name));
  return Promise.all(names.map((name) => open(path ? `${path}/${name}` : name)));
}

async function openInSng({ path }: Song, open: FileOpener, choose: Choose) {
  const file = await open(path);
  const contents = file && (await openContents(new Map([[file.name, { path, file }]])));
  if (!contents || "failure" in contents) return [];
  return Promise.all(
    choose(contents.names).map(async (name) => {
      const bytes = await contents.read(name);
      return bytes && new Blob([new Uint8Array(bytes)]);
    }),
  );
}

/** The chosen files, or none if one of them cannot be opened. */
export async function openNamedFiles(song: Song, open: FileOpener, choose: Choose): Promise<Blob[]> {
  try {
    const files = await (isSng(song.path) ? openInSng : openInFolder)(song, open, choose);
    const opened = files.filter((file) => file !== null);
    return opened.length === files.length ? opened : [];
  } catch {
    return []; // The browser refused to read a file
  }
}
