import type { DecoderDelays } from "./decoder-delays";
import type { StemInfo } from "./stem-info";

/** One audio file of a song, decoded as a whole. */
export type WholeStem = {
  buffer: AudioBuffer;
  /** How many samples of the buffer come before the true start. Negative if the start is missing. */
  late: number;
};

/** What the browser leaves in at the start, in seconds. */
function delayOf(info: StemInfo, delays: DecoderDelays) {
  if (info.kind === "vorbis") return delays.vorbis / info.sampleRate;
  if (info.kind === "mp3" && !info.tagged) return delays.untaggedMp3 / info.sampleRate;
  return 0;
}

/** Rejects if the browser cannot decode the file. It is converted to the given sample rate. */
export async function decodeStem(file: Blob, info: StemInfo, rate: number, delays: DecoderDelays): Promise<WholeStem> {
  const buffer = await new OfflineAudioContext(2, 1, rate).decodeAudioData(await file.arrayBuffer());
  return { buffer, late: Math.round(delayOf(info, delays) * rate) };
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
