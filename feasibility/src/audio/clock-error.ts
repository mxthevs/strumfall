// How far the song clock is from the audio clock (N-3). The audio clock is coarse, so the average of its readings over
// the surrounding second stands for its true value, as in SPK-018.
const half = 500; // Milliseconds
const apart = 1; // Milliseconds. Faster readings are left out, so that a whole second always fits
const size = 1024;
const step = 0.05; // Milliseconds
const steps = 2000; // The last one also holds everything larger

/** Its memory is reserved once (F-37). */
export function createClockError() {
  const times = new Float64Array(size);
  const readings = new Float64Array(size);
  const clocks = new Float64Array(size);
  const counts = new Uint32Array(steps);
  let first = 0; // These three count up, and their place in the arrays is the rest of a division by the size
  let middle = 0;
  let next = 0;
  let sum = 0;
  let judged = 0;
  let longest = 0;
  const at = (list: Float64Array, i: number) => list[i % size] ?? 0;
  const drop = () => {
    sum -= at(readings, first);
    first++;
  };

  return {
    /** Begins again after a pause, but keeps the results. */
    restart() {
      first = next;
      middle = next;
      sum = 0;
    },
    /** Both times are of the same moment, on the clock of the song. */
    add(now: number, audio: number, clock: number) {
      if (next > first && now - at(times, next - 1) < apart) return;
      if (next - first === size) drop();
      const place = next % size;
      times[place] = now;
      readings[place] = audio - now;
      clocks[place] = clock - now;
      sum += audio - now;
      next++;
      while (at(times, first) < now - 2 * half) drop();
      middle = Math.max(middle, first);
      for (; at(times, middle) <= now - half; middle++) {
        if (at(times, middle) - at(times, first) < half * 0.9) continue; // Too little before it
        const error = Math.abs(at(clocks, middle) - sum / (next - first));
        const index = Math.min(steps - 1, Math.floor(error / step));
        counts[index] = (counts[index] ?? 0) + 1;
        longest = Math.max(longest, error);
        judged++;
      }
    },
    /** Null before the first full second. Median and 99th percentile are rounded up to 0.05 ms. */
    result() {
      if (!judged) return null;
      const below = (share: number) => {
        let count = 0;
        const index = counts.findIndex((each) => {
          count += each;
          return count >= share * judged;
        });
        return Math.min(longest, (index + 1) * step);
      };
      return { readings: judged, medianMs: below(0.5), p99Ms: below(0.99), longestMs: longest };
    },
  };
}
export type ClockError = ReturnType<typeof createClockError>;
