// Makes other audio files from the synthetic ones, so that no more of them must be kept. Also runs on the check page.
import { openMp3 } from "../../src/audio/mp3-stem";
import { openOgg } from "../../src/audio/ogg-stem";

const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  let value = i << 24;
  for (let bit = 0; bit < 8; bit++) value = value & 0x80000000 ? (value << 1) ^ 0x04c11db7 : value << 1;
  return value;
});

const checksum = (page: Uint8Array) => {
  return page.reduce((sum, byte) => (sum << 8) ^ (crcTable[((sum >>> 24) ^ byte) & 255] ?? 0), 0) >>> 0;
};

type Page = { packets: readonly Uint8Array[]; position: number; serial: number; index: number; flags?: number };
/** One page of an Ogg file, with at most 255 pieces of 255 bytes. */
export function oggPage({ packets, position, serial, index, flags = 0 }: Page) {
  const sizes = packets.flatMap(({ length }) => {
    return [...new Array<number>(Math.floor(length / 255)).fill(255), length % 255];
  });
  const page = new Uint8Array(27 + sizes.length + packets.reduce((sum, { length }) => sum + length, 0));
  const view = new DataView(page.buffer);
  page.set(new TextEncoder().encode("OggS"));
  view.setUint8(5, flags);
  view.setBigInt64(6, BigInt(position), true);
  view.setUint32(14, serial, true);
  view.setUint32(18, index, true);
  view.setUint8(26, sizes.length);
  page.set(sizes, 27);
  let at = 27 + sizes.length;
  for (const packet of packets) {
    page.set(packet, at);
    at += packet.length;
  }
  view.setUint32(22, checksum(page), true);
  return page;
}

const vorbisStart = 58; // Bytes of the first page of every Ogg Vorbis file
/** The same Vorbis file with a second stream that holds no sound. We do not read such files in pieces. */
export function withSecondStream(file: Blob) {
  const skeleton = new Uint8Array(64);
  skeleton.set(new TextEncoder().encode("fishead\0"));
  const view = new DataView(skeleton.buffer);
  view.setUint16(8, 3, true); // Its version
  for (const at of [20, 36]) view.setBigInt64(at, 1000n, true); // Denominators
  const second = oggPage({ packets: [skeleton], position: 0, serial: 7, index: 0, flags: 2 });
  return new Blob([file.slice(0, vorbisStart), second, file.slice(vorbisStart)]);
}

const collect = async (packets: AsyncIterable<Uint8Array>) => {
  const all: Uint8Array<ArrayBuffer>[] = [];
  for await (const packet of packets) all.push(new Uint8Array(packet));
  return all;
};

/** The sound of an Opus file again and again. Also gives the distance between two repeats in seconds. */
export async function repeatOpus(file: Blob, seconds: number) {
  const { config, skip, packets } = await openOgg(file);
  const head = new Uint8Array(19);
  head.set(new TextEncoder().encode("OpusHead"));
  head.set([1, config.numberOfChannels], 8);
  new DataView(head.buffer).setUint16(10, skip, true);
  new DataView(head.buffer).setUint32(12, 48000, true);
  const tags = new Uint8Array(16);
  tags.set(new TextEncoder().encode("OpusTags"));
  const sound = await collect(packets());
  const frame = 960; // Samples in each packet of the encoder's usual 20 ms
  const every = (sound.length * frame) / 48000;
  const parts = [head, tags].map((packet, index) => {
    return oggPage({ packets: [packet], position: 0, serial: 1, index, flags: index ? 0 : 2 });
  });
  const count = Math.ceil(seconds / every) * sound.length;
  for (let from = 0; from < count; from += 50) {
    const some = Array.from({ length: Math.min(50, count - from) }, (_, i) => {
      return sound[(from + i) % sound.length] ?? new Uint8Array();
    });
    const position = (from + some.length) * frame;
    const flags = from + 50 >= count ? 4 : 0;
    parts.push(oggPage({ packets: some, position, serial: 1, index: parts.length, flags }));
  }
  return { file: new Blob(parts), every };
}

/** The same for an MP3 file without a tag. */
export async function repeatMp3(file: Blob, seconds: number) {
  const { config, packets } = await openMp3(file, 0);
  const sound = await collect(packets());
  const every = (sound.length * 1152) / config.sampleRate;
  return { file: new Blob(Array.from({ length: Math.ceil(seconds / every) }, () => sound).flat()), every };
}

/** The same Ogg file after a change to each page. The browser refuses pages whose checksum is wrong. */
export async function changePages(file: Blob, change: (page: DataView, index: number) => void) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  for (let at = 0, index = 0; at < bytes.length; index++) {
    const segments = bytes[at + 26] ?? 0;
    const sizes = bytes.subarray(at + 27, at + 27 + segments);
    const page = bytes.subarray(at, at + 27 + segments + sizes.reduce((sum, size) => sum + size, 0));
    const view = new DataView(page.buffer, page.byteOffset, page.length);
    change(view, index);
    view.setUint32(22, 0, true);
    view.setUint32(22, checksum(page), true);
    at += page.length;
  }
  return new Blob([bytes]);
}

/** The same MP3 file with the header of another encoder, which holds no sound, in front of its frames. */
export async function withVbri(file: Blob) {
  const sound = await collect((await openMp3(file, 0)).packets());
  const [first] = sound;
  if (!first) throw new Error("The file has no frames");
  const header = new Uint8Array(first.length);
  header.set(first.subarray(0, 4));
  header.set([(first[1] ?? 0) | 1], 1); // No checksum
  header.set(new TextEncoder().encode("VBRI"), 36);
  const view = new DataView(header.buffer);
  view.setUint16(40, 1); // Its version
  view.setUint32(46, file.size);
  view.setUint32(50, sound.length);
  for (const at of [54, 56]) view.setUint16(at, 1); // One entry in its table, and no scaling
  view.setUint16(58, 2);
  view.setUint16(60, sound.length);
  return new Blob([header, ...sound]);
}
