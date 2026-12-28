// Reads Ogg Vorbis and Ogg Opus. Adapted from our own SPK-019.
import { createFileReader } from "./file-reader";
import { NotInPieces, type PackedStem } from "./packed-stem";
import { ascii } from "./stem-info";

const largestShift = 48000; // Samples, so a second or less

type Page = { packets: Uint8Array[]; position: number };

function join(parts: readonly Uint8Array[]) {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/** The packets that end on each page, and the number of samples up to there, or -1 if none ends. */
async function* oggPages(file: Blob): AsyncGenerator<Page> {
  const reader = createFileReader(file);
  let partial: Uint8Array[] = [];
  let stream: number | null = null;
  while (await reader.need(27)) {
    if (ascii(reader.bytes, 0, 4) !== "OggS") throw new NotInPieces("The Ogg pages are damaged");
    const head = new DataView(reader.bytes.buffer, reader.bytes.byteOffset, 27);
    const segments = head.getUint8(26);
    const position = Number(head.getBigInt64(6, true));
    const serial = head.getUint32(14, true);
    stream ??= serial;
    if (serial !== stream) throw new NotInPieces("The Ogg file holds several streams");
    if (!(await reader.need(27 + segments))) return;
    const sizes = reader.bytes.slice(27, 27 + segments);
    const total = sizes.reduce((sum, size) => sum + size, 0);
    if (!(await reader.need(27 + segments + total))) return; // Cut off. What came before can be played
    const packets: Uint8Array[] = [];
    let at = 27 + segments;
    for (const size of sizes) {
      partial.push(reader.bytes.slice(at, at + size));
      at += size;
      if (size === 255) continue; // The packet goes on
      packets.push(join(partial));
      partial = [];
    }
    reader.drop(at);
    yield { packets, position };
  }
}

/** The description that WebCodecs wants for Vorbis: the three headers, with the sizes of the first two before them. */
function describe(headers: readonly Uint8Array[]) {
  const sizes = headers.slice(0, 2).flatMap(({ length }) => {
    return [...new Array<number>(Math.floor(length / 255)).fill(255), length % 255];
  });
  return join([new Uint8Array([2, ...sizes]), ...headers]);
}

/** Samples in an Opus packet, from its first bytes (RFC 6716, section 3.1). */
function opusSamples([first = 0, second = 0]: Uint8Array) {
  const kind = first >> 3;
  const sizes = kind < 12 ? [480, 960, 1920, 2880] : kind < 16 ? [480, 960, 480, 960] : [120, 240, 480, 960];
  const frames = [1, 2, 2, second & 63][first & 3] ?? 1;
  return frames * (sizes[kind & 3] ?? 0);
}

export async function openOgg(file: Blob): Promise<PackedStem> {
  const headers: Uint8Array[] = [];
  let count = 0; // Of the headers. Unknown until the first packet
  let end = 0;
  const early: Uint8Array[] = []; // Packets with sound, up to the first position
  let begin: number | null = null; // That position
  // Goes through the whole file, so that its length is known and damage is found before the song begins
  for await (const { packets, position } of oggPages(file)) {
    for (const packet of packets) {
      count ||= ascii(packet, 0, 8) === "OpusHead" ? 2 : 3;
      if (headers.length < count) headers.push(packet);
      else if (begin === null) early.push(packet);
    }
    if (early.length && position >= 0) begin ??= position;
    end = Math.max(end, position);
  }
  const [first] = headers;
  if (!first || headers.length < count) throw new NotInPieces("The Ogg file has no headers");
  const view = new DataView(first.buffer, first.byteOffset);
  const isOpus = count === 2;
  if (!isOpus && ascii(first, 0, 7) !== "\x01vorbis") throw new NotInPieces("The Ogg file holds another codec");
  const numberOfChannels = view.getUint8(isOpus ? 9 : 11);
  // The browser knows how to mix them down to two, and we do not
  if (numberOfChannels > 2) throw new NotInPieces("The Ogg file has more than two channels");
  // A file that was cut from a longer one can count from there, and its last position is then not its length. A Vorbis
  // packet gives at most half of a long block, whose size is in the header
  const most = early.reduce((sum, packet) => {
    return sum + (isOpus ? opusSamples(packet) : 2 ** (view.getUint8(28) >> 4) / 2);
  }, 0);
  // Some encoders are a few milliseconds off, which only makes the end of the song a little later
  if ((begin ?? 0) > most + largestShift) throw new NotInPieces("The positions of the Ogg file do not begin at zero");
  // Only the browser gets to know the volume correction in the header, and only with a whole file
  if (isOpus && view.getInt16(16, true)) throw new NotInPieces("The Opus file has a volume correction");
  const skip = isOpus ? view.getUint16(10, true) : 0;
  return {
    config: isOpus
      ? { codec: "opus", sampleRate: 48000, numberOfChannels }
      : {
          codec: "vorbis",
          sampleRate: view.getUint32(12, true),
          numberOfChannels,
          description: describe(headers),
        },
    skip,
    samples: Math.max(0, end - skip),
    async *packets() {
      let left = count;
      for await (const { packets } of oggPages(file)) {
        for (const packet of packets) {
          if (left) left--;
          else yield packet;
        }
      }
    },
  };
}
