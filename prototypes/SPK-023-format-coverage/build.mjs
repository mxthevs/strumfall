// Builds synthetic charts. All content is mechanical and made for this project.
const text = (string) => [...new TextEncoder().encode(string)];
const variable = (value) => { const out = [value & 0x7f]; while ((value >>= 7)) out.unshift((value & 0x7f) | 0x80); return out; };
const be = (value, size) => Array.from({ length: size }, (_, i) => (value >>> (8 * (size - 1 - i))) & 0xff);
export const note = (tick, key, length = 0, velocity = 100) => [[tick, 1, 0x90, key, velocity], [tick + Math.max(1, length), 0, 0x80, key, 0]];
export const words = (tick, string, kind = 1) => [[tick, 0, 0xff, kind, ...variable(text(string).length), ...text(string)]];
export const tempo = (tick, bpm) => [[tick, 0, 0xff, 0x51, 3, ...be(Math.round(6e7 / bpm), 3)]];
export const signature = (tick, top, power) => [[tick, 0, 0xff, 0x58, 4, top, power, 24, 8]];
export const sysex = (tick, level, modifier, on) => [[tick, on ? 0 : 2, 0xf0, 8, 0x50, 0x53, 0, 0, level, modifier, on ? 1 : 0, 0xf7]];
export function track(name, ...events) {
  const list = [...words(0, name, 3), ...events.flat()].map((event, i) => [event, i]).sort(([a, i], [b, j]) => a[0] - b[0] || a[1] - b[1] || i - j).map(([event]) => event);
  let last = 0;
  const body = [...list.flatMap(([tick, , ...bytes]) => { const delta = tick - last; last = tick; return [...variable(delta), ...bytes]; }), 0, 0xff, 0x2f, 0];
  return [...text("MTrk"), ...be(body.length, 4), ...body];
}
export const raw = (body) => [...text("MTrk"), ...be(body.length, 4), ...body];
export const midi = (tracks, { division = 480, format = 1, sync = [...tempo(0, 120), ...signature(0, 4, 2)] } = {}) => {
  const all = format === 0 ? tracks : [track("Synthetic", sync), ...tracks];
  return Uint8Array.from([...text("MThd"), ...be(6, 4), ...be(format, 2), ...be(all.length, 2), ...be(division, 2), ...all.flat()]);
};
export const chart = (tracks, { song = "Resolution = 192", sync = "0 = TS 4\n0 = B 120000", events = "" } = {}) =>
  Object.entries({ Song: song, SyncTrack: sync, Events: events, ...tracks }).map(([name, body]) => `[${name}]\n{\n${body.split("\n").map((line) => `  ${line}`).join("\n")}\n}\n`).join("");
export function sng(ini, files, { version = 1, mask = Array.from({ length: 16 }, (_, i) => (i * 37 + 11) & 0xff) } = {}) {
  const le = (value, size) => Array.from({ length: size }, (_, i) => Math.floor(value / 256 ** i) % 256);
  const pairs = Object.entries(ini).flatMap(([key, value]) => [...le(text(key).length, 4), ...text(key), ...le(text(value).length, 4), ...text(value)]);
  const meta = [...le(Object.keys(ini).length, 8), ...pairs];
  const names = Object.entries(files);
  const indexSize = 8 + names.reduce((sum, [name]) => sum + 1 + text(name).length + 16, 0);
  let position = 26 + 8 + meta.length + 8 + indexSize + 8;
  const index = [...le(names.length, 8)], data = [];
  for (const [name, bytes] of names) { index.push(text(name).length, ...text(name), ...le(bytes.length, 8), ...le(position, 8)); position += bytes.length; for (let i = 0; i < bytes.length; i += 1) data.push(bytes[i] ^ mask[i % 16] ^ (i & 0xff)); }
  return Uint8Array.from([...text("SNGPKG"), ...le(version, 4), ...mask, ...le(meta.length, 8), ...meta, ...le(index.length, 8), ...index, ...le(data.length, 8), ...data]);
}
