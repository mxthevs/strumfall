// Reads MP3. Adapted from our own SPK-019.
import { createFileReader } from "./file-reader";
import { findMp3, id3Size, MP3_SEARCH, readMp3Frame } from "./mp3-frames";
import { NotInPieces, type PackedStem } from "./packed-stem";

/** What LAME adds at the start. Used for files that do not say it, because other encoders are rare (SPK-019). */
export const USUAL_ENCODER_DELAY = 576;
const LARGEST_TAG = 65536; // Bytes after the last frame. If more is left, the file is damaged in the middle

async function* readFrames(sound: Blob) {
  const reader = createFileReader(sound);
  let read = 0;
  while (await reader.need(4)) {
    const frame = readMp3Frame(reader.bytes, 0);
    if (!frame) {
      if (sound.size - read > LARGEST_TAG) throw new NotInPieces("The MP3 frames are damaged");
      return;
    }
    if (!(await reader.need(frame.size))) return; // Cut off
    yield reader.bytes.slice(0, frame.size);
    reader.drop(frame.size);
    read += frame.size;
  }
}

/** The decoder's delay was measured in this browser, because browsers differ (SPEC-003, F-3). */
export async function openMp3(file: Blob, decoderDelay: number): Promise<PackedStem> {
  const start = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  const tag = id3Size(start);
  const found = findMp3(new Uint8Array(await file.slice(tag, tag + MP3_SEARCH).arrayBuffer()));
  if (!found) throw new NotInPieces("No MP3 frame was found");
  const { at, frame, hasSound, added } = found;
  const sound = file.slice(tag + at + (hasSound ? 0 : frame.size));
  let frames = 0;
  for await (const _ of readFrames(sound)) frames++;
  const encoderDelay = added?.start ?? USUAL_ENCODER_DELAY;
  return {
    config: { codec: "mp3", sampleRate: frame.sampleRate, numberOfChannels: frame.channels },
    skip: encoderDelay + decoderDelay,
    samples: Math.max(0, frames * frame.samples - encoderDelay - (added?.end ?? 0)),
    packets: () => readFrames(sound),
  };
}
