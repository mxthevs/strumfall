// The rules of ADR-0013 without a browser. Decides what happened to each song since the last import.
// files: [{ path, size, modified, bytes() }], paths relative to the chosen folder. known: songs of the last import.
import { chooseChart, decode, ReadError, readChart, readIni, readMidi, readSng, readSong } from "../SPK-023-format-coverage/read.mjs";

const audio = /\.(ogg|opus|mp3|wav)$/i;
const rules = ["hopo_frequency", "eighthnote_hopo", "hopofreq", "sustain_cutoff_threshold", "multiplier_note", "star_power_note", "delay"];
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
const hash = async (bytes) => hex(await crypto.subtle.digest("SHA-256", bytes));
async function pool(items, size, work) {
  const queue = items[Symbol.iterator]();
  await Promise.all(Array.from({ length: size }, async () => { for (const item of queue) await work(item); }));
}
const print = (files, withoutIni) => [...files].filter(([name]) => !(withoutIni && name === "song.ini")).map(([name, { size, modified }]) => `${name}:${size}:${modified}`).sort().join("|");

// iniHidden: this access cannot see song.ini, as with remembered folders in Chromium on Windows
export async function importFolder({ files, known, iniHidden = false, newId = () => crypto.randomUUID() }) {
  const opened = [], problems = [];
  const read = async (file) => { opened.push(file.path); return new Uint8Array(await file.bytes()); };

  // One candidate per folder with a chart, and per .sng file
  const folders = new Map(), found = new Map();
  for (const file of files) {
    const cut = file.path.lastIndexOf("/"), folder = file.path.slice(0, Math.max(0, cut)), name = file.path.slice(cut + 1).toLowerCase();
    if (/^(\.|thumbs\.db$|desktop\.ini$)/.test(name)) continue; // Written by the operating system, such as .DS_Store
    if (/\.sng$/.test(name)) { found.set(file.path, new Map([[name, file]])); continue; }
    if (!folders.has(folder)) folders.set(folder, new Map());
    folders.get(folder).set(name, file);
  }
  for (const [folder, inside] of folders) {
    const names = [...inside.keys()];
    if (chooseChart(names)) found.set(folder, inside);
    else if (names.includes("song.ini") || names.some((name) => audio.test(name))) problems.push({ path: folder, message: "This folder has no chart." });
  }

  const before = new Map(known.map((song) => [song.path, song]));
  const songs = [], fresh = [], happened = {};
  const note = (song, what) => { (happened[what] ??= []).push(song.path); };
  await pool(found, 32, async ([path, inside]) => {
    const old = before.get(path), container = /\.sng$/i.test(path);
    if (old && print(inside, iniHidden) === print(Object.entries(old.files), iniHidden)) {
      const back = old.status === "unavailable";
      songs.push(back ? { ...old, status: old.usual } : old);
      if (back) note(old, "returned");
      return;
    }
    const song = { id: old?.id ?? newId(), path, files: Object.fromEntries([...inside].map(([name, { size, modified }]) => [name, { size, modified }])), chart: null, title: path.split("/").pop(), artist: "", rules: null, status: "ready", problem: null, audioHash: null };
    if (iniHidden && old?.files["song.ini"]) song.files["song.ini"] = old.files["song.ini"];
    try {
      const chartName = container ? path.split("/").pop().toLowerCase() : chooseChart([...inside.keys()]);
      const bytes = await read(inside.get(chartName));
      song.chart = await hash(bytes);
      const hidden = iniHidden && !container;
      if (hidden && !old?.rules) { song.status = "incomplete"; song.problem = "The browser cannot see this song's settings. Add the folder again to complete it."; }
      else {
        const ini = hidden ? old.rules : container ? readSng(bytes).ini : inside.has("song.ini") ? readIni(decode(await read(inside.get("song.ini")))) : {};
        if (hidden) Object.assign(song, { title: old.title, artist: old.artist });
        else { song.title = ini.name || song.title; song.artist = ini.artist || ""; }
        song.rules = Object.fromEntries(rules.filter((key) => key in ini).map((key) => [key, ini[key]]));
        if (container) readSong(new Map([["a.sng", bytes]])); else if (/\.chart$/.test(chartName)) readChart(decode(bytes), ini); else readMidi(bytes, ini);
        if (!container && ![...inside.keys()].some((name) => audio.test(name))) throw new ReadError("This song has no audio file.");
      }
    } catch (error) {
      if (!(error instanceof ReadError) && !(error instanceof DOMException)) throw error;
      // A file that cannot be opened now says nothing about the song, so what was known stays
      if (error instanceof DOMException) { problems.push({ path, message: "A file of this song could not be opened." }); songs.push(old ? { ...old, status: "unavailable", usual: old.usual ?? old.status, problem: "A file of this song could not be opened." } : { ...song, status: "damaged", problem: "A file of this song could not be opened.", files: {} }); return; }
      song.status = "damaged"; song.problem = error.message;
    }
    if (song.problem) problems.push({ path, message: song.problem });
    songs.push(song);
    if (old) note(song, "changed"); else fresh.push(song);
  });

  // A song that is gone and a new one with the same chart are one song that moved
  const missing = known.filter((song) => !found.has(song.path));
  for (const song of missing) {
    const same = fresh.filter((other) => other.chart && other.chart === song.chart);
    const target = same.find((other) => other.path.split("/").pop() === song.path.split("/").pop()) ?? same[0];
    if (!target) { songs.push(song.status === "unavailable" ? song : { ...song, status: "unavailable", usual: song.status }); if (song.status !== "unavailable") note(song, "unavailable"); continue; }
    fresh.splice(fresh.indexOf(target), 1);
    target.id = song.id;
    // Its settings are hidden, but they were read before, and the chart is the same
    if (target.status === "incomplete" && song.rules) { Object.assign(target, { rules: song.rules, title: song.title, artist: song.artist, status: song.usual ?? song.status, problem: null, files: { ...target.files, ...(song.files["song.ini"] ? { "song.ini": song.files["song.ini"] } : {}) } }); problems.splice(problems.findIndex((p) => p.path === target.path), 1); }
    note(target, "moved");
  }
  for (const song of fresh) note(song, song.status === "incomplete" ? "incomplete" : "added");

  // Only songs with identical charts have their audio compared
  for (const song of songs) { delete song.copyOf; delete song.sameChart; }
  const age = new Map(known.map((song, i) => [song.id, i]));
  for (const group of Map.groupBy(songs.filter((song) => song.status === "ready"), (song) => song.chart).values()) {
    if (group.length < 2) continue;
    group.sort((a, b) => (age.get(a.id) ?? Infinity) - (age.get(b.id) ?? Infinity) || a.path.localeCompare(b.path));
    const sound = (song) => Object.entries(song.files).filter(([name]) => audio.test(name)).map(([name, { size }]) => `${name}:${size}`).sort().join("|");
    for (const song of group) if (!song.audioHash && group.some((other) => other !== song && sound(other) === sound(song))) {
      const parts = [];
      for (const [name, file] of found.get(song.path)) if (audio.test(name)) parts.push(`${name}:${await hash(await read(file))}`);
      song.audioHash = parts.sort().join("|") || "inside";
    }
    group.forEach((song, i) => {
      const first = group.slice(0, i).find((other) => !other.copyOf && other.audioHash && other.audioHash === song.audioHash);
      if (first) { song.copyOf = first.id; note(song, "copy"); }
    });
    const left = group.filter((song) => !song.copyOf);
    if (left.length > 1) for (const song of left) { song.sameChart = left.length; note(song, "same chart"); }
  }
  for (const list of Object.values(happened)) list.sort();
  return { songs, report: { happened, problems: problems.sort((a, b) => a.path.localeCompare(b.path)), opened: opened.sort() } };
}
