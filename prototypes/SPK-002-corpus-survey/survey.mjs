// Surveys a folder of songs and prints totals only: never titles, artists, lyrics, or paths.
// Usage: node survey.mjs [folder]   (default: local-content)
import { closeSync, openSync, readFileSync, readSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2] ?? fileURLToPath(new URL("../../local-content", import.meta.url));
const groups = new Map();
const groupOf = (path) => relative(root, path).split("/")[0];
function count(path, topic, value, by = 1) {
  const group = groupOf(path);
  if (!groups.has(group)) groups.set(group, new Map());
  const topics = groups.get(group);
  if (!topics.has(topic)) topics.set(topic, new Map());
  topics.get(topic).set(value, (topics.get(topic).get(value) ?? 0) + by);
}

function decodeText(path, topic, bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) { count(path, topic, "UTF-16 LE"); return new TextDecoder("utf-16le").decode(bytes); }
  const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    count(path, topic, bom ? "UTF-8 with BOM" : /[^\x00-\x7f]/.test(text) ? "UTF-8" : "ASCII");
    return text;
  } catch {
    count(path, topic, "not UTF-8 (legacy)");
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function surveyIni(path, text) {
  const header = text.match(/^\s*\[([^\]]*)\]/m)?.[1];
  count(path, "ini header", header ?? "missing");
  const tags = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([^=;#\[]+?)\s*=\s*(.*?)\s*$/);
    if (match) tags[match[1].toLowerCase()] = match[2];
  }
  for (const key of Object.keys(tags)) count(path, "ini tags", key);
  for (const key of ["delay", "hopo_frequency", "hopofreq", "eighthnote_hopo", "sustain_cutoff_threshold", "multiplier_note", "star_power_note"]) {
    if (tags[key] !== undefined && tags[key] !== "") count(path, "ini behavior tags", key === "delay" ? `delay ${+tags.delay ? "nonzero" : "zero"}` : `${key}=${tags[key]}`);
  }
}

function surveyChart(path, bytes) {
  const text = decodeText(path, "chart encoding", bytes);
  count(path, "chart line ending", text.includes("\r\n") ? "CRLF" : "LF");
  const sections = [...text.matchAll(/^\s*\[([^\]\r\n]+)\]\s*\r?\n\s*\{([\s\S]*?)^\s*\}/gm)];
  for (const [, name, body] of sections) {
    const known = /^(Song|SyncTrack|Events|(Expert|Hard|Medium|Easy)\w+)$/.test(name);
    count(path, "chart sections", known ? name : "other");
    if (name === "Song") {
      count(path, "chart resolution", body.match(/Resolution\s*=\s*(\d+)/)?.[1] ?? "missing");
      count(path, "chart offset", +(body.match(/Offset\s*=\s*(-?[\d.]+)/)?.[1] ?? 0) ? "nonzero" : "zero");
      if (/^\s*HoPo\s*=/im.test(body)) count(path, "chart song tags", "HoPo");
      continue;
    }
    let previous = -1;
    let ordered = true;
    const typesAt = new Map();
    for (const line of body.split(/\r?\n/)) {
      const match = line.match(/^\s*(\d+)\s*=\s*(\S+)\s*(.*?)\s*$/);
      if (!match) { if (line.trim()) count(path, "chart unparsed lines", name === "Events" || name === "SyncTrack" ? name : "track"); continue; }
      const [, tickText, code, rest] = match;
      const tick = +tickText;
      if (tick < previous) ordered = false;
      previous = tick;
      const scope = name === "SyncTrack" || name === "Events" ? name : "track";
      if (code === "N" || code === "S") count(path, `chart ${scope} events`, `${code} ${rest.split(" ")[0]}`);
      else if (code === "E" && scope === "track") count(path, "chart local text events", /^\[?"?(solo|soloend|ENHANCED_OPENS)/i.test(rest) ? rest.replace(/["[\]]/g, "").split(/\s/)[0] : "other");
      else if (code === "E") count(path, "chart global text events", rest.replace(/^"?\[?/, "").match(/^(section|prc_|lyric|phrase_start|phrase_end|end\b|coda|music_|crowd_|lighting)/)?.[0] ?? "other");
      else count(path, `chart ${scope} events`, code);
      if (code === "N") {
        const [type, length] = rest.split(" ").map(Number);
        if (type < 5 || type === 7) { if (!typesAt.has(tick)) typesAt.set(tick, []); typesAt.get(tick).push(length); }
      }
    }
    if (!ordered) count(path, "chart track order", "out of order");
    if (/Single|Double|Keyboard/.test(name)) {
      for (const lengths of typesAt.values()) if (lengths.length > 1) count(path, "chart chords", new Set(lengths).size > 1 ? "different lengths" : "equal lengths");
    }
  }
}

function surveyMidi(path, bytes) {
  const text = (from, to) => new TextDecoder("latin1").decode(bytes.subarray(from, to));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (text(0, 4) !== "MThd") { count(path, "midi errors", "no MThd header"); return; }
  count(path, "midi format type", view.getUint16(8));
  count(path, "midi resolution", view.getUint16(12));
  const declared = view.getUint16(10);
  let offset = 8 + view.getUint32(4);
  let found = 0;
  const names = [];
  while (offset + 8 <= bytes.length) {
    const type = text(offset, offset + 4);
    let at = offset + 8;
    const end = Math.min(at + view.getUint32(offset + 4), bytes.length);
    if (offset + 8 + view.getUint32(offset + 4) > bytes.length) count(path, "midi errors", "truncated chunk");
    offset = end;
    if (type !== "MTrk") { count(path, "midi errors", "unknown chunk"); continue; }
    found += 1;
    const variable = () => { let value = 0; let byte; do { byte = bytes[at++]; value = (value << 7) | (byte & 0x7f); } while (byte & 0x80); return value; };
    let running = 0;
    let interrupted = false;
    let tick = 0;
    let name = null;
    const held = new Map();
    const starts = new Map();
    const track = { notes: new Map(), events: [] };
    while (at < end) {
      tick += variable();
      let status = bytes[at];
      if (status & 0x80) at += 1;
      else { status = running; if (interrupted) count(path, "midi quirks", "running status used after a meta or SysEx event"); if (!running) { count(path, "midi errors", "data without status"); break; } }
      if (status === 0xff) {
        const kind = bytes[at++];
        const length = variable();
        if (kind === 0x03 && name === null) { name = text(at, at + length); if (tick > 0) count(path, "midi quirks", "track name after tick 0"); }
        else if (kind === 0x51) track.events.push("tempo");
        else if (kind === 0x58) track.events.push("time signature");
        else if (kind >= 1 && kind <= 15) track.events.push(text(at, at + length));
        at += length;
        interrupted = true;
      } else if (status === 0xf0 || status === 0xf7) {
        const length = variable();
        if (text(at, at + 3) === "PS\0") track.events.push(`SysEx difficulty ${bytes[at + 4]} modifier ${bytes[at + 5]}`);
        else track.events.push("SysEx other");
        at += length;
        interrupted = true;
      } else {
        running = status;
        interrupted = false;
        const command = status & 0xf0;
        const first = bytes[at++];
        const second = command === 0xc0 || command === 0xd0 ? 0 : bytes[at++];
        if (command === 0x90 && second > 0) {
          track.notes.set(first, (track.notes.get(first) ?? 0) + 1);
          if (held.has(first)) count(path, "midi quirks", "note started again before ending");
          held.set(first, tick);
          if (first >= 96 && first <= 100) starts.set(tick, (starts.get(tick) ?? 0) + 1);
        } else if (command === 0x80 || command === 0x90) {
          if (!held.delete(first)) count(path, "midi quirks", "note ended without starting");
        }
      }
    }
    if (held.size) count(path, "midi quirks", "note never ended", held.size);
    const known = /^(T1 GEMS|PART [A-Z_ 0-9]+|EVENTS|BEAT|VENUE|ANIM|TRIGGERS|HARM\d|BAND \w+|SKILLS|TEMPO.*)$/i.test(name ?? "");
    const label = name === null ? "(no name)" : known ? name : found === 1 ? "(first track, custom name)" : "(other)";
    names.push(label);
    count(path, "midi tracks", label);
    const isGuitar = /^(T1 GEMS|PART (GUITAR|BASS|RHYTHM|KEYS|GUITAR COOP))$/.test(label) || label === "(no name)" || label === "(other)";
    for (const [note, times] of track.notes) if (isGuitar) count(path, "midi files using note (5-fret tracks)", String(note).padStart(3, "0"), times ? 1 : 0);
    for (const event of new Set(track.events)) {
      if (event.startsWith("SysEx")) count(path, "midi SysEx", event);
      else if (event === "tempo" || event === "time signature") count(path, `midi ${event} events are in`, found === 1 ? "first track" : "another track");
      else if (/ENHANCED_OPENS/.test(event)) count(path, "midi text", "ENHANCED_OPENS");
      else if (label === "EVENTS") count(path, "midi EVENTS text", event.replace(/^\[/, "").match(/^(section|prc_|end\b|coda|music_|crowd_|lyric|phrase|lighting|solo|verse|chorus)/)?.[0] ?? "other");
    }
    const ticks = [...starts.keys()].sort((a, b) => a - b);
    for (let i = 1; i < ticks.length; i += 1) if (isGuitar && ticks[i] - ticks[i - 1] <= 10) count(path, "midi quirks", "expert notes 1 to 10 ticks apart");
  }
  if (found !== declared) count(path, "midi quirks", "track count differs from header");
}

function audioKind(bytes) {
  const ascii = new TextDecoder("latin1").decode(bytes);
  if (ascii.startsWith("OggS")) {
    const opus = ascii.indexOf("OpusHead");
    if (opus > 0) return `Ogg Opus, ${bytes[opus + 9]} ch`;
    const vorbis = ascii.indexOf("\x01vorbis");
    if (vorbis > 0) return `Ogg Vorbis, ${bytes[vorbis + 11]} ch, ${new DataView(bytes.buffer, bytes.byteOffset).getUint32(vorbis + 12, true)} Hz`;
    return "Ogg, other codec";
  }
  if (ascii.startsWith("ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return "MP3";
  if (ascii.startsWith("RIFF")) return "WAV";
  return "unknown";
}
const audioFile = /\.(ogg|opus|mp3|wav|m4a|flac)$/i;

function surveySng(path) {
  const handle = openSync(path, "r");
  const read = (position, length) => { const buffer = Buffer.alloc(length); readSync(handle, buffer, 0, length, position); return buffer; };
  const head = read(0, 34);
  if (head.toString("latin1", 0, 6) !== "SNGPKG") { count(path, "sng errors", "wrong identifier"); return; }
  count(path, "sng version", head.readUInt32LE(6));
  const mask = head.subarray(10, 26);
  const metadataLength = Number(head.readBigUInt64LE(26));
  const metadata = read(34, metadataLength);
  let at = 8;
  for (let i = Number(metadata.readBigUInt64LE(0)); i > 0; i -= 1) {
    const keyLength = metadata.readInt32LE(at);
    count(path, "sng metadata keys", metadata.toString("utf8", at + 4, at + 4 + keyLength));
    at += 4 + keyLength;
    at += 4 + metadata.readInt32LE(at);
  }
  const indexLength = Number(read(34 + metadataLength, 8).readBigUInt64LE(0));
  const index = read(42 + metadataLength, indexLength);
  at = 8;
  let chartBytes = 0;
  for (let i = Number(index.readBigUInt64LE(0)); i > 0; i -= 1) {
    const nameLength = index[at];
    const name = index.toString("utf8", at + 1, at + 1 + nameLength);
    const length = Number(index.readBigUInt64LE(at + 1 + nameLength));
    const position = Number(index.readBigUInt64LE(at + 9 + nameLength));
    at += 17 + nameLength;
    count(path, "sng files", name);
    const unmask = (bytes) => bytes.map((byte, k) => byte ^ mask[k % 16] ^ (k & 0xff));
    if (audioFile.test(name)) count(path, "sng audio", audioKind(unmask(read(position, Math.min(length, 4096)))));
    if (/^notes\./.test(name)) {
      chartBytes = length;
      const content = new Uint8Array(unmask(read(position, length)));
      if (name.endsWith(".mid")) surveyMidi(path, content); else surveyChart(path, content);
    }
  }
  const needed = 42 + metadataLength + indexLength + chartBytes;
  count(path, "sng bytes needed for metadata, index and chart, per 100000 of the file", String(Math.round((needed / statSync(path).size) * 1e5)));
  closeSync(handle);
}

function visit(folder, depth) {
  const entries = readdirSync(folder, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  const lower = files.map((name) => name.toLowerCase());
  const charts = lower.filter((name) => name.endsWith(".chart") || /^notes\.midi?$/.test(name));
  if (charts.length) {
    const probe = join(folder, "x");
    count(probe, "song folders", "total");
    count(probe, "song folder depth", depth);
    count(probe, "charts per folder", charts.sort().map((name) => (/^notes\./.test(name) ? name : "custom.chart")).join(" + "));
    if (!lower.includes("song.ini")) count(probe, "song folder problems", "no song.ini");
    if (!lower.some((name) => audioFile.test(name))) count(probe, "song folder problems", "no audio");
    if (entries.some((entry) => entry.isDirectory())) count(probe, "song folder problems", "has subfolders");
    count(probe, "audio stems", lower.filter((name) => audioFile.test(name)).map((name) => (/^(song|guitar|bass|rhythm|drums(_\d)?|keys|vocals(_\d)?|crowd|preview)\./.test(name) ? name.replace(/\..*/, "") : "custom name")).sort().join(" + ") || "none");
  }
  for (const name of files) {
    const path = join(folder, name);
    if (/^notes\.midi?$/i.test(name)) surveyMidi(path, new Uint8Array(readFileSync(path)));
    else if (/\.chart$/i.test(name)) surveyChart(path, new Uint8Array(readFileSync(path)));
    else if (/^song\.ini$/i.test(name)) surveyIni(path, decodeText(path, "ini encoding", new Uint8Array(readFileSync(path))));
    else if (/\.sng$/i.test(name)) surveySng(path);
    else if (audioFile.test(name)) {
      const handle = openSync(path, "r");
      const buffer = new Uint8Array(4096);
      readSync(handle, buffer, 0, 4096, 0);
      closeSync(handle);
      count(path, "audio files", `${name.split(".").pop().toLowerCase()}: ${audioKind(buffer)}`);
    }
  }
  for (const entry of entries) if (entry.isDirectory()) visit(join(folder, entry.name), depth + 1);
}
visit(root, 0);

for (const [group, topics] of [...groups].sort()) {
  console.log(`\n## ${group}`);
  for (const [topic, values] of [...topics].sort()) {
    const sorted = [...values].sort((a, b) => (topic.includes("note (") ? String(a[0]).localeCompare(b[0]) : b[1] - a[1]));
    console.log(`${topic}: ${sorted.map(([value, total]) => `${value} (${total})`).join(", ")}`);
  }
}
