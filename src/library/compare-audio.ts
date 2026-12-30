import type { SongContents } from "./song-contents";

/** Bytes. A difference shows in the first part, so most files are never read to their end. */
const PART = 2 ** 20;

const isEqual = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((byte, i) => byte === b[i]);

async function isSameFile(a: SongContents, b: SongContents, name: string) {
  for (let start = 0; ; start += PART) {
    const [partA, partB] = await Promise.all([a, b].map((song) => song.read(name, start, start + PART)));
    if (!partA || !partB || !isEqual(partA, partB)) return false;
    if (partA.length < PART) return true;
  }
}

/** Whether these files are the same in both songs, byte for byte. */
export async function haveSameAudio(a: SongContents, b: SongContents, names: readonly string[]): Promise<boolean> {
  for (const name of names) if (!(await isSameFile(a, b, name))) return false;
  return true;
}
