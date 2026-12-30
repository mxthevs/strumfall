// Builds synthetic song files. All content is mechanical and made for this project (docs/testing/test-fixtures.md).

/** By name. */
export type Files = Record<string, string | Uint8Array>;
export const utf8 = (text: string) => new TextEncoder().encode(text);
export const bytesOf = (content: string | Uint8Array) => (typeof content === "string" ? utf8(content) : content);
const bigEndian = (value: number, size: number) => {
  return Array.from({ length: size }, (_, i) => Math.floor(value / 256 ** (size - 1 - i)) % 256);
};
function variable(value: number): number[] {
  const bytes = [value & 0x7f];
  for (let rest = value >> 7; rest > 0; rest >>= 7) bytes.unshift((rest & 0x7f) | 0x80);
  return bytes;
}

/** Events at one tick are written in the order of their rank. */
type Event = { tick: number; rank: number; bytes: number[] };
const meta = (tick: number, kind: number, data: Iterable<number>): Event => {
  const bytes = [...data];
  return { tick, rank: 0, bytes: [0xff, kind, ...variable(bytes.length), ...bytes] };
};
export const noteOn = (tick: number, key: number, velocity = 100): Event => {
  return { tick, rank: 1, bytes: [0x90, key, velocity] };
};
export const noteOff = (tick: number, key: number): Event => ({ tick, rank: 0, bytes: [0x80, key, 0] });
export const note = (tick: number, key: number, length = 1, velocity = 100): Event[] => {
  return [noteOn(tick, key, velocity), noteOff(tick + length, key)];
};
export const words = (tick: number, text: string) => [meta(tick, 1, utf8(text))];
export const tempo = (tick: number, bpm: number) => [meta(tick, 0x51, bigEndian(Math.round(6e7 / bpm), 3))];
export const signature = (tick: number, top: number, power: number) => [meta(tick, 0x58, [top, power, 24, 8])];
/** A system exclusive event. */
export const exclusive = (tick: number, ...data: number[]): Event[] => {
  return [{ tick, rank: 0, bytes: [0xf0, data.length + 1, ...data, 0xf7] }];
};
export const marker = (tick: number, difficulty: number, kind: number, on: boolean): Event[] => {
  return [{ tick, rank: on ? 0 : 2, bytes: [0xf0, 8, 0x50, 0x53, 0, 0, difficulty, kind, on ? 1 : 0, 0xf7] }];
};

export const rawTrack = (body: number[]) => [...utf8("MTrk"), ...bigEndian(body.length, 4), ...body];
export function track(name: string, ...events: Event[][]): number[] {
  const body = [0, ...meta(0, 3, utf8(name)).bytes];
  let last = 0;
  for (const { tick, bytes } of events.flat().sort((a, b) => a.tick - b.tick || a.rank - b.rank)) {
    body.push(...variable(tick - last), ...bytes);
    last = tick;
  }
  return rawTrack([...body, 0, 0xff, 0x2f, 0]);
}

const plainSync = [...tempo(0, 120), ...signature(0, 4, 2)];
export function midi(tracks: number[][], { resolution = 480, format = 1, sync = plainSync, count = 0 } = {}) {
  const all = format === 0 ? tracks : [track("Synthetic", sync), ...tracks];
  const header = [...bigEndian(6, 4), ...bigEndian(format, 2), ...bigEndian(count || all.length, 2)];
  return Uint8Array.from([...utf8("MThd"), ...header, ...bigEndian(resolution, 2), ...all.flat()]);
}

export function chart(
  tracks: Record<string, string>,
  { song = "Resolution = 192", sync = "0 = TS 4\n0 = B 120000", events = "" } = {},
) {
  return Object.entries({ Song: song, SyncTrack: sync, Events: events, ...tracks })
    .map(([name, body]) => `[${name}]\n{\n${body.replace(/^/gm, "  ")}\n}\n`)
    .join("");
}

const littleEndian = (value: number, size: number) => bigEndian(value, size).reverse();
const section = (bytes: number[]) => [...littleEndian(bytes.length, 8), ...bytes];
const MASK = Array.from({ length: 16 }, (_, i) => (i * 37 + 11) % 256);

/** An .sng container. The files follow its lists in the order given. */
export function sng(
  values: Record<string, string>,
  files: [name: string, content: string | Uint8Array][],
  version = 1,
) {
  const pairs = Object.entries(values)
    .flat()
    .flatMap((text) => [...littleEndian(utf8(text).length, 4), ...utf8(text)]);
  const metadata = section([...littleEndian(Object.keys(values).length, 8), ...pairs]);
  const contents = files.map(([name, content]) => ({ name: [...utf8(name)], bytes: [...bytesOf(content)] }));
  const lengthOfIndex = 8 + contents.reduce((sum, { name }) => sum + 1 + name.length + 16, 0);
  let position = 26 + metadata.length + 8 + lengthOfIndex + 8;
  const index = littleEndian(files.length, 8);
  for (const { name, bytes } of contents) {
    index.push(name.length, ...name, ...littleEndian(bytes.length, 8), ...littleEndian(position, 8));
    position += bytes.length;
  }
  const masked = contents.flatMap(({ bytes }) => bytes.map((byte, i) => byte ^ (MASK[i % 16] ?? 0) ^ (i & 0xff)));
  const header = [...utf8("SNGPKG"), ...littleEndian(version, 4), ...MASK];
  return Uint8Array.from([...header, ...metadata, ...section(index), ...section(masked)]);
}

/** Copies with one to three changed bytes, the same on every run. */
export function* changedAtRandom(bytes: Uint8Array, copies: number) {
  let state = 1;
  const random = (below: number) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
  for (let copy = 0; copy < copies && bytes.length; copy += 1) {
    const changed = bytes.slice();
    for (let left = 1 + random(3); left > 0; left -= 1) changed[random(changed.length)] = random(256);
    yield changed;
  }
}
