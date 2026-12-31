import type { DecoderDelays } from "./decoder-delays";
import type { StemInfo } from "./stem-info";

/** One audio file of a song, decoded as a whole. */
export type WholeStem = {
  buffer: AudioBuffer;
  /** How many samples of the buffer come before the beginning of the song. Negative if the beginning is missing. */
  late: number;
};

/** What the browser leaves in at the start, in seconds. */
function delayOf(info: StemInfo, delays: DecoderDelays) {
  if (info.kind === "vorbis") return delays.vorbis / info.sampleRate;
  if (info.kind === "mp3" && !info.tagged) return delays.untaggedMp3 / info.sampleRate;
  return 0;
}

type DecodeOptions = {
  /** The file is converted to this one. */
  rate: number;
  delays: DecoderDelays;
  /** The place in the file, in seconds, that counts as its beginning. */
  startAt: number;
};

/** Rejects if the browser cannot decode the file. */
export async function decodeStem(file: Blob, info: StemInfo, options: DecodeOptions): Promise<WholeStem> {
  const { rate, delays, startAt } = options;
  const buffer = await new OfflineAudioContext(2, 1, rate).decodeAudioData(await file.arrayBuffer());
  return { buffer, late: Math.round((delayOf(info, delays) + startAt) * rate) };
}

export const lengthOf = (stems: readonly WholeStem[]) => {
  return Math.max(0, ...stems.map(({ buffer, late }) => (buffer.length - late) / buffer.sampleRate));
};

/** Lets all stems play together, so that the given position of the song is heard at the given frame of the output. */
export function scheduleStems(stems: readonly WholeStem[], to: AudioNode, atFrame: number, fromFrame: number) {
  const { context } = to;
  for (const { buffer, late } of stems) {
    const first = fromFrame + late;
    if (first >= buffer.length) continue;
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(to);
    source.start((atFrame + Math.max(0, -first)) / context.sampleRate, Math.max(0, first) / context.sampleRate);
  }
}
