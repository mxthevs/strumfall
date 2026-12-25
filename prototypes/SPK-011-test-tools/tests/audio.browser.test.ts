import { expect, test } from "vitest";
// Exists only in browsers: a click placed on an exact sample
test("starts a sound on the requested sample", async () => {
  const context = new OfflineAudioContext(1, 1000, 48000);
  const buffer = new AudioBuffer({ length: 1, sampleRate: 48000 });
  buffer.getChannelData(0)[0] = 1;
  const source = new AudioBufferSourceNode(context, { buffer });
  source.connect(context.destination);
  source.start(480 / 48000);
  const samples = (await context.startRendering()).getChannelData(0);
  expect(samples.indexOf(1)).toBe(480);
});
