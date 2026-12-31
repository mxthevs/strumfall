// Which part of a song the song list plays (SPEC-008, F-27). The times are those of YARG (RES-015).
import { choosePreviewAudio } from "./audio-files";
import type { FileOpener } from "./folder-access";
import { openNamedFiles } from "./named-files";
import type { Song } from "./song";

const LENGTH = 30_000; // Milliseconds, like all of these
const USUAL_START = 20_000;

export type Preview = {
  /** They play together. */
  files: Blob[];
  /** In milliseconds. */
  start: number;
  /** In milliseconds. Null for the end of the song. */
  end: number | null;
};

function usualTimes(length: number) {
  if (length < LENGTH) return { start: 0, end: null };
  if (length < USUAL_START + LENGTH) return { start: (length - LENGTH) / 2, end: (length + LENGTH) / 2 };
  return { start: USUAL_START, end: USUAL_START + LENGTH };
}

export function previewTimes({ preview, length }: Pick<Song, "preview" | "length">): Omit<Preview, "files"> {
  const songEnd = length?.ms ?? Infinity;
  const { start = null, end = null } = preview ?? {};
  if (start === null && end === null) return usualTimes(songEnd);
  const from = start ?? Math.max(0, (end ?? 0) - LENGTH);
  const to = end ?? from + LENGTH;
  return from < songEnd && from < to ? { start: from, end: to } : usualTimes(songEnd);
}

/** Null if there is nothing to hear now. */
export async function openPreview(song: Song, open: FileOpener): Promise<Preview | null> {
  let isOwn = false;
  const files = await openNamedFiles(song, open, (names) => {
    const chosen = choosePreviewAudio(names);
    ({ isOwn } = chosen);
    return chosen.files;
  });
  if (!files.length) return null;
  return { files, ...(isOwn ? { start: 0, end: null } : previewTimes(song)) };
}
