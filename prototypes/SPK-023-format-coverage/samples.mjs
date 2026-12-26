// Totals over the owner's samples. Prints no titles, paths, or content. Usage: node samples.mjs <folder of songs>
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { decode, readIni, readMidi, readSong } from "./read.mjs";

const root = process.argv[2], groups = {};
const folders = [], packs = [];
(function walk(at) { const names = readdirSync(at); if (names.some((n) => /^(notes\.(mid|chart)|.*\.chart)$/i.test(n))) folders.push(at); for (const n of names) { const p = join(at, n); if (statSync(p).isDirectory()) walk(p); else if (/\.sng$/i.test(n)) packs.push(p); } })(root);
const count = (group, topic, by = 1) => { (groups[group] ??= {})[topic] = (groups[group][topic] ?? 0) + by; };
let index = {};
const label = (path) => { const top = relative(root, path).split("/")[0]; return (index[top] ??= `group ${Object.keys(index).length + 1}`); };
for (const path of [...folders, ...packs]) {
  const group = label(path);
  const files = new Map((/\.sng$/i.test(path) ? [path] : readdirSync(path).filter((n) => /\.(ini|mid|chart)$/i.test(n)).map((n) => join(path, n))).map((p) => [p.split("/").pop(), new Uint8Array(readFileSync(p))]));
  count(group, "songs");
  let song;
  try { song = readSong(files); } catch (error) { count(group, `not read: ${error.message}`); continue; }
  for (const line of song.report) count(group, `reported: ${line.replace(/^instrument: .*/, "another instrument")}`);
  const ini = files.has("song.ini") ? readIni(decode(files.get("song.ini"))) : {};
  if (["hopo_frequency", "eighthnote_hopo", "hopofreq"].some((key) => key in ini)) count(group, "songs whose song.ini sets the distance");
  // Frets on Fire: single or chord, no fret shared with the previous note, which is not a chord and ended at most 161 of 480 ticks before
  for (const track of song.chart.tracks) {
    if (track.instrument !== "lead") continue;
    if (!files.has("notes.mid")) continue;
    // That game keeps short sustains, so the lengths come from a second reading without the cutoff
    const uncut = readMidi(files.get("notes.mid"), { ...ini, sustain_cutoff_threshold: "0" }).chart.tracks.find((t) => t.instrument === "lead" && t.difficulty === track.difficulty).notes;
    const raw = track.notes, limit = (161 * song.chart.resolution) / 480;
    raw.forEach((note, i) => {
      const last = raw[i - 1];
      const old = Boolean(last && last.frets.size === 1 && ![...note.frets.keys()].some((fret) => last.frets.has(fret)) && note.tick - (last.tick + Math.max(...uncut[i - 1].frets.values())) <= limit);
      count(group, "lead notes"); if (old) count(group, "hammer-ons, old rule"); if (note.type !== "strum") count(group, "hammer-ons, modern rule");
      if (old && note.type === "strum") { count(group, "changed to strum"); count(group, note.frets.size > 1 ? "  because chords are strummed" : "  because of the distance"); } if (!old && note.type !== "strum") count(group, "changed to hammer-on");
    });
  }
}
for (const [group, topics] of Object.entries(groups)) console.log(group, JSON.stringify(topics, null, 1));
