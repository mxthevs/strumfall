// How long a press at a random moment waits until it is read, from the gaps between readings (SPK-021). A gap of
// length g holds g / total of all moments, and a press in it waits evenly between 0 and g.
export type Waiting = {
  readings: number;
  perSecond: number;
  medianMs: number;
  p99Ms: number;
  longestMs: number;
};

const STEP = 0.05; // Milliseconds. The results are rounded up to it
const STEPS = 2000; // The last one also holds everything longer

/** Its memory is reserved once, so it can run during a whole song (SPEC-001, F-37). */
export function createWaiting() {
  const counts = new Float64Array(STEPS);
  const sums = new Float64Array(STEPS);
  let last: number | null = null;
  let longest = 0;
  return {
    read(time: number) {
      if (last !== null) {
        const gap = Math.max(0, time - last);
        const index = Math.min(STEPS - 1, Math.floor(gap / STEP));
        counts[index] = (counts[index] ?? 0) + 1;
        sums[index] = (sums[index] ?? 0) + gap;
        longest = Math.max(longest, gap);
      }
      last = time;
    },
    reset() {
      counts.fill(0);
      sums.fill(0);
      last = null;
      longest = 0;
    },
    /** Null until there are two readings at different times. */
    result(): Waiting | null {
      const gaps = counts.reduce((sum, count) => sum + count, 0);
      const total = sums.reduce((sum, value) => sum + value, 0);
      if (total === 0) return null;
      // The shortest wait that all but this share of the moments stay below
      const waitFor = (share: number) => {
        let count = 0;
        let sum = 0;
        for (let i = STEPS - 1; i >= 0; i--) {
          count += counts[i] ?? 0;
          sum += sums[i] ?? 0;
          if ((sum - count * i * STEP) / total > share) return Math.min(longest, (i + 1) * STEP);
        }
        return 0;
      };
      return {
        readings: gaps + 1,
        perSecond: (1000 * gaps) / total,
        medianMs: waitFor(0.5),
        p99Ms: waitFor(0.01),
        longestMs: longest,
      };
    },
  };
}
