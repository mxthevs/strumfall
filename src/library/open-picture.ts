import { isSng } from "./find-songs";
import type { FileOpener } from "./folder-access";
import type { Song } from "./song";
import { openContents } from "./song-contents";

const PICTURE = /^album\.(?:png|jpe?g|webp)$/i;

/** False only if it surely has none. What is inside of an .sng is not known before it is opened. */
export const mayHavePicture = ({ path, files }: Song) => isSng(path) || files.some(({ name }) => PICTURE.test(name));

/** The album picture of a song, or null if it has none or the file cannot be opened. It is only for the eyes, so no
 * problem is worth a message. */
export async function openPicture({ path, files }: Song, open: FileOpener): Promise<Blob | null> {
  try {
    if (!isSng(path)) {
      const name = files.find((file) => PICTURE.test(file.name))?.name;
      return name ? await open(path ? `${path}/${name}` : name) : null;
    }
    const file = await open(path);
    if (!file) return null;
    const contents = await openContents(new Map([[file.name, { path, file }]]));
    if ("failure" in contents) return null;
    const name = contents.names.find((each) => PICTURE.test(each));
    const bytes = name ? await contents.read(name) : null;
    return bytes && new Blob([new Uint8Array(bytes)]);
  } catch {
    return null; // The browser refused to read the file
  }
}
