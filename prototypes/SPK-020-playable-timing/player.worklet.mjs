// Plays one prepared song from a given frame. Reports its position, so that pausing can be checked.
registerProcessor("song", class extends AudioWorkletProcessor {
  constructor({ processorOptions: { samples, start } }) {
    super();
    this.samples = samples;
    this.start = start;
    this.port.onmessage = ({ data }) => { if (data === "where") this.port.postMessage({ frame: currentFrame - this.start }); if (data === "stop") this.stopped = true; };
  }
  process(inputs, [output]) {
    if (this.stopped) return false;
    const at = currentFrame - this.start;
    for (let i = Math.max(0, -at); i < 128 && at + i < this.samples.length; i += 1) for (const channel of output) channel[i] = this.samples[at + i];
    return true;
  }
});
