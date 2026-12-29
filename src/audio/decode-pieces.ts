// Decodes one file from its true start to its true end, in pieces of one second (ADR-0010). Adapted from our own SPK-019.
import { decodePackets } from "./decode-packets";
import type { PackedStem } from "./packed-stem";
import { createResampler } from "./resampler";

/** Cuts sound of any length into pieces of `length` samples, up to `total` samples. */
function createCutter(length: number, total: number, channels: number) {
  let made = 0;
  let filled = 0;
  let piece: Float32Array[] | null = null;
  return {
    *cut(block: readonly Float32Array[]) {
      const usable = Math.min(block[0]?.length ?? 0, total - made);
      for (let at = 0; at < usable; ) {
        piece ??= Array.from({ length: channels }, () => new Float32Array(length));
        const take = Math.min(length - filled, usable - at);
        for (const [channel, samples] of piece.entries()) {
          samples.set(block[channel]?.subarray(at, at + take) ?? [], filled);
        }
        filled += take;
        at += take;
        made += take;
        if (filled < length) continue;
        yield piece;
        piece = null;
        filled = 0;
      }
    },
    /** What is left at the end, shorter than the other pieces. */
    rest: () => piece?.map((samples) => samples.slice(0, filled)) ?? null,
  };
}

/** Pieces of `rate` samples at that rate. Only the last one is shorter. */
export async function* decodePieces(stem: PackedStem, rate: number): AsyncGenerator<Float32Array[]> {
  const { sampleRate, numberOfChannels: channels } = stem.config;
  const resampler = createResampler(sampleRate, rate, channels);
  const cutter = createCutter(rate, Math.round((stem.samples * rate) / sampleRate), channels);
  let skip = stem.skip;
  for await (const block of decodePackets(stem)) {
    const early = Math.min(skip, block[0]?.length ?? 0);
    skip -= early;
    // A file can say stereo at its start and hold mono sound
    const all = Array.from({ length: channels }, (_, channel) => {
      return block[channel % block.length]?.subarray(early) ?? new Float32Array();
    });
    yield* cutter.cut(resampler.push(all));
  }
  yield* cutter.cut(resampler.end());
  const rest = cutter.rest();
  if (rest) yield rest;
}
