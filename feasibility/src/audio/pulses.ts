// Short pulses at known times. The game finds them in its own two sounds to measure the decoders, and the tests find them
// in what is played.

export const PULSE_SECONDS = 0.006;
/** The height of a pulse, so many seconds after its beginning. */
export const pulseAt = (t: number) => {
  if (t < 0 || t >= PULSE_SECONDS) return 0;
  return 0.6 * Math.sin(2 * Math.PI * 1500 * t) * Math.sin((Math.PI * t) / PULSE_SECONDS) ** 2;
};

/** How many samples later than expected each pulse is. Null if it is not within reach. */
export function findPulses(
  samples: Float32Array,
  rate: number,
  times: readonly number[],
  reachMs: number,
): (number | null)[] {
  const shape = Float32Array.from({ length: Math.ceil(PULSE_SECONDS * rate) }, (_, i) => pulseAt(i / rate));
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
