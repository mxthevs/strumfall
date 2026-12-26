// Writes two states of one synthetic library, "first" and "second", and what must be recognized between them.
// Usage: node make-library.mjs <new folder> [songs, default 200]. All content is mechanical.
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { chart, sng } from "../SPK-023-format-coverage/build.mjs";

const [target, count = "200"] = process.argv.slice(2);
if (!target || existsSync(target)) throw new Error("Name a folder that does not exist yet");
const when = new Date("2026-01-01T12:00:00Z"), later = new Date("2026-02-01T12:00:00Z");
const name = "Synthetic Library";
const first = join(target, "first", name), second = join(target, "second", name);
const put = (root, path, content, date = when) => { const file = join(root, path); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, content); utimesSync(file, date, date); };
const notes = (n) => chart({ ExpertSingle: Array.from({ length: 1000 }, (_, i) => `${i * 48} = N ${(i + n) % 5} 0`).join("\n") }, { events: `0 = E "section Synthetic ${n}"` });
const sound = (n) => Uint8Array.from({ length: 4000 }, (_, i) => (i * (n % 250 + 1)) & 255);
const folder = (n) => `Pack ${String(Math.floor(n / 100)).padStart(3, "0")}/Synthetic Song ${String(n).padStart(5, "0")}`;
const ini = (n, more = "") => `[song]\r\nname = Synthetic Song ${n}\r\nartist = Test Fixture\r\n${more}`;
const song = (root, path, n, date) => { put(root, `${path}/song.ini`, ini(n), date); put(root, `${path}/notes.chart`, notes(n), date); put(root, `${path}/song.ogg`, sound(n), date); put(root, `${path}/album.png`, sound(1), date); };
const packed = (n) => sng({ name: `Synthetic Pack ${n}`, artist: "Test Fixture", hopo_frequency: "80" }, { "notes.chart": new TextEncoder().encode(notes(n)), "song.ogg": sound(n) });

const songs = Number(count), small = songs <= 1000;
for (let n = 0; n < songs; n += 1) song(first, folder(n), n);
if (small) { put(first, "Packed/one.sng", packed(9001)); put(first, "Packed/two.sng", packed(9002)); put(first, "Packed/three.sng", packed(9003)); }
cpSync(first, second, { recursive: true, preserveTimestamps: true });

const move = (from, to) => { mkdirSync(dirname(join(second, to)), { recursive: true }); renameSync(join(second, from), join(second, to)); };
const at = folder, gone = (path) => rmSync(join(second, path), { recursive: true });
// Expected by hand. opened: every file that may be opened. hidden: the same through a remembered folder on Windows
const expected = { happened: {}, problems: {}, opened: [], hiddenHappened: null };
const all = (path) => [`${path}/notes.chart`, `${path}/song.ini`];
put(second, `${at(3)}/notes.chart`, notes(1000003), later);
put(second, `${at(4)}/song.ini`, ini(4, "hopo_frequency = 90\r\n"), later);
put(second, `${at(5)}/song.ogg`, sound(77), later);
expected.happened.changed = [at(3), at(4), at(5)];
expected.opened.push(...all(at(3)), ...all(at(4)), ...all(at(5)));
if (small) {
  song(second, "New/Synthetic Song é 新", 7001, later); song(second, "New/Deep/Deeper/Deepest/Synthetic Song 7002", 7002, later); put(second, "New/four.sng", packed(9004), later);
  gone(at(10)); gone(at(11)); gone("Packed/two.sng");
  cpSync(join(second, at(20)), join(second, "Copies/Exact copy"), { recursive: true, preserveTimestamps: true });
  cpSync(join(second, at(21)), join(second, "Copies/Other audio"), { recursive: true, preserveTimestamps: true }); put(second, "Copies/Other audio/song.ogg", sound(99), later);
  move(at(30), `Elsewhere/Synthetic Song 00030`); move(at(31), `${at(31)} renamed`); move("Packed/three.sng", "Elsewhere/three.sng");
  move(at(32), "Elsewhere/Synthetic Song 00032"); put(second, "Elsewhere/Synthetic Song 00032/song.ini", ini(32, "delay = 100\r\n"), later);
  move(at(40), "swap"); move(at(41), at(40)); move("swap", at(41)); // Same sizes and dates apart from the notes, so nobody can see it from outside
  put(second, `${at(40)}/song.ini`, ini(4141), later); put(second, `${at(41)}/song.ini`, ini(4040), later);
  put(second, "Damaged/Empty chart/notes.chart", "", later); put(second, "Damaged/Empty chart/song.ini", ini(1), later); put(second, "Damaged/Empty chart/song.ogg", sound(1), later);
  put(second, "Damaged/No audio/notes.chart", notes(7003), later); put(second, "Damaged/No audio/song.ini", ini(1), later);
  put(second, "Damaged/No chart/song.ini", ini(1), later); put(second, "Damaged/No chart/song.ogg", sound(1), later);
  put(second, "Damaged/cut off.sng", packed(9005).slice(0, 5000), later);
  put(second, `${at(50)}/notes.chart`, "[Song]\n{\n}\n", later);
  put(second, "Cover art/album.png", sound(1), later); // Not a song, and not a problem
  Object.assign(expected.happened, {
    added: ["Copies/Exact copy", "Copies/Other audio", "Damaged/Empty chart", "Damaged/No audio", "Damaged/cut off.sng", "New/Deep/Deeper/Deepest/Synthetic Song 7002", "New/Synthetic Song é 新", "New/four.sng"],
    unavailable: [at(10), at(11), "Packed/two.sng"], moved: ["Elsewhere/Synthetic Song 00030", "Elsewhere/Synthetic Song 00032", "Elsewhere/three.sng", `${at(31)} renamed`],
    changed: [at(3), at(4), at(5), at(40), at(41), at(50)], copy: ["Copies/Exact copy"], "same chart": [at(21), "Copies/Other audio"],
  });
  expected.problems = { "Damaged/Empty chart": /ticks a beat/.source, "Damaged/No audio": /no audio/.source, "Damaged/No chart": /no chart/.source, "Damaged/cut off.sng": /damaged/.source, [at(50)]: /ticks a beat/.source };
  for (const path of ["New/Synthetic Song é 新", "New/Deep/Deeper/Deepest/Synthetic Song 7002", "Copies/Exact copy", "Copies/Other audio", "Elsewhere/Synthetic Song 00030", "Elsewhere/Synthetic Song 00032", `${at(31)} renamed`, at(40), at(41), at(50), "Damaged/Empty chart", "Damaged/No audio"]) expected.opened.push(...all(path));
  expected.opened.push("New/four.sng", "Elsewhere/three.sng", "Damaged/cut off.sng", `${at(20)}/song.ogg`, "Copies/Exact copy/song.ogg", `${at(21)}/song.ogg`, "Copies/Other audio/song.ogg");
  // Without song.ini: moved songs keep their settings, new ones are incomplete, and changes of song.ini alone stay unnoticed
  expected.hidden = {
    happened: { ...expected.happened, added: ["Damaged/cut off.sng", "New/four.sng"], changed: [at(3), at(5), at(50)],
      incomplete: ["Copies/Exact copy", "Copies/Other audio", "Damaged/Empty chart", "Damaged/No audio", "New/Deep/Deeper/Deepest/Synthetic Song 7002", "New/Synthetic Song é 新"] },
  };
  delete expected.hidden.happened.copy; delete expected.hidden.happened["same chart"];
}
for (const list of [...Object.values(expected.happened), expected.opened, ...Object.values(expected.hidden?.happened ?? {})]) list.sort();
writeFileSync(join(target, "expected.json"), JSON.stringify(expected, null, 1));
console.log(`${songs} songs`);
