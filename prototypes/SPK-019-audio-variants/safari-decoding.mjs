// Imitates in Edge how Safari 26.2 differed in the run of 2026-12-26, in samples of the file: MP3 comes without the decoder's delay of
// 529 samples, and decodeAudioData gives Vorbis 128 samples early. Works on the page and in a worker.
const mp3Rate = (head) => { for (let i = 0; i < head.length - 2; i += 1) { const [a, b, c] = [0, 1, 2].map((n) => head.charCodeAt(i + n)); if (a === 0xff && (b & 0xe6) === 0xe2 && (c & 12) !== 12) return [44100, 48000, 32000][(c >> 2) & 3] / (((b >> 3) & 3) === 3 ? 1 : 2); } return null; };
const early = (channels, by) => channels.map((samples) => { const moved = new Float32Array(samples.length); moved.set(samples.subarray(by)); return moved; });
const Original = globalThis.AudioDecoder;
globalThis.AudioDecoder = class extends EventTarget {
  constructor({ output, error }) {
    super();
    this.drop = 0;
    this.inner = new Original({ error, output: (data) => {
      if (!this.drop) { output(data); return; }
      const { sampleRate, numberOfFrames, numberOfChannels, timestamp } = data;
      this.last = { sampleRate, numberOfChannels, timestamp };
      const skip = Math.min(this.left, numberOfFrames);
      this.left -= skip;
      const kept = new Float32Array((numberOfFrames - skip) * numberOfChannels);
      if (kept.length) for (let planeIndex = 0; planeIndex < numberOfChannels; planeIndex += 1) data.copyTo(kept.subarray(planeIndex * (numberOfFrames - skip)), { planeIndex, frameOffset: skip, format: "f32-planar" });
      data.close();
      if (kept.length) output(new Original.Data({ format: "f32-planar", sampleRate, numberOfFrames: numberOfFrames - skip, numberOfChannels, timestamp, data: kept }));
    } });
    this.output = output;
    this.inner.addEventListener("dequeue", () => this.dispatchEvent(new Event("dequeue")));
  }
  configure(config) { this.drop = config.codec === "mp3" ? 529 : 0; this.left = this.drop; this.inner.configure(config); }
  decode(chunk) { this.inner.decode(chunk); }
  get decodeQueueSize() { return this.inner.decodeQueueSize; }
  get state() { return this.inner.state; }
  close() { this.inner.close(); }
  async flush() { // The total length stays the same
    await this.inner.flush();
    if (this.last) this.output(new Original.Data({ format: "f32-planar", numberOfFrames: 529, ...this.last, data: new Float32Array(529 * this.last.numberOfChannels) }));
  }
};
Original.Data = AudioData;
if (globalThis.OfflineAudioContext) {
  const { decodeAudioData } = OfflineAudioContext.prototype;
  OfflineAudioContext.prototype.decodeAudioData = async function (bytes) {
    const head = String.fromCharCode(...new Uint8Array(bytes, 0, 4096));
    const rate = head.includes("\x01vorbis") ? new DataView(bytes).getUint32(head.indexOf("\x01vorbis") + 12, true) : null;
    const untagged = !head.startsWith("RIFF") && !head.startsWith("OggS") && !/Xing|Info/.test(head);
    const buffer = await decodeAudioData.call(this, bytes);
    const by = rate ? Math.round((128 * buffer.sampleRate) / rate) : untagged ? Math.round((529 * buffer.sampleRate) / mp3Rate(head)) : 0;
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, channel) => buffer.getChannelData(channel));
    early(channels, by).forEach((samples, channel) => buffer.copyToChannel(samples, channel));
    return buffer;
  };
}
