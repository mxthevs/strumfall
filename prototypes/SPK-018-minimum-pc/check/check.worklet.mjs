// Plays a very quiet tone for half a second and reports how many blocks ran
registerProcessor("from-file", class extends AudioWorkletProcessor {
  process(inputs, [[output]]) {
    this.blocks = (this.blocks ?? 0) + 1;
    for (let i = 0; i < output.length; i += 1) output[i] = 0.003 * Math.sin((2 * Math.PI * 440 * (currentFrame + i)) / sampleRate);
    if (this.blocks === 188) this.port.postMessage({ blocks: this.blocks });
    return this.blocks < 188;
  }
});
