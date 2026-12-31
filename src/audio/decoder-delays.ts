import { decodePackets } from "./decode-packets";
import { KNOWN_PULSES, KNOWN_RATE } from "./known-sounds";
import { openMp3, USUAL_ENCODER_DELAY } from "./mp3-stem";
import { findPulses } from "./pulses";

/** How many samples of the file too late the sound begins when this browser decodes a whole file. */
export type DecoderDelays = {
  /** For MP3 files that do not say how much silence their encoder added. */
  untaggedMp3: number;
  vorbis: number;
  /** The same for MP3 that is decoded in pieces, and only what the decoder adds. Null if this browser cannot. */
  mp3InPieces: number | null;
};

const REACH_MS = 60; // More than any delay that was seen
const DIFFERENT = 2; // Samples between the pulses of one sound

const load = async (url: URL) => (await fetch(url)).blob();

function findDelay(samples: Float32Array) {
  const found = findPulses(samples, KNOWN_RATE, KNOWN_PULSES, REACH_MS);
  const [first, middle, last] = found.toSorted((a, b) => (a ?? 0) - (b ?? 0));
  if (first == null || middle == null || last == null || last - first > DIFFERENT) {
    throw new Error("The known sound was not recognized");
  }
  return Math.round(middle);
}

async function measureWhole(file: Blob) {
  const context = new OfflineAudioContext(1, 1, KNOWN_RATE);
  return findDelay((await context.decodeAudioData(await file.arrayBuffer())).getChannelData(0));
}

async function measureInPieces(file: Blob) {
  try {
    const parts: Float32Array<ArrayBuffer>[] = [];
    for await (const [samples] of decodePackets(await openMp3(file, 0))) {
      if (samples) parts.push(new Float32Array(samples));
    }
    // LAME made the sound, so its usual delay is in the file and not from the decoder
    return findDelay(new Float32Array(await new Blob(parts).arrayBuffer())) - USUAL_ENCODER_DELAY;
  } catch {
    return null; // MP3 files are then decoded as a whole
  }
}

/** Browsers differ by hundreds of samples, so nothing is assumed (SPEC-003, F-3; SPK-019). */
export async function measureDecoderDelays(): Promise<DecoderDelays> {
  const [mp3, ogg] = await Promise.all([
    load(new URL("./known-sound.mp3", import.meta.url)),
    load(new URL("./known-sound.ogg", import.meta.url)),
  ]);
  const [untaggedMp3, vorbis, mp3InPieces] = await Promise.all([
    measureWhole(mp3),
    measureWhole(ogg),
    measureInPieces(mp3),
  ]);
  return { untaggedMp3, vorbis, mp3InPieces };
}

/** Measured once for the page, and again only if it failed. */
export function createDecoderDelays() {
  let measuring: Promise<DecoderDelays | null> | null = null;
  return () => {
    measuring ??= measureDecoderDelays().catch(() => {
      measuring = null;
      return null;
    });
    return measuring;
  };
}
