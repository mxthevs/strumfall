import { ascii, joinBytes } from "./bytes";
import { createFileReader } from "./file-reader";
import { NotInPieces } from "./packed-stem";

const HEAD = 27; // Bytes of a page before its list of sizes

/** The packets that end on this page, and the number of samples up to there, or -1 if none ends. */
export type OggPage = { packets: Uint8Array[]; position: number };

/** Joins the parts of packets, which can go on for several pages. */
function createPacketJoiner() {
  let parts: Uint8Array[] = [];
  return (body: Uint8Array, sizes: Uint8Array) => {
    const packets: Uint8Array[] = [];
    let at = 0;
    for (const size of sizes) {
      parts.push(body.slice(at, at + size));
      at += size;
      if (size === 255) continue; // The packet goes on
      packets.push(joinBytes(parts));
      parts = [];
    }
    return packets;
  };
}

export async function* readOggPages(file: Blob): AsyncGenerator<OggPage> {
  const reader = createFileReader(file);
  const joinPackets = createPacketJoiner();
  let stream: number | null = null;
  while (await reader.need(HEAD)) {
    if (ascii(reader.bytes, 0, 4) !== "OggS") throw new NotInPieces("The Ogg pages are damaged");
    const head = new DataView(reader.bytes.buffer, reader.bytes.byteOffset, HEAD);
    const bodyAt = HEAD + head.getUint8(26);
    const position = Number(head.getBigInt64(6, true));
    const serial = head.getUint32(14, true);
    stream ??= serial;
    if (serial !== stream) throw new NotInPieces("The Ogg file holds several streams");
    if (!(await reader.need(bodyAt))) return;
    const sizes = reader.bytes.slice(HEAD, bodyAt);
    const end = bodyAt + sizes.reduce((sum, size) => sum + size, 0);
    if (!(await reader.need(end))) return; // Cut off. What came before can be played
    const packets = joinPackets(reader.bytes.subarray(bodyAt, end), sizes);
    reader.drop(end);
    yield { packets, position };
  }
}
