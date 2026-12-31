import { isSng } from "./find-songs";
import type { FileOpener } from "./folder-access";
import { openNamedFiles } from "./named-files";
import type { Song } from "./song";

const PICTURE = /^album\.(?:png|jpe?g|webp)$/i;
const choosePicture = (names: readonly string[]) => names.filter((name) => PICTURE.test(name)).slice(0, 1);

/** False only if it surely has none. What is inside of an .sng is not known before it is opened. */
export const mayHavePicture = ({ path, files }: Song) => isSng(path) || files.some(({ name }) => PICTURE.test(name));

/** The album picture of a song, or null if it has none or the file cannot be opened. */
export async function openPicture(song: Song, open: FileOpener): Promise<Blob | null> {
  const [picture = null] = await openNamedFiles(song, open, choosePicture);
  return picture;
}
