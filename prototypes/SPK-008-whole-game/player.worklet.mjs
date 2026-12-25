// Plays one track from pieces sent by the page, and hands each piece back when it has been played.
registerProcessor("player", class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pieces = [];
    this.at = 0; // Position inside the first piece
    this.start = Infinity; // Frame at which the first piece begins
    this.missing = 0;
    this.port.onmessage = ({ data }) => { if (data.start !== undefined) this.start = data.start; else if (data.ended) this.ended = true; else this.pieces.push(data.piece); };
  }
  process(inputs, [output]) {
    for (let i = Math.max(0, Math.min(this.start - currentFrame, 128)); i < 128;) {
      const piece = this.pieces[0];
      if (!piece) { if (!this.ended) { this.missing += 128 - i; this.port.postMessage({ missing: this.missing }); } break; }
      const take = Math.min(128 - i, piece[0].length - this.at);
      for (let channel = 0; channel < output.length; channel += 1) output[channel].set(piece[channel % piece.length].subarray(this.at, this.at + take), i);
      i += take;
      this.at += take;
      if (this.at === piece[0].length) { this.pieces.shift(); this.at = 0; this.port.postMessage({ played: piece }, piece.map((samples) => samples.buffer)); }
    }
    return true;
  }
});
