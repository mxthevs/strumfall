// Decodes a whole song in pieces as quickly as possible, without playing it, to study memory.
import { openSng, openStream, opusPackets } from "/song.mjs";

// Decodes one track without building pieces, to see which step keeps memory: "drop" only closes the decoded data,
// "copy" copies it into one fixed buffer first, and "read" does not decode at all
async function decodeTrack(entry, step) {
  const packets = opusPackets(entry);
  const channels = (await packets.next()).value[9];
  const fixed = new Float32Array(5760);
  let count = 0;
  const decoder = new AudioDecoder({ error: (error) => { throw error; }, output: (data) => {
    if (step === "copy") for (let planeIndex = 0; planeIndex < channels; planeIndex += 1) data.copyTo(fixed.subarray(0, data.numberOfFrames), { planeIndex, format: "f32-planar" });
    data.close();
    count += 1;
  } });
  decoder.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: channels });
  let timestamp = 0;
  for await (const data of packets) {
    if (step === "read") { count += 1; continue; }
    decoder.decode(new EncodedAudioChunk({ type: "key", timestamp, data }));
    timestamp += 20000;
    while (decoder.decodeQueueSize > 60) await new Promise((done) => decoder.addEventListener("dequeue", done, { once: true }));
  }
  if (step !== "read") await decoder.flush();
  decoder.close();
  return count;
}
export async function decodeOnly(file, way) {
  const { files } = await openSng(file);
  const start = performance.now();
  let pieces = 0;
  const step = way.match(/drop|copy|read/)?.[0];
  await Promise.all([...files].filter(([name]) => name.endsWith(".opus")).map(async ([, entry]) => {
    if (step) { pieces += await decodeTrack(entry, step); return; }
    const stream = await openStream(entry);
    let spare;
    for (;;) {
      const piece = await stream.next(way.includes("reuse") ? spare : undefined);
      if (!piece) return;
      spare = piece;
      pieces += 1;
    }
  }));
  return { pieces, ms: Math.round(performance.now() - start) };
}
