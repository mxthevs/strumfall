// Reads the parts of a MIDI file that charts use. What they mean for the game is decided in midi-file.ts
import type { TempoChange } from "../chart/tempo-map";
import { lastTick } from "./build-chart";
import { ChartError } from "./result";
import { decodeText } from "./text";

export type MidiNote = { key: number; start: number; end: number };
/** A marker of Phase Shift, which other games read too. */
export type MidiMarker = { tick: number; difficulty: number; kind: number; on: boolean };
export type MidiTrack = {
  name: string;
  texts: { tick: number; text: string }[];
  /** In order of their start. */
  notes: MidiNote[];
  markers: MidiMarker[];
  tempos: TempoChange[];
  timeSignatures: { tick: number; top: number; bottom: number }[];
  damaged: boolean;
  unfinished: boolean;
};

const damaged = () => new ChartError("The MIDI file is damaged.");
const cutOff = () => new ChartError("The MIDI file is cut off.");

export function readMidiTracks(bytes: Uint8Array): { resolution: number; tracks: MidiTrack[] } {
  const wordAt = (at: number, size: number) => {
    let value = 0;
    for (let i = at; i < at + size; i += 1) {
      const byte = bytes[i];
      if (byte === undefined) throw cutOff();
      value = value * 256 + byte;
    }
    return value;
  };
  const isChunk = (at: number, type: string) => [...type].every((letter, i) => bytes[at + i] === letter.charCodeAt(0));
  if (!isChunk(0, "MThd")) throw new ChartError("This is not a MIDI file.");
  const expected = wordAt(10, 2);
  const resolution = wordAt(12, 2);
  if (resolution & 0x8000) {
    throw new ChartError("This MIDI file counts time in video frames instead of beats, which the game cannot play.");
  }
  if (!resolution) throw damaged();

  const tracks: MidiTrack[] = [];
  let at = 8 + wordAt(4, 4);
  // The header may count too few tracks, so every complete one is read
  while (at + 8 <= bytes.length) {
    const end = at + 8 + wordAt(at + 4, 4);
    const isTrack = isChunk(at, "MTrk");
    if (end > bytes.length) {
      if (isTrack) throw cutOff();
      break;
    }
    if (isTrack) tracks.push(readTrack(bytes.subarray(at + 8, end)));
    at = end;
  }
  if (tracks.length < expected) throw cutOff();
  return { resolution, tracks };
}

function readTrack(bytes: Uint8Array): MidiTrack {
  const track: MidiTrack = {
    name: "",
    texts: [],
    notes: [],
    markers: [],
    tempos: [],
    timeSignatures: [],
    damaged: false,
    unfinished: false,
  };
  const held = new Map<number, number[]>();
  let at = 0;
  let tick = 0;
  let running = 0;
  const next = () => {
    const byte = bytes[at];
    if (byte === undefined) throw damaged();
    at += 1;
    return byte;
  };
  const variable = () => {
    let value = 0;
    for (let i = 0; i < 4; i += 1) {
      const byte = next();
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
    throw damaged();
  };
  const block = () => {
    const length = variable();
    if (at + length > bytes.length) throw damaged();
    at += length;
    return bytes.subarray(at - length, at);
  };

  while (at < bytes.length) {
    tick += variable();
    if (tick > lastTick) throw damaged();
    const first = next();
    if (first === 0xff) {
      readMeta(track, tick, next(), block());
      continue;
    }
    if (first === 0xf0 || first === 0xf7) {
      const [a, b, c, d, difficulty = 0, kind = 0, on] = block();
      if (a === 0x50 && b === 0x53 && c === 0 && d === 0) track.markers.push({ tick, difficulty, kind, on: on === 1 });
      continue;
    }
    // Some charts keep the running status after text and markers, so only a new status changes it
    if (first & 0x80) running = first;
    if (!running || running >= 0xf0) throw damaged();
    const key = first & 0x80 ? next() : first;
    const command = running & 0xf0;
    const velocity = command === 0xc0 || command === 0xd0 ? 0 : next();
    if (command === 0x90 && velocity > 0) {
      const starts = held.get(key) ?? [];
      starts.push(tick);
      held.set(key, starts);
    } else if (command === 0x80 || command === 0x90) {
      const start = held.get(key)?.shift();
      if (start !== undefined) track.notes.push({ key, start, end: tick });
    }
  }
  track.unfinished = [...held.values()].some((starts) => starts.length > 0);
  track.notes.sort((a, b) => a.start - b.start);
  return track;
}

function readMeta(track: MidiTrack, tick: number, kind: number, data: Uint8Array) {
  const [a = 0, b = 0, c = 0] = data;
  if (kind === 0x03) track.name ||= decodeText(data).trim();
  else if (kind >= 0x01 && kind <= 0x0f) track.texts.push({ tick, text: decodeText(data) });
  else if (kind === 0x51) {
    const microseconds = a * 65536 + b * 256 + c;
    if (data.length === 3 && microseconds) track.tempos.push({ tick, bpm: 6e7 / microseconds });
    else track.damaged = true;
  } else if (kind === 0x58) {
    if (data.length >= 2 && a > 0 && b <= 6) track.timeSignatures.push({ tick, top: a, bottom: 2 ** b });
    else track.damaged = true;
  }
}
