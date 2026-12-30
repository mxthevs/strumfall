import { findSongs } from "../../../src/library/find-songs";
import { readSong, type SourceFile } from "./read-song";
import type { Song } from "./song";

const atOnce = 32; // As in SPK-024

/** Reads every song. It needs only these files, and never waits for anything else (F-3). */
export async function importSongs(
  files: readonly SourceFile[],
  onFound: (songs: number) => void,
  onSong: (song: Song) => void,
): Promise<void> {
  const found = findSongs(files);
  onFound(found.length);
  const waiting = found.entries();
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (const [id, each] of waiting) onSong(await readSong(each, id));
    }),
  );
}
