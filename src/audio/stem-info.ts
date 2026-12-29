import { ascii } from "./bytes";
import { findMp3, id3Size, MP3_SEARCH } from "./mp3-frames";

/** What the start of an audio file says. */
export type StemInfo =
  | { kind: "vorbis"; sampleRate: number }
  | { kind: "opus" }
  /** Only decoded as a whole (SPEC-003, D-1). */
  | { kind: "wav" }
  /** If it is tagged, it says how much silence its encoder added. Browsers then cut it. */
  | { kind: "mp3"; sampleRate: number; tagged: boolean };

/** What the decoder in pieces can read. */
export type InPieces = Exclude<StemInfo, { kind: "wav" }>;

const readBytes = async (file: Blob, from: number, length: number) => {
  return new Uint8Array(await file.slice(from, from + length).arrayBuffer());
};

function readOggInfo(start: Uint8Array<ArrayBuffer>): StemInfo | null {
  const packet = 27 + (start[26] ?? 0);
  if (ascii(start, packet, 8) === "OpusHead") return { kind: "opus" };
  if (ascii(start, packet, 7) !== "\x01vorbis" || start.length < packet + 16) return null;
  const sampleRate = new DataView(start.buffer).getUint32(packet + 12, true);
  // Browsers refuse to open an output far outside of these, and only a damaged file says so
  const isPossible = sampleRate >= 8000 && sampleRate <= 192000;
  return isPossible ? { kind: "vorbis", sampleRate } : null;
}

/** Reads only the start of the file. Null if it is none of the known kinds. */
export async function readStemInfo(file: Blob): Promise<StemInfo | null> {
  const start = await readBytes(file, 0, 128);
  if (ascii(start, 0, 4) === "OggS") return readOggInfo(start);
  if (ascii(start, 0, 4) === "RIFF" && ascii(start, 8, 4) === "WAVE") return { kind: "wav" };
  const found = findMp3(await readBytes(file, id3Size(start), MP3_SEARCH));
  return found && { kind: "mp3", sampleRate: found.frame.sampleRate, tagged: found.added !== null };
}
