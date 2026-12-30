// What both adapters do alike once a file is read: types of notes, sustains, and seconds
import type {
  Chart,
  Difficulty,
  Fret,
  FrettedLength,
  Instrument,
  Note,
  NoteType,
  PhraseKind,
  Track,
} from "../chart/chart";
import { createTempoMap, type TempoChange } from "../chart/tempo-map";
import { type Notices, type ReadResult, Unreadable } from "./format-codes";
import { iniNumber, type SongIni } from "./song-ini";
import type { Span } from "./spans";

/** Positions beyond this are damage: at 480 ticks in a beat and 120 BPM it is more than 1,000 hours. */
export const LAST_TICK = 2 ** 32;

export type RawPhrase = Span & { kind: PhraseKind };
/** Lengths in ticks by position and fret. */
export type RawNotes = Map<number, Map<Fret, number>>;
export type RawTrack = {
  instrument: Instrument;
  difficulty: Difficulty;
  notes: RawNotes;
  phrases: RawPhrase[];
  /** Decides the type from the markers of the format and the natural type. */
  typeAt: (tick: number, isNaturalHopo: boolean) => NoteType;
};
export type RawChart = {
  resolution: number;
  tempos: TempoChange[];
  timeSignatures: { tick: number; top: number; bottom: number }[];
  sections: { tick: number; name: string }[];
  offsetMs: number;
  tracks: RawTrack[];
};
export type NoteRules = {
  hopoDistance: number;
  /** Whether a note that repeats a fret of the chord before it is a strum. */
  chordBlocksHopo: boolean;
  /** Shorter sustains are cut. */
  sustainCutoff: number;
};
type TempoMap = ReturnType<typeof createTempoMap>;

/** The first of several equal notes counts. */
export function addNote(notes: RawNotes, tick: number, fret: Fret, length: number) {
  const frets = notes.get(tick) ?? new Map<Fret, number>();
  notes.set(tick, frets);
  if (!frets.has(fret)) frets.set(fret, length);
}

export const inOrder = <T extends { tick: number }>(list: readonly T[]) => [...list].sort((a, b) => a.tick - b.tick);

/** Whatever counts before the first change of a file. */
const fromTheStart = <T extends { tick: number }>(changes: readonly T[], first: T) => {
  const sorted = inOrder(changes);
  return sorted[0]?.tick === 0 ? sorted : [first, ...sorted];
};

function isNaturalHopo(tick: number, frets: readonly FrettedLength[], previous: Note | undefined, rules: NoteRules) {
  if (!previous || frets.length > 1 || tick - previous.tick > rules.hopoDistance) return false;
  const mayRepeat = previous.frets.length > 1 && !rules.chordBlocksHopo;
  return mayRepeat || !previous.frets.some(({ fret }) => fret === frets[0]?.fret);
}

function buildNotes({ notes, typeAt }: RawTrack, map: TempoMap, rules: NoteRules): Note[] {
  const built: Note[] = [];
  for (const [tick, lengths] of [...notes].sort(([a], [b]) => a - b)) {
    const frets = [...lengths]
      .sort(([a], [b]) => a - b)
      .map(([fret, length]) => ({ fret, end: map.at(length < rules.sustainCutoff ? tick : tick + length) }));
    const type = typeAt(tick, isNaturalHopo(tick, frets, built.at(-1), rules));
    built.push({ ...map.at(tick), type, frets });
  }
  return built;
}

function buildTrack(raw: RawTrack, map: TempoMap, rules: NoteRules): Track {
  const phrases = raw.phrases
    .sort((a, b) => a.start - b.start)
    .map(({ kind, start, end }) => ({ kind, start: map.at(start), end: map.at(end) }));
  return { instrument: raw.instrument, difficulty: raw.difficulty, notes: buildNotes(raw, map, rules), phrases };
}

export function buildChart(raw: RawChart, rules: NoteRules, ini: SongIni, notices: Notices): ReadResult {
  if (!raw.tracks.length) throw new Unreadable("no-guitar-or-bass");
  if (ini.has("end_events")) notices.add("end-events-setting");
  const map = createTempoMap(raw.resolution, fromTheStart(raw.tempos, { tick: 0, bpm: 120 }));
  const chart: Chart = {
    resolution: raw.resolution,
    tempos: map.tempos,
    timeSignatures: fromTheStart(raw.timeSignatures, { tick: 0, top: 4, bottom: 4 }).map((signature) => {
      return { ...signature, ...map.at(signature.tick) };
    }),
    sections: inOrder(raw.sections).map((section) => ({ ...section, ...map.at(section.tick) })),
    offsetMs: iniNumber(ini, "delay", notices) ?? raw.offsetMs,
    tracks: raw.tracks.map((track) => buildTrack(track, map, rules)),
  };
  return { chart, notices: [...notices].sort() };
}
