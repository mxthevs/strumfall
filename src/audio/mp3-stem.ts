// Reads MP3. Adapted from our own SPK-019.
import { createFileReader } from "./file-reader";
import { findMp3, id3Size, MP3_SEARCH, readMp3Frame } from "./mp3-frames";
import { NotInPieces, type PackedStem } from "./packed-stem";

/** What LAME adds at the start. Used for files that do not say it, because other encoders are rare (SPK-019). */
export const USUAL_ENCODER_DELAY = 576;
const WARM_UP = 10; // Frames. One can hold sound of up to nine later ones
const LARGEST_TAG = 65536; // Bytes after the last frame. If more is left, the file is damaged in the middle

async function* readFrames(sound: Blob, first = 0) {
  const reader = createFileReader(sound);
  let read = 0;
  let index = 0;
  while (await reader.need(4)) {
    const frame = readMp3Frame(reader.bytes, 0);
    if (!frame) {
      if (sound.size - read > LARGEST_TAG) throw new NotInPieces("The MP3 frames are damaged");
      return;
    }
    if (!(await reader.need(frame.size))) return; // Cut off
    if (index++ >= first) yield reader.bytes.slice(0, frame.size);
    reader.drop(frame.size);
    read += frame.size;
  }
}

/**
 * The sound from this place on, in seconds. The decoder's delay was measured in this browser, because browsers differ
 * (SPEC-003, F-3).
 */
export async function openMp3(file: Blob, decoderDelay: number, from = 0): Promise<PackedStem> {
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  const tag = id3Size(head);
  const found = findMp3(new Uint8Array(await file.slice(tag, tag + MP3_SEARCH).arrayBuffer()));
  if (!found) throw new NotInPieces("No MP3 frame was found");
  const { at, frame, hasSound, added } = found;
  const sound = file.slice(tag + at + (hasSound ? 0 : frame.size));
  let frames = 0;
  for await (const _ of readFrames(sound)) frames++;
  const encoderDelay = added?.start ?? USUAL_ENCODER_DELAY;
  const start = Math.round(from * frame.sampleRate);
  const first = Math.max(0, Math.floor(start / frame.samples) - WARM_UP);
  return {
    config: { codec: "mp3", sampleRate: frame.sampleRate, numberOfChannels: frame.channels },
    skip: encoderDelay + decoderDelay + start - first * frame.samples,
    samples: Math.max(0, frames * frame.samples - encoderDelay - (added?.end ?? 0) - start),
    packets: () => readFrames(sound, first),
  };
}
