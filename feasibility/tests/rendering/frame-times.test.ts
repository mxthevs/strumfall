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

test("judges only the last song, since its last change of resolution (N-5)", () => {
  const frames = createFrameTimes();
  expect(frames.judged()).toBeNull();
  let at = 0;
  const add = (gap: number, times = 1) => {
    for (let i = 0; i < times; i++) {
      at += gap;
      frames.add(at, 0);
    }
  };
  const start = () => {
    frames.restart();
    add(5000);
  };
  frames.beginSong();
  start();
  add(100);
  frames.beginSong();
  start();
  add(40); // In the first two seconds
  add(10, 300);
  add(60); // Later
  expect(frames.judged()).toMatchObject({ late: 2, longestAtStart: 40 });
  frames.settle();
  add(20, 1498);
  add(25); // Not longer than 25 ms
  add(26);
  expect(frames.judged()).toMatchObject({ late: 1, longestAtStart: 40 });
  expect(frames.judged()?.seconds).toBeCloseTo(30.011);
  expect(frames.judged()?.latePerMinute).toBeCloseTo(60 / 30.011);
  expect(frames.judged()?.perSecond).toBeCloseTo(1500 / 30.011);
  expect(frames.judged()?.p99).toBeCloseTo(20.05);
  start(); // After a pause
  add(45);
  expect(frames.judged()).toMatchObject({ late: 2, longestAtStart: 45 });
});
