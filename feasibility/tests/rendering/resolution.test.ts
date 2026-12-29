// Which resolution is chosen and when it goes down (SPEC-004, AC-1 and AC-2).
import { expect, test } from "vitest";
import type { ResolutionStep } from "../../../src/settings/resolution-steps";
import { chooseStep, createWatch, LATE_FRAMES, stepsWithin } from "../../src/rendering/resolution";

test("no step is larger than its place, but there is always one", () => {
  expect(stepsWithin(1920)).toEqual([540, 720, 900, 1080]);
  expect(stepsWithin(1919)).toEqual([540, 720, 900, 1080]); // Rounded
  expect(stepsWithin(1685)).toEqual([540, 720, 900]);
  expect(stepsWithin(5000)).toEqual([540, 720, 900, 1080, 1260, 1440]);
  expect(stepsWithin(300)).toEqual([540]);
});

/** A computer that needs this long for each frame, and so much more for each million pixels. */
function computer(fixed: number, perMillion: number) {
  const measured: ResolutionStep[] = [];
  const measure = async (height: ResolutionStep) => {
    measured.push(height);
    return fixed + (perMillion * height * height * 16) / 9 / 1e6;
  };
  return { measured, measure };
}

test("the largest step that leaves the reserve is chosen", async () => {
  const all = stepsWithin(2560);
  expect(await chooseStep(all, computer(1, 0.1).measure)).toBe(1440);
  expect(await chooseStep(all, computer(1, 5).measure)).toBe(1080); // 11.4 ms, and 15.1 ms for the next
  expect(await chooseStep(all, computer(1, 40).measure)).toBe(540);
  expect(await chooseStep(stepsWithin(1920), computer(1, 0.1).measure)).toBe(1080);
  const single = computer(1, 1);
  expect(await chooseStep([540], single.measure)).toBe(540);
  expect(single.measured).toEqual([]);
});

test("a step that turns out slower than predicted is not kept", async () => {
  const { measure } = computer(1, 0.1);
  const worse = async (height: ResolutionStep) => (height >= 1260 ? 20 : measure(height));
  expect(await chooseStep(stepsWithin(2560), worse)).toBe(1080);
});

/** Feeds seconds of frames, each with this many that take twice as long. Gives the seconds after which it went down. */
function watchSeconds(refreshHz: number, late: readonly number[]) {
  const watch = createWatch(refreshHz);
  const usual = 1000 / refreshHz;
  const found: number[] = [];
  let now = 0;
  watch.isTooSlow(now);
  for (const [i, count] of late.entries()) {
    const end = now + 1000;
    for (let frame = 0; now < end - 0.01; frame++) {
      now += frame < count ? Math.max(2 * usual, 1000 / 30) : usual;
      if (watch.isTooSlow(now)) found.push(i + 1);
    }
  }
  return found;
}

test("only frames that are missed again and again count", () => {
  const some = LATE_FRAMES + 1; // One more, because a second can end inside of a frame
  expect(watchSeconds(60, [0, 0, 0, 0, 0])).toEqual([]);
  expect(watchSeconds(60, [some, 0, 0, some, 0])).toEqual([]); // Something else kept the computer busy for a moment
  expect(watchSeconds(60, [1, 1, 1, 1, 1])).toEqual([]);
  expect(watchSeconds(60, [some, some, 0, 0, 0])).toHaveLength(1);
  expect(watchSeconds(180, [some, some, 0, 0, 0])).toHaveLength(1);
});

test("a fast display is not held to more than 60 frames per second, and a slow one to its own rate", () => {
  const steady = (refreshHz: number, gap: number) => {
    const watch = createWatch(refreshHz);
    return Array.from({ length: 300 }, (_, i) => watch.isTooSlow(i * gap)).includes(true);
  };
  expect(steady(180, 1000 / 60)).toBe(false);
  expect(steady(50, 20)).toBe(false);
  expect(steady(30, 1000 / 30)).toBe(false);
  expect(steady(60, 1000 / 30)).toBe(true);
});

test("a pause is not a missed frame", () => {
  const watch = createWatch(60);
  let now = 0;
  const play = (frames: number, gap: number) => {
    return Array.from({ length: frames }, () => {
      now += gap;
      return watch.isTooSlow(now);
    }).includes(true);
  };
  play(10, 1000 / 60);
  play(LATE_FRAMES - 1, 1000 / 30); // With the pause, this would be a slow second
  watch.restart();
  now += 5000;
  expect(play(LATE_FRAMES + 1, 1000 / 30)).toBe(false);
  expect(play(60, 1000 / 60)).toBe(false); // Only one slow second
});
