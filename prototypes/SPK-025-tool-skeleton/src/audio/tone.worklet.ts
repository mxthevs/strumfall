class Tone extends AudioWorkletProcessor {
  process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
    outputs[0]?.[0]?.fill(0.25);
    return true;
  }
}
registerProcessor("tone", Tone);
