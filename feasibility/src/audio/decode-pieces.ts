// Decodes one file from its true start to its true end, in pieces of one second (ADR-0010). Adapted from our own SPK-019.

import { openMp3 } from "./mp3-stem";
import { openOgg } from "./ogg-stem";
import type { PackedStem } from "./packed-stem";
import { createResampler } from "./resampler";
import type { StemInfo } from "./stem-info";

const queueLimit = 30; // Packets inside of the decoder

export const openStem = (file: Blob, { kind }: StemInfo, mp3DecoderDelay: number) => {
  return kind === "mp3" ? openMp3(file, mp3DecoderDelay) : openOgg(file);
};

/** What the decoder gives, with nothing cut off. */
export async function* decodeAll({ config, packets }: PackedStem): AsyncGenerator<Float32Array[]> {
  const ready: Float32Array[][] = [];
  let failure: unknown = null;
  let wake = () => {};
  const decoder = new AudioDecoder({
    error(error) {
      failure = error;
      wake();
    },
    output(data) {
      try {
        // An error here would reach nobody. Firefox starts Vorbis with an empty block, and refuses to copy it
        if (!data.numberOfFrames) return;
        const channels = Array.from({ length: data.numberOfChannels }, (_, planeIndex) => {
          const samples = new Float32Array(data.numberOfFrames);
          data.copyTo(samples, { planeIndex, format: "f32-planar" });
          return samples;
        });
        ready.push(channels);
      } catch (error) {
        failure = error;
      } finally {
        data.close();
        wake();
      }
    },
  });
  decoder.addEventListener("dequeue", () => wake());
  const check = () => {
    if (failure) throw failure;
  };
  try {
    decoder.configure(config);
    let timestamp = 0;
    for await (const data of packets()) {
      check();
      decoder.decode(new EncodedAudioChunk({ type: "key", timestamp, data }));
      timestamp += 20_000; // Only the order counts
      while (decoder.decodeQueueSize > queueLimit && !failure) {
        await new Promise<void>((done) => {
          wake = done;
        });
      }
      check();
      yield* ready.splice(0);
    }
    await decoder.flush();
    check();
    yield* ready.splice(0);
  } finally {
    if (decoder.state !== "closed") decoder.close();
  }
}

/** Pieces of `rate` samples at that rate. Only the last one is shorter. */
export async function* decodePieces(stem: PackedStem, rate: number): AsyncGenerator<Float32Array[]> {
  const channels = stem.config.numberOfChannels;
  const resampler = createResampler(stem.config.sampleRate, rate, channels);
  const total = Math.round((stem.samples * rate) / stem.config.sampleRate);
  let made = 0;
  let filled = 0;
  let piece: Float32Array[] | null = null;
  function* fill(block: Float32Array[] | null) {
    const length = Math.min(block?.[0]?.length ?? 0, total - made);
    for (let at = 0; at < length; ) {
      const target: Float32Array[] = piece ?? Array.from({ length: channels }, () => new Float32Array(rate));
      piece = target;
      const take = Math.min(rate - filled, length - at);
      for (const [channel, samples] of target.entries()) {
        samples.set(block?.[channel]?.subarray(at, at + take) ?? [], filled);
      }
      filled += take;
      at += take;
      made += take;
      if (filled < rate) continue;
      yield target;
      piece = null;
      filled = 0;
    }
  }
  let skip = stem.skip;
  for await (const block of decodeAll(stem)) {
    const cut = Math.min(skip, block[0]?.length ?? 0);
    skip -= cut;
    // A file can say stereo at its start and hold mono sound
    const all = Array.from(
      { length: channels },
      (_, i) => block[i % block.length]?.subarray(cut) ?? new Float32Array(),
    );
    yield* fill(resampler.push(all));
  }
  yield* fill(resampler.end());
  const rest: Float32Array[] | null = piece;
  if (rest) yield (rest as Float32Array[]).map((samples) => samples.slice(0, filled));
}
