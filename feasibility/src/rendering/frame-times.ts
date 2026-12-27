// How evenly the picture is drawn while songs play (SPEC-001, F-35). Its memory is reserved once (F-37).
const step = 0.1; // Milliseconds
const steps = 2000; // The last one also holds everything longer

function createTimes() {
  const counts = new Uint32Array(steps);
  let count = 0;
  let sum = 0;
  let longest = 0;
  return {
    counts,
    add(time: number) {
      const index = Math.min(steps - 1, Math.floor(time / step + 1e-6));
      counts[index] = (counts[index] ?? 0) + 1;
      count++;
      sum += time;
      longest = Math.max(longest, time);
    },
    /** Median and 99th percentile are in the middle of their step. */
    result() {
      const below = (share: number) => {
        let found = 0;
        const index = counts.findIndex((each) => {
          found += each;
          return found >= share * count;
        });
        return Math.min(longest, (index + 0.5) * step);
      };
      return { count, average: sum / count, median: below(0.5), p99: below(0.99), longest };
    },
  };
}

export function createFrameTimes() {
  const gaps = createTimes();
  const work = createTimes();
  let last: number | null = null;
  return {
    /** Begins again, because the time between two songs is not a missed frame. */
    restart() {
      last = null;
    },
    /** With the browser's time of the frame, and how long the game worked in it. Both are in milliseconds. */
    add(frame: number, worked: number) {
      if (last !== null && frame > last) gaps.add(frame - last);
      last = frame;
      work.add(worked);
    },
    /**
     * Null before the second frame. A gap of about two frames of the display counts as one missed frame, and so on. Only
     * if its rate is unknown, the median gap stands for it, because that would hide a picture that is always late.
     */
    result(refreshHz: number | null) {
      const gap = gaps.result();
      if (!gap.count) return null;
      const usual = refreshHz ? 1000 / refreshHz : gap.median;
      const missed = gaps.counts.reduce((sum, count, index) => {
        return count ? sum + count * Math.max(0, Math.round(((index + 0.5) * step) / usual) - 1) : sum;
      }, 0);
      return { perSecond: 1000 / gap.average, gap, missed, work: work.result() };
    },
  };
}
