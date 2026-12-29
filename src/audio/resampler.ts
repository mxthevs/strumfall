// Converts the sample rate with a windowed sinc filter, and keeps every position exact. Adapted from our own SPK-019.
const REACH = 16; // Zero crossings on each side
const STEPS = 512; // Of the table between two samples

/** One half of the filter, at every step from its middle to its end. */
function makeTable(width: number, half: number, cutoff: number) {
  return Float32Array.from({ length: (half + 1) * STEPS + 2 }, (_, i) => {
    const x = i / STEPS;
    if (x >= width) return 0;
    const turn = Math.PI * x * cutoff;
    const blackman = 0.42 + 0.5 * Math.cos((Math.PI * x) / width) + 0.08 * Math.cos((2 * Math.PI * x) / width);
    return (x === 0 ? 1 : Math.sin(turn) / turn) * cutoff * blackman;
  });
}

const append = (old: Float32Array, more: Float32Array) => {
  const all = new Float32Array(old.length + more.length);
  all.set(old);
  all.set(more, old.length);
  return all;
};

export type Resampler = {
  push: (block: Float32Array[]) => Float32Array[];
  /** What was still waiting for later input. */
  end: () => Float32Array[];
};

/** Takes the sound in blocks of any length. */
export function createResampler(from: number, to: number, channels: number): Resampler {
  if (from === to) return { push: (block) => block, end: () => [] };
  const ratio = from / to;
  const cutoff = Math.min(1, to / from) * 0.95;
  const width = REACH / cutoff;
  const half = Math.ceil(width);
  const table = makeTable(width, half, cutoff);
  let kept = Array.from({ length: channels }, () => new Float32Array(half)); // Silence before the start
  let first = -half; // The input position of the first kept sample
  let made = 0;

  /** The sound between the samples, at a position of the input. */
  function valueAt(samples: Float32Array, position: number) {
    const middle = Math.floor(position);
    let sum = 0;
    for (let i = middle - half + 1; i <= middle + half; i++) {
      const x = Math.abs(position - i) * STEPS;
      const at = Math.floor(x);
      const low = table[at] ?? 0;
      sum += (samples[i - first] ?? 0) * (low + ((table[at + 1] ?? 0) - low) * (x - at));
    }
    return sum;
  }

  function push(block: Float32Array[]) {
    kept = kept.map((old, channel) => append(old, block[channel] ?? new Float32Array()));
    const available = first + (kept[0]?.length ?? 0);
    const count = Math.max(0, Math.floor((available - half - 1) / ratio) - made);
    const out = kept.map((samples) => {
      return Float32Array.from({ length: count }, (_, n) => valueAt(samples, (made + n) * ratio));
    });
    made += count;
    const drop = Math.max(0, Math.floor(made * ratio) - half - first);
    kept = kept.map((samples) => samples.slice(drop));
    first += drop;
    return out;
  }
  return {
    push,
    end: () => push(Array.from({ length: channels }, () => new Float32Array(half + Math.ceil(ratio) + 1))),
  };
}
