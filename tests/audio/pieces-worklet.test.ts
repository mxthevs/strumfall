// The player of the pieces without a browser, so that the test decides what the browser tells it.
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { ToWorklet } from "../../src/audio/piece-messages";

type Processor = {
  port: { onmessage: (event: { data: unknown }) => void };
  process: (inputs: Float32Array[][], outputs: Float32Array[][]) => boolean;
};
let create: new (options: object) => Processor;

beforeAll(async () => {
  vi.stubGlobal(
    "AudioWorkletProcessor",
    class {
      port = { postMessage() {} };
    },
  );
  vi.stubGlobal("currentFrame", 0);
  vi.stubGlobal("registerProcessor", (_: string, processor: typeof create) => {
    create = processor;
  });
  await import("../../src/audio/pieces.worklet");
});
afterAll(() => vi.unstubAllGlobals());

test("plays on if the browser names the same place for two blocks, as Chromium does under load", () => {
  const player = new create({ processorOptions: { stems: 1, start: 0, from: 0 } });
  const decoder: { onmessage?: (event: { data: ToWorklet }) => void; postMessage(): void } = { postMessage() {} };
  player.port.onmessage({ data: { decoder } });
  const piece = [Float32Array.from({ length: 1000 }, (_, i) => i + 1)];
  decoder.onmessage?.({ data: { stem: 0, from: 0, piece } });
  const heard = [0, 128, 128, 384].flatMap((place) => {
    vi.stubGlobal("currentFrame", place);
    const output = new Float32Array(128);
    player.process([], [[output]]);
    return [...output];
  });
  expect(heard).toEqual(Array.from({ length: 512 }, (_, i) => i + 1));
});
