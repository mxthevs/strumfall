// What both adapters do alike once a file is read: types of notes, sustains, and seconds
import type { Chart, Difficulty, Fret, Instrument, Note, NoteType, Phrase, Track } from "../../../src/chart/chart";
import { createTempoMap, type TempoChange } from "../chart/tempo-map";
import { ChartError, type Notice, type ReadResult } from "./result";
import { iniNumber, type SongIni } from "./song-ini";

/** Positions beyond this are damage: at 480 ticks in a beat and 120 BPM it is more than 1,000 hours. */
export const lastTick = 2 ** 32;

export type RawPhrase = { kind: Phrase["kind"]; start: number; end: number };
export type RawTrack = {
  instrument: Instrument;
  difficulty: Difficulty;
  notes: RawNotes;
  phrases: RawPhrase[];
  /** Decides the type from the markers of the format and the natural type. */
  typeAt: (tick: number, naturalHopo: boolean) => NoteType;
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

/** Lengths in ticks by position and fret. The first of several equal notes counts. */
export type RawNotes = Map<number, Map<Fret, number>>;
export function addNote(notes: RawNotes, tick: number, fret: Fret, length: number) {
  const frets = notes.get(tick) ?? new Map<Fret, number>();
  notes.set(tick, frets);
  if (!frets.has(fret)) frets.set(fret, length);
}

export const inOrder = <T extends { tick: number }>(list: T[]) => list.sort((a, b) => a.tick - b.tick);

export function buildChart(raw: RawChart, rules: NoteRules, ini: SongIni, notices: Set<Notice>): ReadResult {
  if (!raw.tracks.length) throw new ChartError("This chart has no guitar or bass notes that the game can play.");
  const tempos = inOrder(raw.tempos);
  if (tempos[0]?.tick !== 0) tempos.unshift({ tick: 0, bpm: 120 });
  const timeSignatures = inOrder(raw.timeSignatures);
  if (timeSignatures[0]?.tick !== 0) timeSignatures.unshift({ tick: 0, top: 4, bottom: 4 });
  const map = createTempoMap(raw.resolution, tempos);

  const buildNotes = ({ notes, typeAt }: RawTrack) => {
    let previous: Note | null = null;
    const built: Note[] = [];
    for (const tick of [...notes.keys()].sort((a, b) => a - b)) {
      const frets = [...(notes.get(tick) ?? [])]
        .sort(([a], [b]) => a - b)
        .map(([fret, length]) => ({ fret, end: map.at(length < rules.sustainCutoff ? tick : tick + length) }));
      const repeats: boolean =
        previous !== null &&
        (previous.frets.length === 1 || rules.chordBlocksHopo) &&
        previous.frets.some(({ fret }) => fret === frets[0]?.fret);
      const natural: boolean =
        previous !== null && frets.length === 1 && !repeats && tick - previous.tick <= rules.hopoDistance;
      previous = { ...map.at(tick), type: typeAt(tick, natural), frets };
      built.push(previous);
    }
    return built;
  };
  const tracks = raw.tracks.map((track): Track => {
    return {
      instrument: track.instrument,
      difficulty: track.difficulty,
      notes: buildNotes(track),
      phrases: track.phrases
        .sort((a, b) => a.start - b.start)
        .map(({ kind, start, end }) => ({ kind, start: map.at(start), end: map.at(end) })),
    };
  });

  if (ini.has("end_events")) notices.add("whether songs end at the marker (end_events)");
  const chart: Chart = {
    resolution: raw.resolution,
    tempos: map.tempos,
    timeSignatures: timeSignatures.map((signature) => ({ ...signature, ...map.at(signature.tick) })),
    sections: inOrder(raw.sections).map((section) => ({ ...section, ...map.at(section.tick) })),
    offsetMs: iniNumber(ini, "delay", notices) ?? raw.offsetMs,
    tracks,
  };
  return { chart, notices: [...notices].sort() };
}
