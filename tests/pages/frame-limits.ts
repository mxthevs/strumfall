import type { createFrameTimes } from "../rendering/frame-times";

export type JudgedFrames = NonNullable<ReturnType<ReturnType<typeof createFrameTimes>["judged"]>>;

/** The limits for frames that the owner approved on 2026-12-28 (docs/testing/performance-budgets.md). */
export const holdsFrameLimits = ({ perSecond, p99, latePerMinute, longestAtStart }: JudgedFrames) => {
  return perSecond >= 59.5 && p99 < 25 && latePerMinute <= 6 && longestAtStart <= 50;
};

export function describeFrames({ perSecond, p99, latePerMinute, longestAtStart, seconds }: JudgedFrames) {
  return [
    `${seconds.toFixed(1)} s with ${perSecond.toFixed(1)} frames per second, 99% below ${p99.toFixed(2)} ms`,
    `  Longer than 25 ms: ${latePerMinute.toFixed(1)} in a minute. Longest in the first two seconds: ${longestAtStart.toFixed(2)} ms`,
  ];
}
