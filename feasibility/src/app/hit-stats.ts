// Hits and timing of the session, for the report (SPEC-001, F-35). Only totals, because a list of notes would show parts
// of the chart.
import type { Attempt } from "../../../src/gameplay/attempt";

const attemptLimit = 50; // In the report (F-37)
const binMs = 10;
const bins = 7; // To each side, up to the window of 70 ms

const ms = (seconds: number) => `${Math.abs(seconds * 1000).toFixed(1)} ms`;

/** What the player sees at the end of a song (F-25). */
export function resultLines(attempt: Attempt): string[] {
  const { hits, misses, wrongStrums } = attempt.state;
  const timing = attempt.timing();
  return [
    `Hits: ${hits}`,
    `Misses: ${misses}`,
    `Wrong strums: ${wrongStrums}`,
    timing
      ? `Timing: ${ms(timing.averageSeconds)} ${timing.averageSeconds < 0 ? "early" : "late"} on average, scatter ${ms(timing.scatterSeconds)}`
      : "Timing: no presses to measure",
  ];
}

export function createHitStats() {
  const counts = new Uint32Array(2 * bins);
  const done: string[] = [];
  let left = 0;

  const isEmpty = ({ state }: Attempt) => state.hits + state.misses === 0;
  const lineOf = (attempt: Attempt, end: string) => `${end}: ${resultLines(attempt).join(", ")}`;
  function count(into: Uint32Array, attempt: Attempt) {
    for (const error of attempt.errors) {
      const bin = Math.max(0, Math.min(2 * bins - 1, Math.floor((error * 1000) / binMs) + bins));
      into[bin] = (into[bin] ?? 0) + 1;
    }
  }

  return {
    add(attempt: Attempt, end: "To the end" | "Ended early") {
      if (isEmpty(attempt)) return;
      count(counts, attempt);
      if (done.length < attemptLimit) done.push(lineOf(attempt, end));
      else left++;
    },
    /** With the attempt that is not over yet, if there is one. */
    lines(current: Attempt | null): string[] {
      const open = current && !isEmpty(current) ? current : null;
      if (!done.length && !open) return ["Nothing played yet"];
      const all = counts.slice();
      if (open) count(all, open);
      return [
        ...done,
        ...(left ? [`${left} more were left out`] : []),
        ...(open ? [lineOf(open, "Not over yet")] : []),
        "Presses by their distance from the note, negative if early:",
        ...[...all].map((number, i) => `  ${(i - bins) * binMs} to ${(i - bins + 1) * binMs} ms: ${number}`),
      ];
    },
  };
}
