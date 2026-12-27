// Short pulses at known times over a quiet hum. The game finds them in its own two sounds to measure the decoders, and
// the tests find them in what is played. Also used by scripts/make-audio.mjs, so it must run in Node.js.

const pulseSeconds = 0.006;
const pulse = (t: number) => {
  if (t < 0 || t >= pulseSeconds) return 0;
  return 0.6 * Math.sin(2 * Math.PI * 1500 * t) * Math.sin((Math.PI * t) / pulseSeconds) ** 2;
};

/** Where the pulses are in the two sounds that the game measures with. */
export const knownPulses = [0.2, 0.5, 0.8];

export function makePulses(rate: number, seconds: number, times: readonly number[], humHz = 220): Float32Array {
  const samples = Float32Array.from({ length: seconds * rate }, (_, i) => {
    return 0.02 * Math.sin((2 * Math.PI * humHz * i) / rate);
  });
  for (const time of times) {
    const first = Math.ceil(time * rate);
    const last = Math.min(samples.length, first + Math.ceil(pulseSeconds * rate));
    for (let i = first; i < last; i++) samples[i] = (samples[i] ?? 0) + pulse(i / rate - time);
  }
  return samples;
}

/** How many samples later than expected each pulse is. Null if it is not within reach. */
export function findPulses(
  samples: Float32Array,
  rate: number,
  times: readonly number[],
  reachMs: number,
): (number | null)[] {
  const shape = Float32Array.from({ length: Math.ceil(pulseSeconds * rate) }, (_, i) => pulse(i / rate));
  const energy = shape.reduce((sum, value) => sum + value * value, 0);
  const reach = Math.ceil((reachMs / 1000) * rate);
  return times.map((time) => {
    const base = Math.round(time * rate);
    const match = (by: number) => {
      return shape.reduce((sum, value, i) => sum + value * (samples[base + by + i] ?? 0), 0) / energy;
    };
    let best = 0;
    let height = -Infinity;
    for (let by = -reach; by <= reach; by++) {
      const value = match(by);
      if (value > height) [best, height] = [by, value];
    }
    if (height < 0.4) return null;
    // The top of a curve through the three best places, because a pulse can lie between two samples
    const [before, after] = [match(best - 1), match(best + 1)];
    const between = (before - after) / (2 * (before - 2 * height + after) || 1);
    return base + best + between - time * rate;
  });
}
