import { expect, test } from "vitest";
import { startPlayback } from "../../src/audio/playback";

test("a pause is never before the place that was shown, although the audio clock moves in steps (F-16)", () => {
  const step = 0.02;
  const output = Object.assign(new EventTarget(), {
    sampleRate: 48000,
    currentTime: 0,
    outputLatency: 0,
    state: "running",
    close: () => Promise.resolve(),
  });
  const playback = startPlayback({
    context: output as unknown as AudioContext,
    sound: { whole: [], pieces: null, seconds: 3 },
    from: 0,
    silence: 0.5,
    onInterrupted() {},
    onGaps() {},
    to: output as unknown as AudioNode,
  });
  let shown = 0;
  for (let now = 0; now <= 1519; now++) {
    output.currentTime = Math.floor(now / 1000 / step) * step;
    shown = playback.update(now) ?? Number.NaN;
  }
  const read = output.currentTime - 0.5;
  expect(shown).toBeGreaterThan(read + 0.005); // Or this test shows nothing
  expect(playback.pause()).toBe(shown);
  expect(playback.pause()).toBeNull(); // It is over
});
