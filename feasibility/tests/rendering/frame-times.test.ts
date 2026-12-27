import { expect, test } from "vitest";
import { createFrameTimes } from "../../src/rendering/frame-times";

test("counts missed frames, but not the time between songs", () => {
  const frames = createFrameTimes();
  expect(frames.result(null)).toBeNull();
  let at = 0;
  const add = (gap: number) => {
    at += gap;
    frames.add(at, 1);
  };
  for (let i = 0; i < 100; i++) add(10);
  add(20); // One missed
  add(41); // Three missed
  frames.restart();
  add(5000);
  for (let i = 0; i < 10; i++) add(10);
  const result = frames.result(null);
  expect(result?.missed).toBe(4);
  expect(result?.gap.count).toBe(111);
  expect(result?.gap.longest).toBe(41);
  expect(result?.gap.median).toBeCloseTo(10.05);
  expect(result?.perSecond).toBeCloseTo(1000 / ((109 * 10 + 61) / 111));
  expect(result?.work).toMatchObject({ count: 113, longest: 1 });
});

test("a very long gap is counted in full as the longest", () => {
  const frames = createFrameTimes();
  for (const at of [0, 10, 20, 900]) frames.add(at, 0);
  expect(frames.result(null)?.gap.longest).toBe(880);
});

test("two frames with the same time have no gap", () => {
  const frames = createFrameTimes();
  for (const at of [10, 20, 20, 30]) frames.add(at, 0);
  expect(frames.result(null)?.gap.count).toBe(2);
});

test("a picture that is always late misses frames of the display", () => {
  const frames = createFrameTimes();
  for (let i = 0; i <= 60; i++) frames.add((i * 1000) / 30, 0);
  expect(frames.result(60)?.missed).toBe(60);
  expect(frames.result(30)?.missed).toBe(0);
});
