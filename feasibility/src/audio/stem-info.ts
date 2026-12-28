/** What the start of an audio file says. */
export type StemInfo = {
  kind: "vorbis" | "opus" | "mp3";
  sampleRate: number;
  /** An MP3 file that says how much silence its encoder added. Browsers then cut it. */
  tagged: boolean;
};

/** How far into the file, after a tag, its first frame is searched. */
export const mp3Search = 65536;

export const ascii = (bytes: Uint8Array, from: number, length: number) => {
  return String.fromCharCode(...bytes.subarray(from, from + length));
};

const rates: Partial<Record<number, number[]>> = {
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
};
const bitrates = {
  long: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  short: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};

export function mp3Frame(bytes: Uint8Array, at: number) {
  const [sync = 0, second = 0, third = 0, fourth = 0] = bytes.subarray(at, at + 4);
  if (sync !== 0xff || (second & 0xe6) !== 0xe2) return null; // Layer 3 only
  const version = (second >> 3) & 3;
  const sampleRate = rates[version]?.[(third >> 2) & 3];
  const bitrate = bitrates[version === 3 ? "long" : "short"][third >> 4];
  if (!sampleRate || !bitrate) return null;
  const samples = version === 3 ? 1152 : 576;
  const size = Math.floor((samples * bitrate * 125) / sampleRate) + ((third >> 1) & 1);
  return { sampleRate, samples, channels: fourth >> 6 === 3 ? 1 : 2, size };
}

/** The first frame, and what it says about the silence that the encoder added at both ends, in samples. */
export function findMp3(bytes: Uint8Array) {
  for (let at = 0; at < bytes.length - 4; at++) {
    const frame = mp3Frame(bytes, at);
    // Other data can look like the start of a frame, but hardly twice at the right distance
    if (!frame || !mp3Frame(bytes, at + frame.size)) continue;
    const text = ascii(bytes, at, Math.min(frame.size, 400));
    const tag = Math.max(text.indexOf("Xing"), text.indexOf("Info"));
    const hasSound = tag <= 0 && !text.includes("VBRI"); // The frame of a tag holds none
    if (tag <= 0 || !/^(LAME|Lav[cf])/.test(text.slice(tag + 120))) return { at, frame, hasSound, added: null };
    const [high = 0, both = 0, low = 0] = bytes.subarray(at + tag + 141, at + tag + 144);
    return { at, frame, hasSound, added: { start: (high << 4) | (both >> 4), end: ((both & 15) << 8) | low } };
  }
  return null;
}

/** The size of a tag before the sound, which may include a large picture. */
export function id3Size(start: Uint8Array) {
  if (ascii(start, 0, 3) !== "ID3") return 0;
  return 10 + start.subarray(6, 10).reduce((size, byte) => size * 128 + (byte & 127), 0); // Seven bits in each byte
}

const slice = async (file: Blob, from: number, length: number) => {
  return new Uint8Array(await file.slice(from, from + length).arrayBuffer());
};

/** Reads only the start of the file. Null if it is none of the three kinds. */
export async function readStemInfo(file: Blob): Promise<StemInfo | null> {
  const start = await slice(file, 0, 128);
  if (ascii(start, 0, 4) === "OggS") {
    const packet = 27 + (start[26] ?? 0);
    if (ascii(start, packet, 8) === "OpusHead") return { kind: "opus", sampleRate: 48000, tagged: false };
    if (ascii(start, packet, 7) !== "\x01vorbis" || start.length < packet + 16) return null;
    const sampleRate = new DataView(start.buffer).getUint32(packet + 12, true);
    // Browsers refuse to open an output far outside of these, and only a damaged file says so
    const isPossible = sampleRate >= 8000 && sampleRate <= 192000;
    return isPossible ? { kind: "vorbis", sampleRate, tagged: false } : null;
  }
  const found = findMp3(await slice(file, id3Size(start), mp3Search));
  return found && { kind: "mp3", sampleRate: found.frame.sampleRate, tagged: found.added !== null };
}

/**
 * The rate for the output of a song: the one that most of its files have, and the higher one in a tie. The order of the
 * files must not matter, because it depends on the disk (F-11). Null without files.
 */
export function songRate(infos: readonly StemInfo[]): number | null {
  const counts = new Map<number, number>();
  for (const { sampleRate } of infos) counts.set(sampleRate, (counts.get(sampleRate) ?? 0) + 1);
  const [best] = [...counts].sort(([rate, count], [otherRate, other]) => other - count || otherRate - rate);
  return best?.[0] ?? null;
}
