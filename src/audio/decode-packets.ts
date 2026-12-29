import type { PackedStem } from "./packed-stem";

const QUEUE_LIMIT = 30; // Packets inside of the decoder
const APART = 20_000; // Microseconds between two packets. Only their order counts

function copyChannels(data: AudioData) {
  return Array.from({ length: data.numberOfChannels }, (_, planeIndex) => {
    const samples = new Float32Array(data.numberOfFrames);
    data.copyTo(samples, { planeIndex, format: "f32-planar" });
    return samples;
  });
}

/** The browser's decoder, whose answers and errors arrive in callbacks, as something to wait for. */
function createDecoder(config: AudioDecoderConfig) {
  const ready: Float32Array[][] = [];
  let failure: unknown = null;
  let wake = () => {};
  const decoder = new AudioDecoder({
    error(error) {
      failure = error;
      wake();
    },
    output(data) {
      try {
        // An error here would reach nobody. Firefox starts Vorbis with an empty block, and refuses to copy it
        if (data.numberOfFrames) ready.push(copyChannels(data));
      } catch (error) {
        failure = error;
      } finally {
        data.close();
        wake();
      }
    },
  });
  decoder.addEventListener("dequeue", () => wake());
  const check = () => {
    if (failure) throw failure;
  };
  decoder.configure(config);
  return {
    decode(chunk: EncodedAudioChunk) {
      check();
      decoder.decode(chunk);
    },
    async roomForMore() {
      while (decoder.decodeQueueSize > QUEUE_LIMIT && !failure) {
        await new Promise<void>((done) => {
          wake = done;
        });
      }
      check();
    },
    async flush() {
      await decoder.flush();
      check();
    },
    takeReady: () => ready.splice(0),
    close() {
      if (decoder.state !== "closed") decoder.close();
    },
  };
}

/** What the browser's decoder gives, with nothing cut off. */
export async function* decodePackets({ config, packets }: PackedStem): AsyncGenerator<Float32Array[]> {
  const decoder = createDecoder(config);
  try {
    let timestamp = 0;
    for await (const data of packets()) {
      decoder.decode(new EncodedAudioChunk({ type: "key", timestamp, data }));
      timestamp += APART;
      await decoder.roomForMore();
      yield* decoder.takeReady();
    }
    await decoder.flush();
    yield* decoder.takeReady();
  } finally {
    decoder.close();
  }
}
