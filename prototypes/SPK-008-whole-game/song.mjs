// Reads a .sng file lazily, and decodes its Ogg Opus tracks either whole or in pieces.
export async function openSng(file) {
  const read = async (from, length) => new Uint8Array(await file.slice(from, from + length).arrayBuffer());
  const number = (bytes, at) => Number(new DataView(bytes.buffer, bytes.byteOffset).getBigUint64(at, true));
  const head = await read(0, 34);
  const mask = head.slice(10, 26);
  const metadataLength = number(head, 26);
  const metadata = await read(34, metadataLength);
  const text = new TextDecoder();
  const ini = {};
  let at = 8;
  const field = () => { const length = new DataView(metadata.buffer).getInt32(at, true); const value = text.decode(metadata.subarray(at + 4, at + 4 + length)); at += 4 + length; return value; };
  for (let left = number(metadata, 0); left > 0; left -= 1) { const key = field(); ini[key.toLowerCase()] = field(); }
  const index = await read(42 + metadataLength, number(await read(34 + metadataLength, 8), 0));
  const files = new Map();
  at = 8;
  for (let left = number(index, 0); left > 0; left -= 1) {
    const length = index[at];
    const name = text.decode(index.subarray(at + 1, at + 1 + length)).toLowerCase();
    const size = number(index, at + 1 + length);
    const start = number(index, at + 9 + length);
    at += 17 + length;
    files.set(name, { size, async read(from = 0, count = size) {
      const bytes = await read(start + from, Math.min(count, size - from));
      for (let i = 0; i < bytes.length; i += 1) bytes[i] ^= mask[(from + i) % 16] ^ ((from + i) & 0xff);
      return bytes;
    } });
  }
  return { ini, files };
}

// Yields Opus packets from an Ogg file, reading 64 KB at a time. The first one yielded is the OpusHead header.
export async function* opusPackets(entry) {
  let buffer = new Uint8Array(0);
  let from = 0;
  let partial = [];
  let packets = 0;
  const need = async (count) => {
    while (buffer.length < count && from < entry.size) {
      const more = await entry.read(from, 65536);
      from += more.length;
      const joined = new Uint8Array(buffer.length + more.length);
      joined.set(buffer);
      joined.set(more, buffer.length);
      buffer = joined;
    }
    return buffer.length >= count;
  };
  while (await need(27)) {
    if (buffer[0] !== 0x4f || buffer[1] !== 0x67) throw new Error("Lost the Ogg page structure");
    const segments = buffer[26];
    if (!(await need(27 + segments))) return;
    const sizes = buffer.slice(27, 27 + segments);
    const body = 27 + segments;
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if (!(await need(body + total))) return;
    let at = body;
    for (const size of sizes) {
      partial.push(buffer.slice(at, at + size));
      at += size;
      if (size === 255) continue; // The packet continues in the next segment
      const packet = new Uint8Array(partial.reduce((sum, part) => sum + part.length, 0));
      let to = 0;
      for (const part of partial) { packet.set(part, to); to += part.length; }
      partial = [];
      packets += 1;
      if (packets !== 2) yield packet; // The second packet holds comments
    }
    buffer = buffer.slice(at);
  }
}

// Hands out pieces of one second each, in order. Holds no more than what was asked for.
export async function openStream(entry) {
  const packets = opusPackets(entry);
  const head = (await packets.next()).value;
  const channels = head[9];
  let skip = new DataView(head.buffer).getUint16(10, true); // Samples to drop at the start
  const rate = 48000;
  let ready = [];
  let held = 0;
  let failure = null;
  let ended = false;
  const decoder = new AudioDecoder({ output: (data) => { ready.push(data); held += data.numberOfFrames; wake?.(); }, error: (error) => { failure = error; wake?.(); } });
  decoder.addEventListener("dequeue", () => wake?.());
  decoder.configure({ codec: "opus", sampleRate: rate, numberOfChannels: channels });
  let packetTime = 0;
  // Waits for the decoder. Never use a new MessageChannel per wait: unclosed ones made Firefox's memory grow all song long
  let wake = null;
  const pause = () => new Promise((done) => { wake = done; });
  return {
    channels,
    // Returns one array of samples per channel. spare: arrays from a finished piece, filled again instead of allocating
    async next(spare) {
      while (held < rate + skip && !(ended && decoder.decodeQueueSize === 0)) {
        if (failure) throw failure;
        if (!ended && decoder.decodeQueueSize < 60) {
          const { value, done } = await packets.next();
          if (done) { ended = true; await decoder.flush(); } else { decoder.decode(new EncodedAudioChunk({ type: "key", timestamp: packetTime, data: value })); packetTime += 20000; }
        } else await pause();
      }
      const length = Math.min(rate, held - skip);
      if (length <= 0) { decoder.close(); return null; }
      const piece = spare?.[0].length === length ? spare : Array.from({ length: channels }, () => new Float32Array(length));
      let filled = 0;
      while (filled < length) {
        const data = ready[0];
        const available = data.numberOfFrames - skip;
        if (available <= 0) { skip -= data.numberOfFrames; held -= data.numberOfFrames; data.close(); ready.shift(); continue; }
        const take = Math.min(available, length - filled);
        for (let channel = 0; channel < channels; channel += 1) {
          data.copyTo(piece[channel].subarray(filled, filled + take), { planeIndex: channel, frameOffset: skip, frameCount: take, format: "f32-planar" });
        }
        filled += take;
        skip += take;
      }
      return piece;
    },
  };
}
