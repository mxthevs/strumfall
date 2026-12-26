// Plays several stems from pieces and mixes them. Each piece says where in the song it belongs, so a late piece leaves
// silence and never shifts the song. record: also hands every block of the mix to the page.
registerProcessor("player", class extends AudioWorkletProcessor {
  constructor({ processorOptions: { stems, record, drop } }) {
    super();
    this.queues = Array.from({ length: stems }, () => []);
    this.volumes = new Array(stems).fill(1);
    this.start = Infinity;
    this.length = Infinity;
    this.missing = 0;
    this.late = 0;
    this.record = record;
    this.drop = drop; // A fault on purpose, to prove that the listening check notices it
    this.port.onmessage = ({ data }) => this.receive(data);
  }
  receive(data) {
    if (data.port) { data.port.onmessage = ({ data: more }) => this.receive(more); this.decoder = data.port; }
    if (data.start !== undefined) this.start = data.start;
    if (data.ends) this.queues[data.stem].ends = data.ends;
    if (data.volume !== undefined) this.volumes[data.stem] = data.volume;
    if (data.piece) {
      if (data.from + data.piece[0].length <= currentFrame - this.start) { this.late += 1; this.port.postMessage({ late: this.late }); }
      this.queues[data.stem].push({ from: data.from, piece: data.piece });
    }
    if (data.stop) this.stopped = true;
    if (data.status) this.port.postMessage({ missing: this.missing, late: this.late });
  }
  process(inputs, [output]) {
    if (this.stopped) return false;
    const at = currentFrame - this.start; // Position in the song of the first frame of this block
    if (at + 128 <= 0) return true;
    this.queues.forEach((queue, stem) => {
      while (queue.length && queue[0].from + queue[0].piece[0].length <= at) {
        const { piece } = queue.shift();
        this.decoder?.postMessage({ played: stem, piece }, piece.map((samples) => samples.buffer));
      }
      let covered = 0;
      for (const { from, piece } of queue) {
        if (from >= at + 128) break;
        const first = Math.max(0, from - at);
        const last = Math.min(128, from + piece[0].length - at);
        for (let channel = 0; channel < output.length; channel += 1) {
          const samples = piece[channel % piece.length];
          for (let i = first; i < last; i += 1) output[channel][i] += samples[at + i - from] * this.volumes[stem];
        }
        covered += last - Math.max(first, 0);
      }
      const wanted = Math.min(128, (queue.ends ?? Infinity) - at) - Math.max(0, -at);
      if (covered < wanted) this.missing += wanted - covered;
    });
    if (this.drop && Math.floor(currentFrame / 128) % 300 === 0) output.forEach((samples) => samples.fill(0, 0, 32));
    if (this.record) this.port.postMessage({ block: output.map((samples) => samples.slice()), at });
    return true;
  }
});
