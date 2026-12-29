// Sends everything that passes through to the page, with its place in the output.
registerProcessor(
  "recorder",
  class extends AudioWorkletProcessor {
    next = 0;
    process([input]) {
      // Under load, Chromium sometimes names the last block's place again, although this is the next one
      const at = Math.max(currentFrame, this.next);
      this.next = at + 128;
      if (input.length) this.port.postMessage({ at, channels: input.map((samples) => samples.slice()) });
      return true;
    }
  },
);
