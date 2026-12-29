// The song waits for the clocks after the page was busy, because the next reading is too old (SPEC-001, F-32).
import { expect, test, vi } from "vitest";
import { catchUp } from "../../src/audio/output";

/** An audio clock whose readings stay behind until this moment. */
const lagging = (until: () => boolean) => {
  return {
    get currentTime() {
      return until() ? 2 : 1;
    },
  } as BaseAudioContext;
};

test("waits for a new reading of the audio clock", async () => {
  let isNew = false;
  let isOver = false;
  const waiting = catchUp(lagging(() => isNew)).then(() => {
    isOver = true;
  });
  await new Promise((done) => setTimeout(done, 100));
  expect(isOver).toBe(false);
  isNew = true;
  await waiting;
});

test("waits for a second frame, because the first can carry the old time", async () => {
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((frame) => frames.push(frame));
  let isOver = false;
  const waiting = catchUp(lagging(() => frames.length > 0)).then(() => {
    isOver = true;
  });
  frames[0]?.(0);
  await expect.poll(() => frames.length).toBe(2);
  expect(isOver).toBe(false);
  frames[1]?.(0);
  await waiting;
  vi.restoreAllMocks();
});

test("goes on without frames, and without a clock that moves", async () => {
  vi.spyOn(globalThis, "requestAnimationFrame").mockReturnValue(0);
  await catchUp(lagging(() => false));
  vi.restoreAllMocks();
});
