// Reads MP3. Adapted from our own SPK-019.
import { createFileReader } from "./file-reader";
import { NotInPieces, type PackedStem } from "./packed-stem";
import { findMp3, id3Size, mp3Frame, mp3Search } from "./stem-info";

/** What LAME adds at the start. Used for files that do not say it, because other encoders are rare (SPK-019). */
export const usualEncoderDelay = 576;
const largestTag = 65536; // Bytes after the last frame. If more is left, the file is damaged in the middle

/** The decoder's delay was measured in this browser, because browsers differ (F-12). */
export async function openMp3(file: Blob, decoderDelay: number): Promise<PackedStem> {
  const start = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  const tag = id3Size(start);
  const found = findMp3(new Uint8Array(await file.slice(tag, tag + mp3Search).arrayBuffer()));
  if (!found) throw new NotInPieces("No MP3 frame was found");
  const { at, frame, hasSound, added } = found;
  const sound = file.slice(tag + at + (hasSound ? 0 : frame.size));

  async function* packets() {
    const reader = createFileReader(sound);
    let read = 0;
    while (await reader.need(4)) {
      const next = mp3Frame(reader.bytes, 0);
      if (!next) {
        if (sound.size - read > largestTag) throw new NotInPieces("The MP3 frames are damaged");
        return;
      }
      if (!(await reader.need(next.size))) return; // Cut off
      yield reader.bytes.slice(0, next.size);
      reader.drop(next.size);
      read += next.size;
    }
  }
  let frames = 0;
  for await (const _ of packets()) frames++;
  const encoderDelay = added?.start ?? usualEncoderDelay;
  return {
    config: { codec: "mp3", sampleRate: frame.sampleRate, numberOfChannels: frame.channels },
    skip: encoderDelay + decoderDelay,
    samples: Math.max(0, frames * frame.samples - encoderDelay - (added?.end ?? 0)),
    packets,
  };
}
