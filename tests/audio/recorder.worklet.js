// Sends everything that passes through to the page, with its place in the output.
registerProcessor(
  "recorder",
  class extends AudioWorkletProcessor {
    process([input]) {
      if (input.length) this.port.postMessage({ at: currentFrame, channels: input.map((samples) => samples.slice()) });
      return true;
    }
  },
);
