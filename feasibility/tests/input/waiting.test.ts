import { expect, test } from "vitest";
import { createWaiting } from "../../src/input/waiting";

function after(gaps: number[]) {
  const waiting = createWaiting();
  let time = 100;
  waiting.read(time);
  for (const gap of gaps) {
    time += gap;
    waiting.read(time);
  }
  return waiting;
}

test("equal gaps: a press waits half of one in the median", () => {
  const result = after(Array(1000).fill(2)).result();
  expect(result?.readings).toBe(1001);
  expect(result?.perSecond).toBeCloseTo(500, 6);
  expect(result?.medianMs).toBeCloseTo(1, 1);
  expect(result?.p99Ms).toBeCloseTo(1.98, 1);
  expect(result?.longestMs).toBeCloseTo(2, 6);
});

test("a long gap counts for as long as it lasts", () => {
  // 900 ms in gaps of 1 ms and one of 100 ms. A press at a random moment is in the long one in 10% of all cases, and
  // waits more than 90 ms in 1% of all
  const result = after([...Array(900).fill(1), 100]).result();
  expect(Math.abs((result?.p99Ms ?? 0) - 90)).toBeLessThan(0.11);
});

test("gaps beyond the table are kept as the longest", () => {
  expect(after([1, 5000, 1]).result()?.longestMs).toBe(5000);
});

test("nothing to say before the second reading, or after a reset", () => {
  expect(createWaiting().result()).toBeNull();
  expect(after([]).result()).toBeNull();
  const waiting = after([5, 5]);
  waiting.reset();
  expect(waiting.result()).toBeNull();
  waiting.read(10_000); // The time before the reset is no gap
  waiting.read(10_001);
  expect(waiting.result()).toMatchObject({ longestMs: 1, readings: 2 });
});
