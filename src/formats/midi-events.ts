// Reads the parts of a MIDI file that charts use. What they mean for the game is decided in midi-file.ts and midi-part.ts
import type { TempoChange } from "../chart/tempo-map";
import { LAST_TICK } from "./build-chart";
import { Unreadable } from "./format-codes";
import type { Span } from "./spans";
import { decodeText } from "./text";

export type MidiNote = Span & { key: number; velocity: number };
/** A marker of Phase Shift, which other games read too. */
export type MidiMarker = { tick: number; difficulty: number; kind: number; isOn: boolean };
export type MidiTrack = {
  name: string;
  texts: { tick: number; text: string }[];
  /** In order of their start. */
  notes: MidiNote[];
  markers: MidiMarker[];
  tempos: TempoChange[];
  timeSignatures: { tick: number; top: number; bottom: number }[];
  /** Something in it could not be read. */
  hasDamage: boolean;
  /** A note in it never ends. */
  hasEndless: boolean;
  /** It has system exclusive events that are not markers. */
  hasUnknown: boolean;
};

/** Bottoms of time signatures are stored as powers of two. More than a 64th is damage. */
const MOST_BOTTOM_POWER = 6;
/** The first bytes of a marker: "PS", a zero, and the only type of event that Phase Shift has. */
const MARKER_START = [0x50, 0x53, 0, 0];

const NOTE_OFF = 0x80;
/** Without velocity, it ends the note. */
const NOTE_ON = 0x90;
/** Program change and channel pressure. All others have two bytes. */
const ONE_BYTE_COMMANDS = [0xc0, 0xd0];

function createByteReader(bytes: Uint8Array) {
  let at = 0;
  const next = () => {
    const byte = bytes[at];
    if (byte === undefined) throw new Unreadable("damaged");
    at += 1;
    return byte;
  };
  /** A number in up to four bytes. Each but the last has its highest bit set. */
  const variable = () => {
    let value = 0;
    for (let i = 0; i < 4; i += 1) {
      const byte = next();
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
    throw new Unreadable("damaged");
  };
  return {
    isAtEnd: () => at >= bytes.length,
    next,
    variable,
    /** Bytes that follow their own length. */
    block() {
      const length = variable();
      if (at + length > bytes.length) throw new Unreadable("damaged");
      at += length;
      return bytes.subarray(at - length, at);
    },
  };
}

/** Pairs the start and end of notes. If a note starts again before it ends, its first end belongs to its first start. */
function createNotePairs(notes: MidiNote[]) {
  const held = new Map<number, { starts: { tick: number; velocity: number }[]; ended: number }>();
  return {
    start(key: number, tick: number, velocity: number) {
      const same = held.get(key) ?? { starts: [], ended: 0 };
      same.starts.push({ tick, velocity });
      held.set(key, same);
    },
    end(key: number, tick: number) {
      const same = held.get(key);
      const start = same?.starts[same.ended];
      if (!same || !start) return;
      same.ended += 1;
      notes.push({ key, start: start.tick, end: tick, velocity: start.velocity });
    },
    hasEndless: () => [...held.values()].some(({ starts, ended }) => ended < starts.length),
  };
}

function readMeta(track: MidiTrack, tick: number, kind: number, data: Uint8Array) {
  const [a = 0, b = 0, c = 0] = data;
  if (kind === 0x03) track.name ||= decodeText(data).trim();
  else if (kind >= 0x01 && kind <= 0x0f) track.texts.push({ tick, text: decodeText(data) });
  else if (kind === 0x51) {
    const microseconds = a * 65536 + b * 256 + c;
    if (data.length === 3 && microseconds) track.tempos.push({ tick, bpm: 6e7 / microseconds });
    else track.hasDamage = true;
  } else if (kind === 0x58) {
    if (data.length >= 2 && a > 0 && b <= MOST_BOTTOM_POWER) {
      track.timeSignatures.push({ tick, top: a, bottom: 2 ** b });
    } else track.hasDamage = true;
  }
}

function readExclusive(track: MidiTrack, tick: number, data: Uint8Array) {
  const [difficulty, kind, value] = data.subarray(MARKER_START.length);
  if (difficulty === undefined || kind === undefined || !MARKER_START.every((byte, i) => data[i] === byte)) {
    track.hasUnknown = true;
  } else track.markers.push({ tick, difficulty, kind, isOn: value === 1 });
}

function readTrack(bytes: Uint8Array): MidiTrack {
  const track: MidiTrack = {
    name: "",
    texts: [],
    notes: [],
    markers: [],
    tempos: [],
    timeSignatures: [],
    hasDamage: false,
    hasEndless: false,
    hasUnknown: false,
  };
  const reader = createByteReader(bytes);
  const pairs = createNotePairs(track.notes);
  let tick = 0;
  let status = 0;

  const readChannelEvent = (first: number) => {
    // Some charts keep the running status after text and markers, so only a new status changes it
    if (first & 0x80) status = first;
    if (!status || status >= 0xf0) throw new Unreadable("damaged");
    const key = first & 0x80 ? reader.next() : first;
    const command = status & 0xf0;
    const velocity = ONE_BYTE_COMMANDS.includes(command) ? 0 : reader.next();
    if (command === NOTE_ON && velocity > 0) pairs.start(key, tick, velocity);
    else if (command === NOTE_ON || command === NOTE_OFF) pairs.end(key, tick);
  };

  while (!reader.isAtEnd()) {
    tick += reader.variable();
    if (tick > LAST_TICK) throw new Unreadable("damaged");
    const first = reader.next();
    if (first === 0xff) readMeta(track, tick, reader.next(), reader.block());
    else if (first === 0xf0 || first === 0xf7) readExclusive(track, tick, reader.block());
    else readChannelEvent(first);
  }
  track.hasEndless = pairs.hasEndless();
  track.notes.sort((a, b) => a.start - b.start);
  return track;
}

/** A number of several bytes, the highest first. */
function numberAt(bytes: Uint8Array, at: number, size: number): number {
  if (at + size > bytes.length) throw new Unreadable("cut-off");
  return bytes.subarray(at, at + size).reduce((value, byte) => value * 256 + byte, 0);
}
const isChunk = (bytes: Uint8Array, at: number, type: string) => {
  return [...type].every((letter, i) => bytes[at + i] === letter.charCodeAt(0));
};

function readHeader(bytes: Uint8Array) {
  if (!isChunk(bytes, 0, "MThd")) throw new Unreadable("not-a-midi-file");
  const format = numberAt(bytes, 8, 2);
  const trackCount = numberAt(bytes, 10, 2);
  const resolution = numberAt(bytes, 12, 2);
  if (resolution & 0x8000) throw new Unreadable("counts-video-frames");
  if (!resolution) throw new Unreadable("damaged");
  // Its tracks follow each other. Reading them as parts of one song would put them on top of each other
  if (format === 2) throw new Unreadable("independent-patterns");
  return { resolution, trackCount, end: 8 + numberAt(bytes, 4, 4) };
}

export function readMidiTracks(bytes: Uint8Array): { resolution: number; tracks: MidiTrack[] } {
  const { resolution, trackCount, end: endOfHeader } = readHeader(bytes);
  const tracks: MidiTrack[] = [];
  let at = endOfHeader;
  // The header may count too few tracks, so every complete one is read
  while (at + 8 <= bytes.length) {
    const end = at + 8 + numberAt(bytes, at + 4, 4);
    const isTrack = isChunk(bytes, at, "MTrk");
    if (end > bytes.length) {
      if (isTrack) throw new Unreadable("cut-off");
      break;
    }
    if (isTrack) tracks.push(readTrack(bytes.subarray(at + 8, end)));
    at = end;
  }
  if (tracks.length < trackCount) throw new Unreadable("cut-off");
  return { resolution, tracks };
}
