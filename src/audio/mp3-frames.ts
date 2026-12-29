// Finds and describes the frames of an MP3 file. All numbers of samples are at the rate of the file.
import { ascii } from "./bytes";

/** How far into the file, after a tag, its first frame is searched. */
export const MP3_SEARCH = 65536;

const RATES: Partial<Record<number, number[]>> = {
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
};
const BITRATES = {
  long: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  short: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};

export type Mp3Frame = { sampleRate: number; samples: number; channels: number; size: number };

export function readMp3Frame(bytes: Uint8Array, at: number): Mp3Frame | null {
  const [sync = 0, second = 0, third = 0, fourth = 0] = bytes.subarray(at, at + 4);
  if (sync !== 0xff || (second & 0xe6) !== 0xe2) return null; // Layer 3 only
  const version = (second >> 3) & 3;
  const sampleRate = RATES[version]?.[(third >> 2) & 3];
  const bitrate = BITRATES[version === 3 ? "long" : "short"][third >> 4];
  if (!sampleRate || !bitrate) return null;
  const samples = version === 3 ? 1152 : 576;
  const size = Math.floor((samples * bitrate * 125) / sampleRate) + ((third >> 1) & 1);
  return { sampleRate, samples, channels: fourth >> 6 === 3 ? 1 : 2, size };
}

/** What the first frame may hold instead of sound. `added` is the silence of the encoder at both ends, if it is stated. */
function readInfoTag(bytes: Uint8Array, at: number, size: number) {
  const text = ascii(bytes, at, Math.min(size, 400));
  const tag = Math.max(text.indexOf("Xing"), text.indexOf("Info"));
  if (tag <= 0) return { hasSound: !text.includes("VBRI"), added: null };
  if (!/^(LAME|Lav[cf])/.test(text.slice(tag + 120))) return { hasSound: false, added: null };
  const [high = 0, both = 0, low = 0] = bytes.subarray(at + tag + 141, at + tag + 144);
  return { hasSound: false, added: { start: (high << 4) | (both >> 4), end: ((both & 15) << 8) | low } };
}

/** The first frame, and what it says about the sound after it. */
export function findMp3(bytes: Uint8Array) {
  for (let at = 0; at < bytes.length - 4; at++) {
    const frame = readMp3Frame(bytes, at);
    // Other data can look like the start of a frame, but hardly twice at the right distance
    if (frame && readMp3Frame(bytes, at + frame.size)) return { at, frame, ...readInfoTag(bytes, at, frame.size) };
  }
  return null;
}

/** The size of a tag before the sound, which may include a large picture. */
export function id3Size(start: Uint8Array) {
  if (ascii(start, 0, 3) !== "ID3") return 0;
  return 10 + start.subarray(6, 10).reduce((size, byte) => size * 128 + (byte & 127), 0); // Seven bits in each byte
}
