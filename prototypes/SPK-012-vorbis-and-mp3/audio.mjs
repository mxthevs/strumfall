// Splits Ogg Vorbis and MP3 files into packets, reading 64 KB at a time, and decodes them with WebCodecs.
function reader(file) {
  let buffer = new Uint8Array(0);
  let from = 0;
  return {
    get bytes() { return buffer; },
    async need(count) {
      while (buffer.length < count && from < file.size) {
        const more = new Uint8Array(await file.slice(from, from + 65536).arrayBuffer());
        from += more.length;
        const joined = new Uint8Array(buffer.length + more.length);
        joined.set(buffer); joined.set(more, buffer.length);
        buffer = joined;
      }
      return buffer.length >= count;
    },
    drop(count) { buffer = buffer.subarray(count); },
  };
}
const join = (parts) => { const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };

// Yields { packet } for every packet and { end } with the sample position that each page states
async function* oggPackets(file) {
  const input = reader(file);
  let partial = [];
  while (await input.need(27)) {
    const page = input.bytes;
    if (String.fromCharCode(...page.subarray(0, 4)) !== "OggS") throw new Error("Lost the Ogg page structure");
    const segments = page[26];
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
export async function openVorbis(file) {
  const packets = oggPackets(file);
  const headers = [];
  while (headers.length < 3) { const { packet } = (await packets.next()).value; if (packet) headers.push(packet); }
  const view = new DataView(headers[0].buffer);
  const lacing = (size) => { const bytes = []; for (; size >= 255; size -= 255) bytes.push(255); return [...bytes, size]; };
  const description = join([new Uint8Array([2, ...lacing(headers[0].length), ...lacing(headers[1].length)]), ...headers]);
  let end = null;
  return {
    config: { codec: "vorbis", sampleRate: view.getUint32(12, true), numberOfChannels: headers[0][11], description },
    get length() { return end; }, // Known once the last page was read
    async *packets() { for await (const item of packets) { if (item.packet) yield item.packet; else end = item.end; } },
  };
}

const rates = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const bitrates = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
function mp3Frame(bytes, at) {
  if (bytes[at] !== 0xff || (bytes[at + 1] & 0xe0) !== 0xe0) return null;
  const version = (bytes[at + 1] >> 3) & 3;
  const layer = (bytes[at + 1] >> 1) & 3;
  const bitrate = bitrates[version === 3 ? 3 : 2][bytes[at + 2] >> 4];
  const rate = rates[version]?.[(bytes[at + 2] >> 2) & 3];
  if (layer !== 1 || !bitrate || !rate) return null;
  const samples = version === 3 ? 1152 : 576;
  return { rate, samples, channels: bytes[at + 3] >> 6 === 3 ? 1 : 2, size: Math.floor((samples / 8) * bitrate * 1000 / rate) + ((bytes[at + 2] >> 1) & 1) };
}
export async function openMp3(file) {
  const input = reader(file);
  await input.need(10);
  const head = input.bytes;
  if (String.fromCharCode(...head.subarray(0, 3)) === "ID3") {
    const size = 10 + ((head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]);
    await input.need(size);
    input.drop(size);
  }
  await input.need(4096);
  while (!mp3Frame(input.bytes, 0)) { input.drop(1); if (!(await input.need(4))) throw new Error("No MP3 frame"); }
  const first = mp3Frame(input.bytes, 0);
  const text = String.fromCharCode(...input.bytes.subarray(0, first.size));
  const at = Math.max(text.indexOf("Xing"), text.indexOf("Info"));
  let skip = 0;
  let padding = 0;
  let tagged = false;
  if (at > 0) { // This frame holds no sound. LAME adds how many samples to drop at both ends
    tagged = true;
    const lame = at + 120;
    if (/^(LAME|Lav[cf])/.test(text.slice(lame, lame + 4))) {
      const b = input.bytes.subarray(lame + 21, lame + 24);
      skip = (b[0] << 4) | (b[1] >> 4);
      padding = ((b[1] & 15) << 8) | b[2];
    }
    input.drop(first.size);
  }
  let frames = 0;
  return {
    config: { codec: "mp3", sampleRate: first.rate, numberOfChannels: first.channels },
    tag: { tagged, skip, padding },
    get length() { return frames * first.samples; },
    async *packets() {
      while (await input.need(4)) {
        const frame = mp3Frame(input.bytes, 0);
        if (!frame) return; // Tags at the end
        if (!(await input.need(frame.size))) return;
        frames += 1;
        yield input.bytes.slice(0, frame.size);
        input.drop(frame.size);
      }
    },
  };
}

// Decodes everything, one packet after another, and joins the result for comparison
export async function decodeInPieces(source, seconds = Infinity) {
  const parts = [];
  let held = 0;
  let failure = null;
  const decoder = new AudioDecoder({
    error: (error) => { failure = error; },
    output: (data) => {
      const channels = Array.from({ length: data.numberOfChannels }, () => new Float32Array(data.numberOfFrames));
      channels.forEach((samples, planeIndex) => data.copyTo(samples, { planeIndex, format: "f32-planar" }));
      parts.push(channels); held += data.numberOfFrames; data.close();
    },
  });
  decoder.configure(source.config);
  let time = 0;
  for await (const data of source.packets()) {
    if (failure) throw failure;
    decoder.decode(new EncodedAudioChunk({ type: "key", timestamp: time, data }));
    time += 20000;
    while (decoder.decodeQueueSize > 60) await new Promise((done) => decoder.addEventListener("dequeue", done, { once: true }));
    if (held > seconds * source.config.sampleRate) break;
  }
  await decoder.flush();
  decoder.close();
  if (failure) throw failure;
  return Array.from({ length: source.config.numberOfChannels }, (_, channel) => join32(parts.map((part) => part[channel])));
}
function join32(parts) { const all = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; }
