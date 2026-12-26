// Experimental readers for .chart, MIDI, song.ini, and .sng. Written from the documentation; no code copied.
// readSong(files) -> { chart, report }. files: Map(path -> Uint8Array). Throws ReadError with a message for the player.
// chart: { resolution, tempos, timeSignatures, sections, offsetMs, tracks: [{ instrument, difficulty, notes, phrases }] }
// note: { tick, type, frets: Map(fret -> length) }, with 0 as open. phrase: { kind, start, end }, end excluded.
export class ReadError extends Error {}
const difficulties = ["easy", "medium", "hard", "expert"];
const flag = (value) => /^(1|true)$/i.test(value ?? "");
const whole = (value) => (/^[+-]?\d+$/.test(value ?? "") ? Number(value) : null);
const positive = (value) => (whole(value) > 0 ? whole(value) : null);

export function decode(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("windows-1252").decode(bytes); }
}
export function readIni(text) {
  const tags = {};
  for (const line of text.split(/\r\n|\r|\n/)) {
    const match = line.match(/^\s*([^=;#[]+?)\s*=\s*(.*?)\s*$/);
    if (match) tags[match[1].toLowerCase()] = match[2];
  }
  return tags;
}
// A numeric value may be followed by a comment
const cleaned = (ini) => Object.fromEntries(Object.entries(ini).map(([key, value]) => [key, value.replace(/\s+[;#].*$/, "")]));

function iniHopoDistance(ini, resolution, report) {
  if (positive(ini.hopo_frequency)) return positive(ini.hopo_frequency);
  if (ini.eighthnote_hopo !== undefined) return Math.floor(resolution / (flag(ini.eighthnote_hopo) ? 2 : 3));
  if (ini.hopofreq !== undefined) {
    const divisor = { 0: 24, 1: 16, 2: 12, 3: 8, 4: 6, 5: 4 }[whole(ini.hopofreq)];
    if (divisor) return Math.floor((4 * resolution) / divisor);
    report.add("song.ini: unknown hopofreq");
  }
  return null;
}
function resolve(raw, rules) {
  let previous = null;
  return [...raw.notes.keys()].sort((a, b) => a - b).map((tick) => {
    const frets = raw.notes.get(tick), [fret] = frets.keys(), single = frets.size === 1;
    const repeats = previous && (previous.frets.size === 1 || rules.chordBlocksHopo) && previous.frets.has(fret);
    const natural = Boolean(previous && single && !repeats && tick - previous.tick <= rules.hopoDistance);
    const marks = raw.marks(tick);
    const hopo = marks.hopo || (marks.strum ? false : natural !== marks.flip);
    const lengths = new Map([...frets].sort((a, b) => a[0] - b[0]).map(([key, length]) => [key, length < rules.sustainCutoff ? 0 : length]));
    previous = { tick, frets: lengths, type: marks.tap ? "tap" : hopo ? "hopo" : "strum" };
    return previous;
  });
}
const addNote = (notes, tick, fret, length) => { if (!notes.has(tick)) notes.set(tick, new Map()); if (!notes.get(tick).has(fret)) notes.get(tick).set(fret, length); };
const sorted = (phrases) => phrases.sort((a, b) => a.start - b.start || a.kind.localeCompare(b.kind));
function finish(model, report, ini) {
  model.tempos.sort((a, b) => a.tick - b.tick); model.timeSignatures.sort((a, b) => a.tick - b.tick);
  if (model.tempos[0]?.tick !== 0) model.tempos.unshift({ tick: 0, bpm: 120 });
  if (model.timeSignatures[0]?.tick !== 0) model.timeSignatures.unshift({ tick: 0, top: 4, bottom: 4 });
  if (whole(ini.delay) !== null) model.offsetMs = whole(ini.delay);
  if (ini.end_events !== undefined) report.add("song.ini: end_events");
  if (!model.tracks.length) throw new ReadError("This chart has no guitar or bass notes that the game can play.");
  return { chart: model, report: [...report].sort() };
}

const chartInstruments = { Single: "lead", DoubleGuitar: "coop", DoubleBass: "bass", DoubleRhythm: "rhythm" };
export function readChart(text, rawIni = {}) {
  const ini = cleaned(rawIni), report = new Set(), sections = new Map();
  for (const [, name, body] of text.matchAll(/^[^\S\r\n]*\[([^\r\n]+)\]\s*\{\s*?$([\s\S]*?)^\s*\}/gm)) sections.set(name, body);
  const song = readIni(sections.get("Song") ?? "");
  if (!positive(song.resolution)) throw new ReadError("The chart does not say how many ticks a beat has.");
  const resolution = positive(song.resolution);
  const events = (name) => [...(sections.get(name) ?? "").matchAll(/^\s*(\d+)\s*=\s*(\S+)\s*(.*?)\s*$/gm)].map(([, tick, code, rest]) => ({ tick: +tick, code, rest }));
  const model = { resolution, tempos: [], timeSignatures: [], sections: [], offsetMs: Math.round(Number(song.offset ?? 0) * 1000) || 0, tracks: [] };
  if (song.hopo !== undefined) report.add(".chart: HoPo value of an old tool");
  for (const { tick, code, rest } of events("SyncTrack")) {
    const [first, second = 2] = rest.split(/\s+/).map(Number);
    if (code === "B" && first > 0) model.tempos.push({ tick, bpm: first / 1000 });
    else if (code === "TS" && first > 0) model.timeSignatures.push({ tick, top: first, bottom: 2 ** second });
    else if (code !== "A") report.add(`.chart: unknown ${code} in SyncTrack`);
  }
  for (const { tick, code, rest } of events("Events")) {
    const words = rest.replace(/^"|"$/g, "").replace(/^\[|\]$/g, "");
    const section = words.match(/^(?:section|prc)[ _](.*)$/);
    if (code === "E" && section) model.sections.push({ tick, name: section[1] });
    else if (code === "E" && words === "end") report.add("end marker");
    else if (code === "E" && /^(lyric|phrase_start|phrase_end)/.test(words)) report.add("lyrics");
    else report.add(code === "H" ? ".chart: hand positions" : "other global events");
  }
  const rules = { hopoDistance: iniHopoDistance(ini, resolution, report) ?? Math.floor((resolution * 65) / 192), chordBlocksHopo: false, sustainCutoff: whole(ini.sustain_cutoff_threshold) ?? 0 };
  for (const [name] of sections) {
    if (["Song", "SyncTrack", "Events"].includes(name)) continue;
    const [, level, suffix] = name.match(/^(Easy|Medium|Hard|Expert)(.+)$/) ?? [];
    const instrument = chartInstruments[suffix];
    if (!instrument) { report.add(`instrument: ${suffix ?? name}`); continue; }
    const notes = new Map(), flips = new Set(), taps = new Set(), phrases = [];
    let solo = null;
    for (const { tick, code, rest } of events(name)) {
      const [type, length = 0] = rest.split(/\s+/).map(Number);
      const words = rest.replace(/^"|"$/g, "").replace(/^\[|\]$/g, "");
      if (code === "N" && type <= 4) addNote(notes, tick, type + 1, length);
      else if (code === "N" && type === 7) addNote(notes, tick, 0, length);
      else if (code === "N" && type === 5) flips.add(tick);
      else if (code === "N" && type === 6) taps.add(tick);
      else if (code === "S" && type === 2) phrases.push({ kind: "star power", start: tick, end: tick + Math.max(1, length) });
      else if (code === "S" && type <= 1) report.add("face-off phrases");
      else if (code === "S" && type <= 5) report.add(".chart: battle phrases");
      else if (code === "E" && words === "solo") solo ??= tick;
      else if (code === "E" && words === "soloend") { if (solo !== null) phrases.push({ kind: "solo", start: solo, end: tick + 1 }); solo = null; } // Notes at the end belong to it
      else report.add(code === "E" ? "other track events" : `.chart: unknown ${code} ${type}`);
    }
    if (notes.size) model.tracks.push({ instrument, difficulty: level.toLowerCase(), notes: resolve({ notes, marks: (tick) => ({ flip: flips.has(tick), tap: taps.has(tick) }) }, rules), phrases: sorted(phrases) });
  }
  return finish(model, report, ini);
}

function* midiTracks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const latin = (from, to) => decode(bytes.subarray(from, to));
  let chunk = 8 + view.getUint32(4);
  while (chunk + 8 <= bytes.length) {
    const end = chunk + 8 + view.getUint32(chunk + 4);
    if (end > bytes.length) throw new ReadError("The MIDI file is cut off.");
    let at = chunk + 8;
    const known = latin(chunk, chunk + 4) === "MTrk";
    chunk = end;
    if (!known) continue;
    const variable = () => { let value = 0; for (let i = 0; i < 4; i += 1) { const byte = bytes[at++]; value = value * 128 + (byte & 0x7f); if (!(byte & 0x80)) return value; } throw new ReadError("The MIDI file is damaged."); };
    const track = { name: "", texts: [], notes: [], sysex: [], tempos: [], timeSignatures: [] };
    const held = new Map();
    let tick = 0, running = 0;
    while (at < end) {
      tick += variable();
      let status = bytes[at];
      if (status & 0x80) at += 1; else status = running;
      if (!status) throw new ReadError("The MIDI file is damaged.");
      if (status === 0xff || status === 0xf0 || status === 0xf7) { // Some charts keep the running status after these, so it is not cleared
        const kind = status === 0xff ? bytes[at++] : null, length = variable();
        if (at + length > end) throw new ReadError("The MIDI file is damaged.");
        const data = bytes.subarray(at, at + length);
        if (kind === 0x03 && !track.name) track.name = latin(at, at + length).trim();
        else if (kind === 0x51 && length === 3) track.tempos.push({ tick, bpm: 6e7 / ((data[0] << 16) | (data[1] << 8) | data[2]) });
        else if (kind === 0x58) track.timeSignatures.push({ tick, top: data[0], bottom: 2 ** data[1] });
        else if (kind >= 1 && kind <= 15) track.texts.push({ tick, text: latin(at, at + length).trim().replace(/^\[|\]$/g, "") });
        else if (kind === null && data[0] === 0x50 && data[1] === 0x53 && data[2] === 0 && data[3] === 0) track.sysex.push({ tick, difficulty: data[4], modifier: data[5], on: data[6] === 1 });
        at += length;
        continue;
      }
      running = status;
      const command = status & 0xf0, key = bytes[at++], second = command === 0xc0 || command === 0xd0 ? 0 : bytes[at++];
      if (command === 0x90 && second > 0) { if (!held.has(key)) held.set(key, []); held.get(key).push([tick, second]); }
      else if (command === 0x80 || command === 0x90) { const start = held.get(key)?.shift(); if (start) track.notes.push({ key, start: start[0], end: tick, velocity: start[1] }); }
    }
    if ([...held.values()].some((list) => list.length)) track.unfinished = true;
    track.notes.sort((a, b) => a.start - b.start);
    yield track;
  }
}
const midiInstruments = { "T1 GEMS": "lead", "PART GUITAR": "lead", "PART GUITAR COOP": "coop", "PART BASS": "bass", "PART RHYTHM": "rhythm" };
const within = (list) => (tick) => list.some(({ start, end }) => tick >= start && tick < end);
export function readMidi(bytes, rawIni = {}) {
  const ini = cleaned(rawIni), report = new Set();
  if (bytes.length < 14 || decode(bytes.subarray(0, 4)) !== "MThd") throw new ReadError("This is not a MIDI file.");
  const division = (bytes[12] << 8) | bytes[13];
  if (division & 0x8000) throw new ReadError("This MIDI file counts time in video frames instead of beats, which no known chart does.");
  if (!division) throw new ReadError("The chart does not say how many ticks a beat has.");
  const resolution = division, midi = [...midiTracks(bytes)];
  if (!midi.length) throw new ReadError("The MIDI file has no tracks.");
  const model = { resolution, tempos: midi[0].tempos, timeSignatures: midi[0].timeSignatures, sections: [], offsetMs: 0, tracks: [] };
  let coda = false;
  for (const { texts } of midi.filter(({ name }) => name === "EVENTS")) for (const { tick, text } of texts) {
    const section = text.match(/^(?:section|prc)[ _](.*)$/);
    if (section) model.sections.push({ tick, name: section[1] });
    else if (text === "coda") coda = true;
    else report.add(text === "end" ? "end marker" : "other global events");
  }
  const rules = { hopoDistance: (iniHopoDistance(ini, resolution, report) ?? Math.floor(resolution / 3)) + 1, chordBlocksHopo: true, sustainCutoff: whole(ini.sustain_cutoff_threshold) ?? Math.floor(resolution / 3) };
  for (const track of midi) {
    const instrument = midiInstruments[track.name];
    if (!instrument) { if (track.name && track.name !== "EVENTS" && track.notes.length) report.add(`instrument: ${track.name}`); continue; }
    if (model.tracks.some((made) => made.instrument === instrument)) { report.add("second track for one instrument"); continue; }
    if (track.unfinished) report.add("MIDI: notes that never end");
    const phrases = (key, keep = () => true) => track.notes.filter((note) => note.key === key && keep(note)).map(({ start, end }) => ({ start, end: Math.max(end, start + 1) }));
    const enhanced = track.texts.some(({ text }) => text === "ENHANCED_OPENS");
    if (track.texts.some(({ text }) => text !== "ENHANCED_OPENS")) report.add("other track events");
    if (track.notes.some(({ key }) => key === 105 || key === 106 || (key < 95 && key > 66 && [9, 10].includes(key % 12)))) report.add("face-off phrases");
    if (phrases(110).length) report.add("MIDI: big note markers");
    const known = new Set([103, 104, 105, 106, 110, 116, 120, 121, 122, 123, 124, 126, 127]);
    if (track.notes.some(({ key }) => (key >= 107 && !known.has(key)) || key < 59 || (!enhanced && [59, 71, 83, 95].includes(key)))) report.add("animation notes");
    // Star power, in the order of ADR-0007
    const asked = [103, 116].find((key) => key === whole(ini.multiplier_note ?? ini.star_power_note));
    const starKey = (level) => asked ?? (phrases(116).length ? 116 : level < 3 && phrases(67 + 12 * level).length ? 67 + 12 * level : 103);
    // The big ending needs all five markers and the coda event
    const freestyle = coda ? phrases(120).filter(({ start }) => [121, 122, 123, 124].every((key) => phrases(key).some((other) => other.start === start))) : [];
    if (!freestyle.length && phrases(120).length) report.add("MIDI: big ending without its event or some markers");
    difficulties.forEach((difficulty, level) => {
      const green = 60 + level * 12;
      const sysex = (modifier, last) => {
        const found = [];
        let start = null;
        for (const event of track.sysex) {
          if (event.modifier !== modifier || (event.difficulty !== level && event.difficulty !== 0xff)) continue;
          if (event.on) start ??= event.tick;
          else if (start !== null) { found.push({ start, end: Math.max(event.tick, start) + last }); start = null; }
        }
        return found;
      };
      const opened = within(sysex(1, 0)), notes = new Map();
      for (const { key, start, end } of track.notes) {
        if (key >= green && key <= green + 4) addNote(notes, start, opened(start) ? 0 : key - green + 1, end - start);
        else if (enhanced && key === green - 1) addNote(notes, start, 0, end - start);
      }
      if (!notes.size) return;
      const ticks = [...notes.keys()].sort((a, b) => a - b);
      if (ticks.some((tick, i) => i && tick - ticks[i - 1] <= 10)) report.add("notes that nearly meet");
      const tap = within([...sysex(4, 1), ...phrases(104)]), hopo = within(phrases(green + 5)), strum = within(phrases(green + 6));
      const star = starKey(level), lanes = (note) => level === 3 || (level === 2 && note.velocity >= 41 && note.velocity <= 50);
      const all = [["star power", phrases(star)], ["solo", star === 116 ? phrases(103) : []], ["trill lane", phrases(127, lanes)], ["tremolo lane", phrases(126, lanes)], ["big ending", freestyle]];
      model.tracks.push({ instrument, difficulty, notes: resolve({ notes, marks: (tick) => ({ flip: false, tap: tap(tick), hopo: hopo(tick), strum: strum(tick) }) }, rules), phrases: sorted(all.flatMap(([kind, list]) => list.map((phrase) => ({ kind, ...phrase })))) });
    });
  }
  return finish(model, report, ini);
}

export function readSng(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const damaged = () => new ReadError("The .sng file is damaged.");
  if (bytes.length < 26 || decode(bytes.subarray(0, 6)) !== "SNGPKG") throw new ReadError("This is not an .sng file.");
  if (view.getUint32(6, true) !== 1) throw new ReadError("This .sng file has a newer version than the game knows.");
  const mask = bytes.subarray(10, 26);
  let at = 26;
  const number = (size) => { if (at + size > bytes.length) throw damaged(); const value = size === 8 ? Number(view.getBigUint64(at, true)) : size === 4 ? view.getInt32(at, true) : bytes[at]; at += size; if (value < 0 || value > bytes.length) throw damaged(); return value; };
  const words = (length) => { if (at + length > bytes.length) throw damaged(); at += length; return decode(bytes.subarray(at - length, at)); };
  number(8);
  const ini = {};
  for (let count = number(8); count > 0; count -= 1) { const key = words(number(4)); ini[key.toLowerCase()] = words(number(4)); }
  number(8);
  const files = new Map();
  for (let count = number(8); count > 0; count -= 1) {
    const name = words(number(1)), length = number(8), start = number(8);
    if (start + length > bytes.length) throw damaged();
    files.set(name, () => bytes.slice(start, start + length).map((byte, i) => byte ^ mask[i % 16] ^ (i & 0xff)));
  }
  return { ini, files };
}

// notes.* first, then names marked as having forced notes, then any other .chart
export function chooseChart(names) {
  const find = (test) => names.find((name) => test.test(name));
  return find(/^notes\.mid$/i) ?? find(/^notes\.midi$/i) ?? find(/^notes\.chart$/i) ?? find(/[[(][yf][\])]\.chart$/i) ?? find(/\.chart$/i) ?? null;
}
export function readSong(files) {
  const container = [...files.keys()].find((name) => /\.sng$/i.test(name));
  if (container) { const { ini, files: inside } = readSng(files.get(container)); return readParts(ini, [...inside.keys()], (name) => inside.get(name)()); }
  const iniName = [...files.keys()].find((name) => /^song\.ini$/i.test(name));
  return readParts(iniName ? readIni(decode(files.get(iniName))) : {}, [...files.keys()], (name) => files.get(name));
}
function readParts(ini, names, get) {
  const name = chooseChart(names);
  if (!name) throw new ReadError("This folder has no chart.");
  return /\.chart$/i.test(name) ? readChart(decode(get(name)), ini) : readMidi(get(name), ini);
}
