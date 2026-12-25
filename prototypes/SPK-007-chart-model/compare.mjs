// Compares the reader with YARG's parser. Prints totals only: never titles, paths, or note content.
// Usage: node compare.mjs <folder of yarg-dump.json files> [songs folder]   (default songs: local-content)
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readChart, readIni, readMidi } from "./read.mjs";

const [dumps, songs = fileURLToPath(new URL("../../local-content", import.meta.url))] = process.argv.slice(2);
const names = { lead: "FiveFretGuitar", bass: "FiveFretBass", rhythm: "FiveFretRhythm", coop: "FiveFretCoopGuitar" };
const totals = {};
const filesWith = {};
const add = (format, topic, file, by = 1) => {
  if (!by) return;
  (totals[format] ??= {})[topic] = (totals[format][topic] ?? 0) + by;
  ((filesWith[format] ??= {})[topic] ??= new Set()).add(file);
};
const inside = (list, tick) => list.some(({ start, end }) => tick >= start && tick < end);

function compare(folder, file) {
  const decode = (bytes) => { try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); } };
  const ini = existsSync(join(folder, "song.ini")) ? readIni(decode(readFileSync(join(folder, "song.ini")))) : {};
  const isChart = existsSync(join(folder, "notes.chart"));
  const format = isChart ? "chart" : "midi";
  const model = isChart ? readChart(decode(readFileSync(join(folder, "notes.chart"))), ini) : readMidi(new Uint8Array(readFileSync(join(folder, "notes.mid"))), ini);
  const yarg = JSON.parse(readFileSync(file, "utf8"));
  add(format, "songs", file);
  add(format, "tempo maps that differ", file, +(yarg.tempos.length !== model.tempos.length || yarg.tempos.some((tempo, i) => tempo.tick !== model.tempos[i].tick || Math.abs(tempo.beatsPerMinute - model.tempos[i].bpm) > 0.0001)));
  add(format, "time signatures that differ", file, +(yarg.timeSignatures.length !== model.timeSignatures.length || yarg.timeSignatures.some((sign, i) => sign.tick !== model.timeSignatures[i].tick || sign.numerator !== model.timeSignatures[i].top || sign.denominator !== model.timeSignatures[i].bottom)));
  add(format, "section lists that differ", file, +(yarg.sections.map(({ tick }) => tick).join() !== model.sections.map(({ tick }) => tick).join()));
  const theirs = (yarg.normalizedTracks ?? []).filter(({ instrument }) => Object.values(names).includes(instrument));
  for (const track of model.tracks) if (!theirs.some((other) => other.instrument === names[track.instrument] && other.difficulty === track.difficulty)) add(format, "tracks only we found", file);
  for (const other of theirs) {
    const track = model.tracks.find((mine) => names[mine.instrument] === other.instrument && mine.difficulty === other.difficulty);
    if (!track) { add(format, "tracks only YARG found", file); continue; }
    add(format, "tracks", file);
    const mine = new Map(track.notes.map((note) => [note.tick, note]));
    const raw = yarg.tracks.find((candidate) => candidate.difficulty === other.difficulty && { Guitar: "lead", Bass: "bass", Rhythm: "rhythm", GuitarCoop: "coop" }[candidate.instrument] === track.instrument);
    const lengths = new Map();
    for (const { tick, rawNote, length } of raw?.notes ?? []) lengths.set(`${tick} ${rawNote}`, length);
    for (const note of other.notes) {
      add(format, "notes", file);
      const own = mine.get(note.tick);
      mine.delete(note.tick);
      if (!own) { add(format, "notes only YARG has", file); continue; }
      const frets = note.frets.map((fret) => fret % 7).sort((a, b) => a - b).join();
      if (frets !== [...own.frets.keys()].join()) { add(format, "different frets", file); continue; }
      if (note.type.toLowerCase() !== own.type) add(format, `type: YARG ${note.type.toLowerCase()}, ours ${own.type}`, file);
      if ([...own.frets].some(([fret, length]) => lengths.get(`${note.tick} ${fret}`) !== length)) add(format, "different length", file);
      if (note.isStarPower !== inside(track.starPower, note.tick)) add(format, "different star power", file);
      if (note.isSolo !== inside(track.solos, note.tick)) add(format, "different solo", file);
      if (own.frets.size > 1 && new Set(own.frets.values()).size > 1) add(format, "chords with mixed lengths", file);
      add(format, `ours: ${own.type}`, file);
    }
    add(format, "notes only we have", file, mine.size);
  }
}
let failed = 0;
for (const entry of readdirSync(dumps, { recursive: true, withFileTypes: true })) {
  if (entry.name !== "yarg-dump.json") continue;
  const file = join(entry.parentPath, entry.name);
  try { compare(join(songs, file.slice(join(dumps).length).replace(/yarg-dump\.json$/, "")), file); } catch (error) { failed += 1; console.error(process.env.DEBUG ? error : error.name); }
}
for (const [format, topics] of Object.entries(totals)) {
  console.log(`\n${format}`);
  for (const [topic, total] of Object.entries(topics).sort()) console.log(`  ${topic}: ${total} (${filesWith[format][topic].size} songs)`);
}
console.log(`\nfailed: ${failed}`);
