// Reads one audio file of any accepted type in pieces: Ogg Vorbis, Ogg Opus, MP3, and WAV. Runs on the page and in a worker.
// The packet readers started as a copy of SPK-012.
function reader(file) {
  let buffer = new Uint8Array(0);
  let from = 0;
  return {
    get bytes() { return buffer; },
    async need(count) {
      while (buffer.length < count && from < file.size) {
        const more = new Uint8Array(await file.slice(from, from + 65536).arrayBuffer());
        from += more.length;
        buffer = join([buffer, more]);
      }
      return buffer.length >= count;
    },
    drop(count) { buffer = buffer.subarray(count); },
  };
}
const join = (parts) => { const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };
const text = (bytes, from, length) => String.fromCharCode(...bytes.subarray(from, from + length));

// Yields { packet } for every packet and { end } with the sample position that each page states
async function* oggPackets(input) {
  let partial = [];
  while (await input.need(27)) {
    if (text(input.bytes, 0, 4) !== "OggS") throw new Error("Lost the Ogg page structure");
    const segments = input.bytes[26];
    if (!(await input.need(27 + segments))) return;
    const sizes = input.bytes.slice(27, 27 + segments);
    const position = Number(new DataView(input.bytes.buffer, input.bytes.byteOffset).getBigInt64(6, true));
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if (!(await input.need(27 + segments + total))) return;
    let at = 27 + segments;
    for (const size of sizes) {
      partial.push(input.bytes.slice(at, at + size));
      at += size;
      if (size < 255) { yield { packet: join(partial) }; partial = []; }
    }
    input.drop(at);
    if (position >= 0) yield { end: position };
  }
}
async function openOgg(input) {
  const packets = oggPackets(input);
  const nextPacket = async () => { for (;;) { const { value, done } = await packets.next(); if (done) throw new Error("The Ogg file ends early"); if (value.packet) return value.packet; } };
  const first = await nextPacket();
  const view = new DataView(first.buffer, first.byteOffset);
  const opus = text(first, 0, 8) === "OpusHead";
  if (!opus && text(first, 1, 6) !== "vorbis") throw new Error("Unknown sound inside the Ogg file");
  let config;
  let skip = 0;
  if (opus) {
    await nextPacket(); // Comments
    skip = view.getUint16(10, true);
    config = { codec: "opus", sampleRate: 48000, numberOfChannels: first[9] };
  } else {
    const headers = [first, await nextPacket(), await nextPacket()];
    const lacing = (size) => { const bytes = []; for (; size >= 255; size -= 255) bytes.push(255); return [...bytes, size]; };
    config = { codec: "vorbis", sampleRate: view.getUint32(12, true), numberOfChannels: first[11], description: join([new Uint8Array([2, ...lacing(headers[0].length), ...lacing(headers[1].length)]), ...headers]) };
  }
  let end = Infinity;
  let finished = false; // Every page states a position, but only the last one is the end of the sound
  return { kind: config.codec, config, skip, limit: () => (finished ? end - skip : Infinity), async *packets() { for await (const item of packets) { if (item.packet) yield item.packet; else end = item.end; } finished = true; } };
}

const rates = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const bitrates = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
function mp3Frame(bytes, at) {
  if (bytes[at] !== 0xff || (bytes[at + 1] & 0xe0) !== 0xe0) return null;
  const version = (bytes[at + 1] >> 3) & 3;
  const bitrate = bitrates[version === 3 ? 3 : 2][bytes[at + 2] >> 4];
  const rate = rates[version]?.[(bytes[at + 2] >> 2) & 3];
  if (((bytes[at + 1] >> 1) & 3) !== 1 || !bitrate || !rate) return null;
  const samples = version === 3 ? 1152 : 576;
  return { rate, samples, channels: bytes[at + 3] >> 6 === 3 ? 1 : 2, size: Math.floor((samples / 8) * bitrate * 1000 / rate) + ((bytes[at + 2] >> 1) & 1) };
}
const usualDecoderDelay = 529; // Safari cuts it itself, other browsers do not. See delays.mjs
const usualEncoderDelay = 576; // What LAME adds. Used for files that do not say it
async function openMp3(input, decoderDelay) {
  await input.need(10);
  if (text(input.bytes, 0, 3) === "ID3") {
    const head = input.bytes;
    const size = 10 + ((head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]);
    await input.need(size);
    input.drop(size);
  }
  await input.need(4096);
  while (!mp3Frame(input.bytes, 0)) { input.drop(1); if (!(await input.need(4))) throw new Error("No MP3 frame"); }
  const first = mp3Frame(input.bytes, 0);
  const start = text(input.bytes, 0, first.size);
  const at = Math.max(start.indexOf("Xing"), start.indexOf("Info"));
  let encoderDelay = usualEncoderDelay;
  let padding = null;
  if (at > 0) { // This frame holds no sound. LAME adds how many samples to drop at both ends
    if (/^(LAME|Lav[cf])/.test(start.slice(at + 120, at + 124))) {
      const b = input.bytes.subarray(at + 141, at + 144);
      encoderDelay = (b[0] << 4) | (b[1] >> 4);
      padding = ((b[1] & 15) << 8) | b[2];
    }
    input.drop(first.size);
  }
  let frames = 0;
  let finished = false;
  return {
    kind: "mp3", tagged: padding !== null, config: { codec: "mp3", sampleRate: first.rate, numberOfChannels: first.channels },
    skip: encoderDelay + decoderDelay,
    limit: () => (padding === null || !finished ? Infinity : frames * first.samples - encoderDelay - padding),
    async *packets() {
      while (await input.need(4)) {
        const frame = mp3Frame(input.bytes, 0);
        if (!frame || !(await input.need(frame.size))) break; // Tags at the end
        frames += 1;
        yield input.bytes.slice(0, frame.size);
        input.drop(frame.size);
      }
      finished = true;
    },
  };
}
async function openWav(input) {
  input.drop(12);
  let format = null;
  while (await input.need(8)) {
    const name = text(input.bytes, 0, 4);
    const size = new DataView(input.bytes.buffer, input.bytes.byteOffset).getUint32(4, true);
    input.drop(8);
    if (name === "data") {
      if (!format) throw new Error("The WAV file has no format");
      const { bits, float, channels, sampleRate } = format;
      const frame = (bits / 8) * channels;
      const count = Math.floor(size / frame);
      let left = count;
      return { kind: "wav", config: { sampleRate, numberOfChannels: channels }, skip: 0, limit: () => count, async *chunks() {
        while (left > 0) {
          await input.need(Math.min(left, 8192) * frame);
          const take = Math.min(left, 8192, Math.floor(input.bytes.length / frame));
          if (!take) return;
          const view = new DataView(input.bytes.buffer, input.bytes.byteOffset);
          const read = float ? (p) => view.getFloat32(p, true) : bits === 16 ? (p) => view.getInt16(p, true) / 32768 : bits === 24 ? (p) => ((view.getUint8(p) | (view.getUint16(p + 1, true) << 8)) << 8 >> 8) / 8388608 : bits === 32 ? (p) => view.getInt32(p, true) / 2147483648 : (p) => (view.getUint8(p) - 128) / 128;
          yield Array.from({ length: channels }, (_, channel) => Float32Array.from({ length: take }, (_, i) => read(i * frame + (channel * bits) / 8)));
          input.drop(take * frame);
          left -= take;
        }
      } };
    }
    await input.need(size + (size & 1));
    if (name === "fmt ") {
      const view = new DataView(input.bytes.buffer, input.bytes.byteOffset);
      const kind = view.getUint16(0, true) === 0xfffe ? view.getUint16(24, true) : view.getUint16(0, true);
      if (kind !== 1 && kind !== 3) throw new Error("Compressed WAV files are not supported");
      format = { float: kind === 3, channels: view.getUint16(2, true), sampleRate: view.getUint32(4, true), bits: view.getUint16(14, true) };
    }
    input.drop(size + (size & 1));
  }
  throw new Error("The WAV file has no sound");
}

export async function openStem(file, { decoderDelay = usualDecoderDelay } = {}) {
  const input = reader(file);
  await input.need(12);
  const start = text(input.bytes, 0, 4);
  if (start === "OggS") return openOgg(input);
  if (start === "RIFF") return openWav(input);
  if (start.startsWith("ID3") || input.bytes[0] === 0xff) return openMp3(input, decoderDelay);
  throw new Error("Unknown type of sound file");
}

// Decoded sound as it comes from the decoder, with nothing cut off
async function* decoded(stem) {
  if (stem.chunks) { yield* stem.chunks(); return; }
  const ready = [];
  let failure = null;
  let wake = null;
  const decoder = new AudioDecoder({
    error: (error) => { failure = error; wake?.(); },
    output: (data) => {
      try { // An error thrown here would reach neither the caller nor the decoder's own error handler
        if (!data.numberOfFrames) return; // Firefox starts Vorbis with an empty block, and refuses to copy it
        const channels = Array.from({ length: data.numberOfChannels }, () => new Float32Array(data.numberOfFrames));
        channels.forEach((samples, planeIndex) => data.copyTo(samples, { planeIndex, format: "f32-planar" }));
        ready.push(channels);
      } catch (error) { failure = error; } finally { data.close(); wake?.(); }
    },
  });
  decoder.addEventListener("dequeue", () => wake?.());
  decoder.configure(stem.config);
  let timestamp = 0;
  try {
    for await (const data of stem.packets()) {
      decoder.decode(new EncodedAudioChunk({ type: "key", timestamp, data }));
      timestamp += 20000;
      while (decoder.decodeQueueSize > 30 && !failure) await new Promise((done) => { wake = done; });
      if (failure) throw failure;
      while (ready.length) yield ready.shift();
    }
    await decoder.flush();
    if (failure) throw failure;
    while (ready.length) yield ready.shift();
  } finally { if (decoder.state !== "closed") decoder.close(); }
}

// Sound from its true start to its true end. cut: false leaves the known delay in, to prove that the test notices
export async function* trimmed(stem, { cut = true } = {}) {
  let skip = cut ? stem.skip : 0;
  let given = 0;
  let held = null; // The last chunk waits, because only the end of the file says where to stop
  const fit = (chunk) => { const room = Math.min(chunk[0].length, Math.max(0, stem.limit() - given)); given += room; return room === chunk[0].length ? chunk : chunk.map((samples) => samples.subarray(0, room)); };
  const waiting = [];
  for await (held of decoded(stem)) {
    if (skip >= held[0].length) { skip -= held[0].length; continue; }
    waiting.push(skip ? held.map((samples) => samples.subarray(skip)) : held);
    skip = 0;
    while (waiting.length > 12) yield fit(waiting.shift());
  }
  for (const chunk of waiting) { const part = fit(chunk); if (part[0].length) yield part; }
}

// Converts the sample rate with a windowed sinc filter, keeping positions exact
const reach = 16;
const steps = 512;
export function createResampler(from, to, channels) {
  if (from === to) return { push: (chunk) => chunk, end: () => null };
  const ratio = from / to;
  const cutoff = Math.min(1, to / from) * 0.95;
  const width = reach / cutoff;
  const half = Math.ceil(width);
  const table = new Float32Array((half + 1) * steps + 2);
  for (let i = 0; i < table.length; i += 1) { const x = i / steps; table[i] = x >= width ? 0 : (x === 0 ? 1 : Math.sin(Math.PI * x * cutoff) / (Math.PI * x * cutoff)) * cutoff * (0.42 + 0.5 * Math.cos((Math.PI * x) / width) + 0.08 * Math.cos((2 * Math.PI * x) / width)); }
  let history = Array.from({ length: channels }, () => new Float32Array(half)); // Silence before the start
  let first = -half; // Input position of history[0]
  let made = 0;
  const run = (chunk, last) => {
    history = history.map((old, channel) => { const all = new Float32Array(old.length + chunk[channel].length); all.set(old); all.set(chunk[channel], old.length); return all; });
    const available = first + history[0].length;
    const count = Math.max(0, Math.floor((available - half - (last ? 0 : 1)) / ratio) - made + (last ? 0 : 0));
    const out = history.map(() => new Float32Array(count));
    for (let n = 0; n < count; n += 1) {
      const position = (made + n) * ratio;
      const middle = Math.floor(position);
      const sums = new Float64Array(channels);
      for (let i = middle - half + 1; i <= middle + half; i += 1) {
        const x = Math.abs(position - i) * steps;
        const at = Math.floor(x);
        const weight = table[at] + (table[at + 1] - table[at]) * (x - at);
        for (let channel = 0; channel < channels; channel += 1) sums[channel] += history[channel][i - first] * weight;
      }
      for (let channel = 0; channel < channels; channel += 1) out[channel][n] = sums[channel];
    }
    made += count;
    const drop = Math.max(0, Math.floor(made * ratio) - half - first);
    history = history.map((all) => all.slice(drop));
    first += drop;
    return out;
  };
  return { push: (chunk) => run(chunk, false), end: () => run(Array.from({ length: channels }, () => new Float32Array(half + Math.ceil(ratio))), true) };
}

// Pieces of one length at the wanted rate, in order
export async function* pieces(stem, rate, length, options) {
  const channels = stem.config.numberOfChannels;
  const resampler = createResampler(stem.config.sampleRate, rate, channels);
  let piece = null;
  let filled = 0;
  function* fill(chunk) {
    for (let at = 0; at < chunk[0].length;) {
      piece ??= Array.from({ length: channels }, () => new Float32Array(length));
      const take = Math.min(length - filled, chunk[0].length - at);
      chunk.forEach((samples, channel) => piece[channel].set(samples.subarray(at, at + take), filled));
      filled += take; at += take;
      if (filled === length) { yield piece; piece = null; filled = 0; }
    }
  }
  for await (const chunk of trimmed(stem, options)) yield* fill(resampler.push(chunk));
  const rest = resampler.end();
  if (rest) yield* fill(rest);
  if (filled) yield piece.map((samples) => samples.slice(0, filled));
}
