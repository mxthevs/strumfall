import { expect, test } from "vitest";
import { createOutputDelay } from "../../src/audio/output-delay";
import { createSongClock } from "../../src/audio/song-clock";
import { createClockError } from "./clock-error";

/** An audio clock that moves in steps, as real ones do, and is read once per frame. */
function run(options: {
  seconds: number;
  frame?: (i: number) => number;
  lost?: (now: number) => number;
  step?: number;
}) {
  const { seconds, frame = () => 1000 / 60, lost = () => 0, step = 10 } = options;
  const clock = createSongClock();
  const error = createClockError();
  const jumps: { now: number; jump: number }[] = [];
  const errors: number[] = [];
  let now = 5000;
  for (let i = 0; now < 5000 + seconds * 1000; i++) {
    const audio = now - 5000 - lost(now - 5000);
    const read = Math.floor(audio / step) * step;
    const { time, jump } = clock.update(now, read);
    if (jump !== null) jumps.push({ now: now - 5000, jump });
    error.add(now, read, time);
    // On average, a stepped clock is half a step late
    if (now > 7000) errors.push(Math.abs(time - (audio - step / 2)));
    now += frame(i);
  }
  return { jumps, longest: Math.max(...errors), error: error.result() };
}

test("follows a coarse clock smoothly (N-3)", () => {
  const { jumps, longest, error } = run({ seconds: 20 });
  expect(jumps).toEqual([]);
  expect(longest).toBeLessThan(2);
  expect(error?.p99Ms).toBeLessThan(2);
});

test.each([18, 30, 70])("finds a loss of %i ms within a second, and its size (AC-10)", (size) => {
  const { jumps } = run({ seconds: 6, lost: (at) => (at > 4000 ? size : 0) });
  expect(jumps[0]?.now).toBeGreaterThan(4000);
  expect(jumps[0]?.now).toBeLessThan(5000);
  expect(jumps[0]?.jump).toBeGreaterThan(-size - 10);
  expect(jumps[0]?.jump).toBeLessThan(-size + 10);
});

test("still finds the smallest loss with a fine clock, whose steps look as long as a frame", () => {
  const { jumps } = run({ seconds: 6, step: 3, lost: (at) => (at > 4000 ? 18 : 0) });
  expect(jumps[0]?.now).toBeLessThan(5000);
});

test("a late step of a clock with a long sound buffer is no jump, but a larger loss is (F-14)", () => {
  // From the third second on, the clock hardly ever shows its newest step in time
  const step = 40;
  const late = (at: number) => (at > 3000 && at % 1000 > 300 ? 0.6 * step : 0);
  expect(run({ seconds: 20, step, lost: late }).jumps).toEqual([]);
  const { jumps } = run({ seconds: 6, step, lost: (at) => (at > 4000 ? 100 : 0) });
  expect(jumps[0]?.now).toBeLessThan(5000);
});

test("a clock that answers late while every frame is slow is no jump, as in Firefox (F-14)", () => {
  const slow = { seconds: 12, frame: (i: number) => (i > 240 ? 30 : 1000 / 60) };
  expect(run({ ...slow, lost: (at) => (at > 4100 ? 30 : 0) }).jumps).toEqual([]);
  // The end of the slow frames brings the clock back
  const frame = (i: number) => (i > 240 && i < 375 ? 30 : 1000 / 60);
  expect(run({ seconds: 12, frame, lost: (at) => (at > 4100 && at < 8000 ? 30 : 0) }).jumps).toEqual([]);
});

test("slow frames still show a loss longer than one and a half of them (F-14)", () => {
  const { jumps } = run({ seconds: 12, frame: () => 30, lost: (at) => (at > 6000 ? 70 : 0) });
  expect(jumps[0]?.now).toBeGreaterThan(6000);
  expect(jumps[0]?.now).toBeLessThan(7500);
});

test("at 50 frames per second, the limit is the usual one (F-14)", () => {
  const { jumps } = run({ seconds: 8, frame: () => 20, step: 3, lost: (at) => (at > 5000 ? 18 : 0) });
  expect(jumps[0]?.now).toBeGreaterThan(5000);
  expect(jumps[0]?.now).toBeLessThan(6000);
});

test("states the whole size of a loss that takes time", () => {
  const { jumps } = run({ seconds: 6, step: 3, lost: (at) => Math.min(100, Math.max(0, at - 4000)) });
  expect(jumps[0]?.jump).toBeLessThan(-90);
});

test("finds a clock that jumps ahead", () => {
  const { jumps } = run({ seconds: 6, lost: (at) => (at > 4000 ? -40 : 0) });
  expect(jumps[0]?.jump).toBeGreaterThan(30);
});

test("corrects small losses slowly instead of reporting them", () => {
  const { jumps, longest } = run({ seconds: 10, step: 3, lost: (at) => (at > 4000 ? 7 : 0) });
  expect(jumps).toEqual([]);
  expect(longest).toBeLessThan(8);
  expect(longest).toBeGreaterThan(5);
});

test("long frames alone are no jump", () => {
  const { jumps } = run({ seconds: 20, frame: (i) => (i % 50 ? 1000 / 60 : 150) });
  expect(jumps).toEqual([]);
});

test("the error of a clock is measured against the average of a second, also above 1,000 frames", () => {
  for (const gap of [16.1, 0.5]) {
    const error = createClockError();
    for (let now = 0; now < 5000; now += gap) error.add(now, Math.floor(now / 10) * 10, now - 5 + (now > 2000 ? 3 : 0));
    const result = error.result();
    // With 1 ms between readings, their average is half a millisecond above the middle of a step
    expect(result?.longestMs).toBeGreaterThan(2.4);
    expect(result?.longestMs).toBeLessThan(3.6);
    expect(result?.medianMs).toBeGreaterThan(2.4);
  }
});

test("finds a loss behind which the page stood still, as when a computer sleeps", () => {
  const { jumps } = run({
    seconds: 20,
    frame: (i) => (i === 200 ? 5000 : 1000 / 60),
    lost: (at) => (at > 5000 ? 4000 : 0),
  });
  expect(jumps[0]?.jump).toBeLessThan(-3900);
  const { jumps: none } = run({ seconds: 20, frame: (i) => (i === 200 ? 5000 : 1000 / 60) });
  expect(none).toEqual([]);
});

test("finds the right place soon after the start", () => {
  const clock = createSongClock();
  let error = Infinity;
  for (let now = 0; now < 500; now += 1000 / 60) {
    error = Math.abs(clock.update(now, Math.floor(now / 20) * 20).time - (now - 10));
  }
  expect(error).toBeLessThan(2);
});

test("the 99% limit also covers rare errors that the median does not show", () => {
  const error = createClockError();
  for (let i = 0; i < 1000; i++) error.add(i * 10, i * 10, i * 10 + (i % 20 ? 0 : 4));
  expect(error.result()?.medianMs).toBeLessThan(0.1);
  expect(error.result()?.p99Ms).toBeGreaterThan(3.9);
});

test("the error keeps its results after a pause, and does not mix both sides", () => {
  const error = createClockError();
  expect(error.result()).toBeNull();
  for (let now = 0; now < 3000; now += 10) error.add(now, now - 100, now - 100);
  const before = error.result()?.readings ?? 0;
  error.restart();
  for (let now = 3000; now < 6000; now += 10) error.add(now, now - 2000, now - 2000);
  expect(error.result()?.longestMs).toBeLessThan(0.001);
  expect(error.result()?.readings).toBeGreaterThan(before * 1.8);
});

test("a flickering output delay hardly moves the song (F-15)", () => {
  const smooth = createOutputDelay();
  let used = 0;
  const feed = (from: number, to: number, value: number) => {
    for (let now = from; now < to; now += 10) used = smooth(now, value);
  };
  feed(0, 100, 0); // Not known yet
  feed(100, 2000, 40);
  expect(used).toBe(40);
  feed(2000, 2030, 10);
  expect(used).toBeGreaterThan(38);
  feed(2030, 9000, 15);
  expect(used).toBeCloseTo(15, 1);
});

test("one old reading after a busy page hardly moves the song, as in Firefox (SPEC-003)", () => {
  const clock = createSongClock();
  const BUSY = 330;
  let now = 0;
  for (; now < 5000; now += 1000 / 60) clock.update(now, now);
  now += BUSY;
  const { time } = clock.update(now, now - BUSY);
  expect(now - time).toBeLessThan(15);
  for (let i = 0; i < 60; i++) {
    now += 1000 / 60;
    expect(clock.update(now, now).jump).toBeNull();
  }
});
