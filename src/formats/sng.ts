// The .sng container: a song folder in one file, written from the description by its author (SPEC-006, F-6 to F-8)
import { type FormatCode, failureOf, Unreadable } from "./format-codes";
import type { SongIni } from "./song-ini";
import { decodeText } from "./text";

/** Gives the bytes from `start` up to `end`, which is excluded. */
export type RangeReader = (start: number, end: number) => Promise<Uint8Array>;
export type SngFile = { name: string; size: number };
export type Sng = {
  /** What `song.ini` would hold. */
  values: SongIni;
  files: readonly SngFile[];
  /** Any part of a file inside, or null if there is no such file. Nothing of a file is read before this. */
  read: (name: string, start?: number, end?: number) => Promise<Uint8Array | null>;
};

const SIGNATURE = "SNGPKG";
const VERSION = 1;
const MASK_START = 10;
const HEADER_LENGTH = 26;
const NUMBER_LENGTH = 8;
/** Titles and names of files need a few kilobytes. More than this is damage, and would only fill the memory. */
const LONGEST_LIST = 2 ** 24;

/** Reads the fields of a list one after the other. Every claimed length is checked against the bytes that are there. */
function createFieldReader(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  let at = 0;
  const skip = (length: number) => {
    const start = at;
    if (start + length > bytes.length) throw new Unreadable("damaged");
    at += length;
    return start;
  };
  return {
    byte: () => view.getUint8(skip(1)),
    uint32: () => view.getUint32(skip(4), true),
    uint64: () => Number(view.getBigUint64(skip(NUMBER_LENGTH), true)),
    text(length: number) {
      const start = skip(length);
      return decodeText(bytes.subarray(start, start + length));
    },
  };
}
type FieldReader = ReturnType<typeof createFieldReader>;

function readValues(fields: FieldReader): SongIni {
  const values = new Map<string, string>();
  for (let left = fields.uint64(); left > 0; left -= 1) {
    const key = fields.text(fields.uint32());
    values.set(key.trim().toLowerCase(), fields.text(fields.uint32()).trim());
  }
  return values;
}

type Place = { size: number; position: number };
/** Of two files with the same name, the first counts. */
function readIndex(fields: FieldReader, sngSize: number): Map<string, Place> {
  const places = new Map<string, Place>();
  for (let left = fields.uint64(); left > 0; left -= 1) {
    const name = fields.text(fields.byte());
    const place = { size: fields.uint64(), position: fields.uint64() };
    if (place.position + place.size > sngSize) throw new Unreadable("cut-off");
    if (!places.has(name)) places.set(name, place);
  }
  return places;
}

const KEY_LENGTH = 256; // Bytes, after which the mask and the position repeat together

/** Four bytes at a time, because songs hold many megabytes of audio, and the page must not stop for them. */
function unmask(masked: Uint8Array, mask: Uint8Array, start: number) {
  const key = Uint8Array.from({ length: KEY_LENGTH }, (_, i) => {
    return (mask[(start + i) % mask.length] ?? 0) ^ ((start + i) % KEY_LENGTH);
  });
  const bytes = new Uint8Array(masked);
  const words = new Uint32Array(bytes.buffer, 0, Math.floor(bytes.length / 4));
  const keyWords = new Uint32Array(key.buffer);
  for (let i = 0; i < words.length; i++) words[i] = (words[i] ?? 0) ^ (keyWords[i % keyWords.length] ?? 0);
  for (let i = words.length * 4; i < bytes.length; i++) bytes[i] = (bytes[i] ?? 0) ^ (key[i % KEY_LENGTH] ?? 0);
  return bytes;
}

async function open(sngSize: number, readRange: RangeReader): Promise<Sng> {
  const bytesAt = async (start: number, length: number) => {
    if (start + length > sngSize) throw new Unreadable("cut-off");
    return readRange(start, start + length);
  };
  const listAt = async (start: number) => {
    const length = createFieldReader(await bytesAt(start, NUMBER_LENGTH)).uint64();
    const begin = start + NUMBER_LENGTH;
    if (begin + length > sngSize) throw new Unreadable("cut-off");
    if (length > LONGEST_LIST) throw new Unreadable("damaged");
    return { fields: createFieldReader(await bytesAt(begin, length)), end: begin + length };
  };

  const signature = await readRange(0, Math.min(SIGNATURE.length, sngSize));
  if (!sngSize || signature.some((byte, i) => byte !== SIGNATURE.charCodeAt(i))) {
    throw new Unreadable("not-an-sng-file");
  }
  const header = await bytesAt(0, HEADER_LENGTH);
  const version = createFieldReader(header.subarray(SIGNATURE.length)).uint32();
  if (version !== VERSION) throw new Unreadable("unknown-sng-version");
  const mask = header.slice(MASK_START);
  const metadata = await listAt(HEADER_LENGTH);
  const index = await listAt(metadata.end);
  const places = readIndex(index.fields, sngSize);
  return {
    values: readValues(metadata.fields),
    files: [...places].map(([name, { size }]) => ({ name, size })),
    async read(name, start = 0, end = Number.POSITIVE_INFINITY) {
      const place = places.get(name);
      if (!place) return null;
      const last = Math.min(end, place.size);
      if (start >= last) return new Uint8Array();
      const masked = await readRange(place.position + start, place.position + last);
      return unmask(masked, mask, start);
    },
  };
}

/** Reads only the lists at the start. An error of `readRange` itself, such as a file that is gone, reaches the caller. */
export async function openSng(size: number, readRange: RangeReader): Promise<Sng | { failure: FormatCode }> {
  try {
    return await open(size, readRange);
  } catch (error) {
    return failureOf(error);
  }
}
