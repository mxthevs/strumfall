// One way to look into a song, whether it is a folder or an .sng file.
import type { FormatCode } from "../formats/format-codes";
import { openSng, type Sng } from "../formats/sng";
import { readIni, type SongIni } from "../formats/song-ini";
import { decodeText } from "../formats/text";
import type { FolderFile } from "../storage/folder-files";
import { type FoundSong, isSng, isSongIni } from "./find-songs";

export type SongContents = Pick<Sng, "read"> & {
  /** What song.ini holds, or the values of the .sng. */
  values: SongIni;
  names: readonly string[];
};

const bytesOf = async (part: Blob) => new Uint8Array(await part.arrayBuffer());

async function openFolder(files: ReadonlyMap<string, FolderFile>): Promise<SongContents> {
  const ini = [...files].find(([name]) => isSongIni(name))?.[1];
  return {
    values: readIni(ini ? decodeText(await bytesOf(ini.file)) : ""),
    names: [...files.keys()],
    async read(name, start, end) {
      const found = files.get(name);
      return found ? bytesOf(found.file.slice(start, end)) : null;
    },
  };
}

/** Reads no chart and no audio yet. An error is one of the browser about a file. */
export async function openContents(
  files: FoundSong<FolderFile>["files"],
): Promise<SongContents | { failure: FormatCode }> {
  const [only] = files.values();
  if (!only || !isSng(only.path)) return openFolder(files);
  const { file } = only;
  const sng = await openSng(file.size, (start, end) => bytesOf(file.slice(start, end)));
  if ("failure" in sng) return sng;
  return { values: sng.values, names: sng.files.map(({ name }) => name), read: sng.read };
}
