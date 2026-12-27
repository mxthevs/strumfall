// Builds synthetic song files. All content is mechanical and made for this project (docs/testing/test-fixtures.md).

export const utf8 = (text: string) => new TextEncoder().encode(text);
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
export const noteOn = (tick: number, key: number): Event => ({ tick, rank: 1, bytes: [0x90, key, 100] });
export const noteOff = (tick: number, key: number): Event => ({ tick, rank: 0, bytes: [0x80, key, 0] });
export const note = (tick: number, key: number, length = 1): Event[] => {
  return [noteOn(tick, key), noteOff(tick + length, key)];
};
export const words = (tick: number, text: string) => [meta(tick, 1, utf8(text))];
export const tempo = (tick: number, bpm: number) => [meta(tick, 0x51, bigEndian(Math.round(6e7 / bpm), 3))];
export const signature = (tick: number, top: number, power: number) => [meta(tick, 0x58, [top, power, 24, 8])];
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
