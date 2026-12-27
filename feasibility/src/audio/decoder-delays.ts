import { findPulses, knownPulses } from "./pulses";

/** How many samples of the file too late the sound begins when this browser decodes a whole file. */
export type DecoderDelays = {
  /** For MP3 files that do not say how much silence their encoder added. */
  untaggedMp3: number;
  vorbis: number;
};

export const knownRate = 48000; // Of both sounds. See scripts/make-audio.mjs

async function measure(url: URL) {
  const bytes = await (await fetch(url)).arrayBuffer();
  const buffer = await new OfflineAudioContext(1, 1, knownRate).decodeAudioData(bytes);
  const found = findPulses(buffer.getChannelData(0), knownRate, knownPulses, 60);
  const [first, middle, last] = found.toSorted((a, b) => (a ?? 0) - (b ?? 0));
  if (first == null || middle == null || last == null || last - first > 2) {
    throw new Error("The known sound was not recognized");
  }
  return Math.round(middle);
}

/** Browsers differ by hundreds of samples, so nothing is assumed (F-12, SPK-019). */
export async function measureDecoderDelays(): Promise<DecoderDelays> {
  const [untaggedMp3, vorbis] = await Promise.all([
    measure(new URL("./known-sound.mp3", import.meta.url)),
    measure(new URL("./known-sound.ogg", import.meta.url)),
  ]);
  return { untaggedMp3, vorbis };
}
