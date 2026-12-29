/** A WAV file with samples as 32-bit numbers, so that every one stays exactly as it is. */
export function makeWav(rate: number, channels: readonly Float32Array[]) {
  const count = channels.length;
  const size = (channels[0]?.length ?? 0) * count * 4;
  const head = new DataView(new ArrayBuffer(44));
  const text = (at: number, value: string) => {
    for (const [i, letter] of [...value].entries()) head.setUint8(at + i, letter.charCodeAt(0));
  };
  text(0, "RIFF");
  head.setUint32(4, 36 + size, true);
  text(8, "WAVEfmt ");
  head.setUint32(16, 16, true);
  head.setUint16(20, 3, true); // Floating point
  head.setUint16(22, count, true);
  head.setUint32(24, rate, true);
  head.setUint32(28, rate * count * 4, true);
  head.setUint16(32, count * 4, true);
  head.setUint16(34, 32, true);
  text(36, "data");
  head.setUint32(40, size, true);
  const mixed = new Float32Array(size / 4);
  for (const [channel, samples] of channels.entries()) {
    for (const [i, sample] of samples.entries()) mixed[i * count + channel] = sample;
  }
  return new Blob([head, mixed]);
}
