// Reads Ogg Vorbis and Ogg Opus. Adapted from our own SPK-019.
import { ascii, joinBytes } from "./bytes";
import { readOggPages } from "./ogg-pages";
import { NotInPieces, type PackedStem } from "./packed-stem";

const LARGEST_SHIFT = 48000; // Samples, so a second or less
const OPUS_RATE = 48000;
const WARM_UP = 0.2; // Seconds that a decoder needs before it is right, more than the 80 ms of Opus (RFC 7845)

/** How each of the two codecs states what we need to know. */
type Codec = {
  headerCount: number;
  /** From the first header. */
  read: (first: DataView) => { sampleRate: number; numberOfChannels: number; skip: number };
  config: (headers: readonly Uint8Array[]) => { codec: string; description?: Uint8Array };
  /** The most samples that this packet can hold. */
  mostSamples: (packet: Uint8Array, first: DataView) => number;
  /** Packets that give no sound at the start of decoding. */
  silentPackets: number;
};

/** The description that WebCodecs wants for Vorbis: the three headers, with the sizes of the first two before them. */
function describeVorbis(headers: readonly Uint8Array[]) {
  const sizes = headers.slice(0, 2).flatMap(({ length }) => {
    return [...new Array<number>(Math.floor(length / 255)).fill(255), length % 255];
  });
  return joinBytes([new Uint8Array([2, ...sizes]), ...headers]);
}

const VORBIS: Codec = {
  headerCount: 3,
  read: (first) => ({ sampleRate: first.getUint32(12, true), numberOfChannels: first.getUint8(11), skip: 0 }),
  config: (headers) => ({ codec: "vorbis", description: describeVorbis(headers) }),
  mostSamples: (_, first) => 2 ** (first.getUint8(28) >> 4) / 2, // Half of a long block, whose size is in the header
  silentPackets: 1,
};

/** From the first bytes of the packet (RFC 6716, section 3.1). */
function opusSamples([first = 0, second = 0]: Uint8Array) {
  const kind = first >> 3;
  const sizes = kind < 12 ? [480, 960, 1920, 2880] : kind < 16 ? [480, 960, 480, 960] : [120, 240, 480, 960];
  const frames = [1, 2, 2, second & 63][first & 3] ?? 1;
  return frames * (sizes[kind & 3] ?? 0);
}

const OPUS: Codec = {
  headerCount: 2,
  read(first) {
    // Only the browser gets to know the volume correction in the header, and only with a whole file
    if (first.getInt16(16, true)) throw new NotInPieces("The Opus file has a volume correction");
    return { sampleRate: OPUS_RATE, numberOfChannels: first.getUint8(9), skip: first.getUint16(10, true) };
  },
  config: () => ({ codec: "opus" }),
  mostSamples: opusSamples,
  silentPackets: 0,
};

function findCodec(first: Uint8Array) {
  if (ascii(first, 0, 8) === "OpusHead") return OPUS;
  if (ascii(first, 0, 7) === "\x01vorbis") return VORBIS;
  throw new NotInPieces("The Ogg file holds another codec");
}

const viewOf = ({ buffer, byteOffset }: Uint8Array) => new DataView(buffer, byteOffset);

/** Goes through the whole file, so that its length is known and damage is found before the song begins. */
async function survey(file: Blob) {
  const headers: Uint8Array[] = [];
  const early: Uint8Array[] = []; // Packets with sound, up to the first position
  let codec: Codec | null = null;
  let begin: number | null = null; // That position
  let count = 0; // Packets, with the headers
  const pages: { count: number; position: number }[] = [];
  for await (const { packets, position } of readOggPages(file)) {
    for (const packet of packets) {
      codec ??= findCodec(packet);
      if (headers.length < codec.headerCount) headers.push(packet);
      else if (begin === null) early.push(packet);
    }
    count += packets.length;
    pages.push({ count, position });
    if (early.length && position >= 0) begin ??= position;
  }
  const [first] = headers;
  const end = pages.reduce((latest, { position }) => Math.max(latest, position), 0);
  if (!codec || !first || headers.length < codec.headerCount) throw new NotInPieces("The Ogg file has no headers");
  return { codec, headers, first: viewOf(first), early, begin: begin ?? 0, end, pages };
}

async function* packetsAfter(file: Blob, count: number) {
  let left = count;
  for await (const { packets } of readOggPages(file)) {
    for (const packet of packets) {
      if (left) left--;
      else yield packet;
    }
  }
}

/** The sound from this place on, in seconds. */
export async function openOgg(file: Blob, from = 0): Promise<PackedStem> {
  const { codec, headers, first, early, begin, end, pages } = await survey(file);
  const { sampleRate, numberOfChannels, skip } = codec.read(first);
  // The browser knows how to mix them down to two, and we do not
  if (numberOfChannels > 2) throw new NotInPieces("The Ogg file has more than two channels");
  // A file that was cut from a longer one can count from there, and its last position is then not its length. Some
  // encoders are a few milliseconds off, which only makes the end of the song a little later
  const most = early.reduce((sum, packet) => sum + codec.mostSamples(packet, first), 0);
  if (begin > most + LARGEST_SHIFT) throw new NotInPieces("The positions of the Ogg file do not begin at zero");
  const start = skip + Math.round(from * sampleRate);
  // Decoding can begin after any page, a little before the place
  const page = pages.findLast(({ position }) => position > 0 && position <= start - WARM_UP * sampleRate);
  const before = page ? page.count - codec.silentPackets : codec.headerCount;
  return {
    config: { ...codec.config(headers), sampleRate, numberOfChannels },
    skip: start - (page?.position ?? 0),
    samples: Math.max(0, end - start),
    packets: () => packetsAfter(file, before),
  };
}
