// How evenly the picture is drawn while songs play (SPEC-001, F-35). Its memory is reserved once (F-37).
const step = 0.1; // Milliseconds
const steps = 2000; // The last one also holds everything longer

/** The limits of N-5 that this file helps to judge, approved by the owner on 2026-12-28. Milliseconds. */
const lateMs = 25;
const beginMs = 2000;

function createTimes() {
  const counts = new Uint32Array(steps);
  let count = 0;
  let sum = 0;
  let longest = 0;
  return {
    counts,
    clear() {
      counts.fill(0);
      count = 0;
      sum = 0;
      longest = 0;
    },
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
  const song = createTimes(); // The last song, since its last change of resolution
  let late = 0;
  let sinceStart = 0;
  let longestAtStart = 0;
  let last: number | null = null;
  const settle = () => {
    song.clear();
    late = 0;
  };
  return {
    /** A new song. What is judged begins again, and the times of the session go on. */
    beginSong() {
      settle();
      longestAtStart = 0;
    },
    /** After a change of resolution, only the frames from then on are judged. */
    settle,
    /** Begins again, because the time between two songs is not a missed frame. */
    restart() {
      last = null;
      sinceStart = 0;
    },
    /** With the browser's time of the frame, and how long the game worked in it. Both are in milliseconds. */
    add(frame: number, worked: number) {
      if (last !== null && frame > last) {
        const gap = frame - last;
        gaps.add(gap);
        song.add(gap);
        if (gap > lateMs) late++;
        if (sinceStart < beginMs) longestAtStart = Math.max(longestAtStart, gap);
        sinceStart += gap;
      }
      last = frame;
      work.add(worked);
    },
    /** The numbers that N-5 limits, or null before the second frame. The start is also that after a pause. */
    judged() {
      const { count, average, p99 } = song.result();
      if (!count) return null;
      const seconds = (count * average) / 1000;
      return { perSecond: 1000 / average, p99, late, latePerMinute: (late * 60) / seconds, seconds, longestAtStart };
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
