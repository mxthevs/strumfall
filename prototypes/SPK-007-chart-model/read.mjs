// Reads five-fret tracks from .chart and MIDI into one model. Written from the rules in RES-003.
//
// Model: { resolution, tempos: [{ tick, bpm }], timeSignatures: [{ tick, top, bottom }], sections: [{ tick }], tracks }
// Track: { instrument, difficulty, notes, starPower, solos }. Phrases are { start, end }, end excluded.
// Note:  { tick, type: "strum" | "hopo" | "tap", frets: Map(fret -> length in ticks) }. Fret 0 is open, 1 is green.
const difficulties = ["easy", "medium", "hard", "expert"];
const flag = (value) => /^(1|true)$/i.test(value ?? "");
const positive = (value) => (Number(value) > 0 ? Number(value) : null);

export function readIni(text) {
  const tags = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([^=;#[]+?)\s*=\s*(.*?)\s*$/);
    if (match) tags[match[1].toLowerCase()] = match[2];
  }
  return tags;
}

// The HOPO distance that song.ini asks for, or null. hopofreq is a setting of the Frets on Fire family.
function iniHopoDistance(ini, resolution) {
  if (positive(ini.hopo_frequency)) return Number(ini.hopo_frequency);
  if (ini.eighthnote_hopo !== undefined) return Math.floor(resolution / (flag(ini.eighthnote_hopo) ? 2 : 3));
  const divisor = { 0: 24, 1: 16, 2: 12, 3: 8, 4: 6, 5: 4 }[ini.hopofreq];
  return divisor ? Math.floor((4 * resolution) / divisor) : null;
}

// raw: { notes: Map(tick -> Map(fret -> length)), marks: (tick) => { flip, strum, hopo, tap } }
function resolve(raw, rules) {
  const ticks = [...raw.notes.keys()].sort((a, b) => a - b);
  let previous = null;
  return ticks.map((tick) => {
    const frets = raw.notes.get(tick);
    const [fret] = frets.keys();
    const single = frets.size === 1;
    const repeats = previous && (previous.frets.size === 1 || rules.chordBlocksHopo) && previous.frets.has(fret);
    const natural = Boolean(previous && single && !repeats && tick - previous.tick <= rules.hopoDistance);
    const marks = raw.marks(tick);
    const hopo = marks.hopo || (marks.strum ? false : natural !== marks.flip);
    const lengths = new Map([...frets].sort((a, b) => a[0] - b[0]).map(([key, length]) => [key, length < rules.sustainCutoff ? 0 : length]));
    previous = { tick, frets: lengths, type: marks.tap ? "tap" : hopo ? "hopo" : "strum" };
    return previous;
  });
}
const addNote = (notes, tick, fret, length) => {
  if (!notes.has(tick)) notes.set(tick, new Map());
  if (!notes.get(tick).has(fret)) notes.get(tick).set(fret, length);
};

export function readChart(text, ini = {}) {
  const sections = new Map([...text.matchAll(/\[([^\]\r\n]+)\]\s*\{([^}]*)\}/g)].map(([, name, body]) => [name, [...body.matchAll(/^\s*(\d+)\s*=\s*(\S+)\s*(.*?)\s*$/gm)].map(([, tick, code, rest]) => ({ tick: +tick, code, rest }))]));
  const resolution = +(text.match(/^\s*Resolution\s*=\s*(\d+)/m)?.[1] ?? 192);
  const sync = sections.get("SyncTrack") ?? [];
  const model = {
    resolution,
    tempos: sync.filter(({ code }) => code === "B").map(({ tick, rest }) => ({ tick, bpm: +rest / 1000 })),
    timeSignatures: sync.filter(({ code }) => code === "TS").map(({ tick, rest }) => { const [top, power = 2] = rest.split(/\s+/).map(Number); return { tick, top, bottom: 2 ** power }; }),
    sections: (sections.get("Events") ?? []).filter(({ rest }) => /^"?\[?(section|prc)[ _]/.test(rest)).map(({ tick }) => ({ tick })),
    tracks: [],
  };
  const rules = { hopoDistance: iniHopoDistance(ini, resolution) ?? Math.floor((resolution * 65) / 192), chordBlocksHopo: false, sustainCutoff: Number(ini.sustain_cutoff_threshold ?? 0) };
  const instruments = { Single: "lead", DoubleGuitar: "coop", DoubleBass: "bass", DoubleRhythm: "rhythm" };
  for (const [suffix, instrument] of Object.entries(instruments)) {
    for (const difficulty of difficulties) {
      const events = sections.get(difficulty[0].toUpperCase() + difficulty.slice(1) + suffix);
      if (!events) continue;
      const notes = new Map();
      const flips = new Set();
      const taps = new Set();
      const starPower = [];
      const solos = [];
      let solo = null;
      for (const { tick, code, rest } of events) {
        const [type, length] = rest.split(/\s+/).map(Number);
        if (code === "N" && type <= 4) addNote(notes, tick, type + 1, length);
        else if (code === "N" && type === 7) addNote(notes, tick, 0, length);
        else if (code === "N" && type === 5) flips.add(tick);
        else if (code === "N" && type === 6) taps.add(tick);
        else if (code === "S" && type === 2) starPower.push({ start: tick, end: tick + length });
        else if (code === "E" && /^"?\[?solo\]?"?$/.test(rest)) solo ??= tick;
        // A note on the same tick as soloend still belongs to the solo
        else if (code === "E" && /^"?\[?soloend\]?"?$/.test(rest) && solo !== null) { solos.push({ start: solo, end: tick + 1 }); solo = null; }
      }
      if (notes.size) model.tracks.push({ instrument, difficulty, notes: resolve({ notes, marks: (tick) => ({ flip: flips.has(tick), tap: taps.has(tick) }) }, rules), starPower, solos });
    }
  }
  return model;
}

function* midiTracks(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const latin = (from, to) => new TextDecoder("latin1").decode(bytes.subarray(from, to));
  if (latin(0, 4) !== "MThd") throw new Error("This is not a MIDI file");
  let chunk = 8 + view.getUint32(4);
  while (chunk + 8 <= bytes.length) {
    const end = Math.min(chunk + 8 + view.getUint32(chunk + 4), bytes.length);
    let at = chunk + 8;
    const known = latin(chunk, chunk + 4) === "MTrk";
    chunk = end;
    if (!known) continue;
    const variable = () => { let value = 0; let byte; do { byte = bytes[at++]; value = (value << 7) | (byte & 0x7f); } while (byte & 0x80); return value; };
    const track = { name: "", texts: [], notes: [], sysex: [], tempos: [], timeSignatures: [] };
    const held = new Map();
    let tick = 0;
    let running = 0;
    while (at < end) {
      tick += variable();
      let status = bytes[at];
      if (status & 0x80) at += 1; else status = running;
      if (status === 0xff || status === 0xf0 || status === 0xf7) {
        const kind = status === 0xff ? bytes[at++] : null;
        const length = variable();
        const data = bytes.subarray(at, at + length);
        if (kind === 0x03) track.name ||= latin(at, at + length).trim();
        else if (kind === 0x51) track.tempos.push({ tick, bpm: 6e7 / ((data[0] << 16) | (data[1] << 8) | data[2]) });
        else if (kind === 0x58) track.timeSignatures.push({ tick, top: data[0], bottom: 2 ** data[1] });
        else if (kind >= 1 && kind <= 15) track.texts.push({ tick, text: latin(at, at + length) });
        else if (kind === null && data[0] === 0x50 && data[1] === 0x53 && data[2] === 0) track.sysex.push({ tick, difficulty: data[4], modifier: data[5], on: data[6] === 1 });
        at += length;
        continue;
      }
      running = status;
      const command = status & 0xf0;
      const first = bytes[at++];
      const second = command === 0xc0 || command === 0xd0 ? 0 : bytes[at++];
      if (command === 0x90 && second > 0) { if (!held.has(first)) held.set(first, []); held.get(first).push(tick); }
      else if (command === 0x80 || command === 0x90) { const start = held.get(first)?.shift(); if (start !== undefined) track.notes.push({ key: first, start, end: tick }); }
    }
    track.notes.sort((a, b) => a.start - b.start);
    yield track;
  }
}

export function readMidi(bytes, ini = {}) {
  const resolution = new DataView(bytes.buffer, bytes.byteOffset).getUint16(12);
  const midi = [...midiTracks(bytes)];
  const model = { resolution, tempos: midi[0].tempos, timeSignatures: midi[0].timeSignatures, sections: midi.filter(({ name }) => name === "EVENTS").flatMap(({ texts }) => texts.filter(({ text }) => /^\[?(section|prc)[ _]/.test(text)).map(({ tick }) => ({ tick }))), tracks: [] };
  const rules = {
    hopoDistance: (iniHopoDistance(ini, resolution) ?? Math.floor(resolution / 3)) + 1,
    chordBlocksHopo: true,
    sustainCutoff: ini.sustain_cutoff_threshold === undefined ? Math.floor(resolution / 3) : Math.max(1, Number(ini.sustain_cutoff_threshold)),
  };
  const instruments = { "T1 GEMS": "lead", "PART GUITAR": "lead", "PART GUITAR COOP": "coop", "PART BASS": "bass", "PART RHYTHM": "rhythm" };
  for (const track of midi) {
    const instrument = instruments[track.name];
    if (!instrument || model.tracks.some((made) => made.instrument === instrument)) continue;
    const phrases = (key) => track.notes.filter((note) => note.key === key).map(({ start, end }) => ({ start, end: Math.max(end, start + 1) }));
    const inside = (list) => (tick) => list.some(({ start, end }) => tick >= start && tick < end);
    const openNotes = track.texts.some(({ text }) => /^\[?ENHANCED_OPENS\]?$/.test(text));
    const starKey = positive(ini.multiplier_note ?? ini.star_power_note) ?? (phrases(116).length ? 116 : 103);
    difficulties.forEach((difficulty, level) => {
      const green = 60 + level * 12;
      const sysex = (modifier) => {
        const found = [];
        let start = null;
        for (const event of track.sysex) {
          if (event.modifier !== modifier || (event.difficulty !== level && event.difficulty !== 0xff)) continue;
          if (event.on) start ??= event.tick;
          else if (start !== null) { found.push({ start, end: Math.max(event.tick, start + 1) }); start = null; }
        }
        return found;
      };
      const opened = inside(sysex(1));
      const notes = new Map();
      for (const { key, start, end } of track.notes) {
        if (key >= green && key <= green + 4) addNote(notes, start, opened(start) ? 0 : key - green + 1, end - start);
        else if (openNotes && key === green - 1) addNote(notes, start, 0, end - start);
      }
      if (!notes.size) return;
      const tap = inside([...sysex(4), ...phrases(104)]);
      const hopo = inside(phrases(green + 5));
      const strum = inside(phrases(green + 6));
      model.tracks.push({ instrument, difficulty, notes: resolve({ notes, marks: (tick) => ({ flip: false, tap: tap(tick), hopo: hopo(tick), strum: strum(tick) }) }, rules), starPower: phrases(starKey), solos: starKey === 103 ? [] : phrases(103) });
    });
  }
  return model;
}
