// The adapter for MIDI charts, written from the documentation listed in RES-003 and the rules of ADR-0007
import type { Instrument } from "../chart/chart";
import { buildChart, type RawChart, type RawTrack } from "./build-chart";
import type { NoticeCode, Notices, ReadResult } from "./format-codes";
import { type MidiTrack, readMidiTracks } from "./midi-events";
import { readMidiPart } from "./midi-part";
import { iniHopoDistance, iniSustainCutoff, type SongIni } from "./song-ini";
import { eventText, sectionName } from "./text";

const INSTRUMENTS = new Map<string, Instrument>([
  ["T1 GEMS", "lead"], // Guitar Hero 1
  ["PART GUITAR", "lead"],
  ["PART GUITAR COOP", "coop"],
  ["PART BASS", "bass"],
  ["PART RHYTHM", "rhythm"],
]);
/** FoFiX's own names for lead guitar. They count only if a file has no other (SPEC-006, F-5). */
const SPARE_LEAD_NAMES = ["Click", "Midi Out", "PART LEAD"];
const isSpareLead = ({ name, notes }: MidiTrack) => notes.length > 0 && SPARE_LEAD_NAMES.includes(name);
const hasContent = ({ notes, texts, markers }: MidiTrack) => notes.length + texts.length + markers.length > 0;

const OTHER_INSTRUMENTS: [RegExp, NoticeCode][] = [
  [/DRUM/, "drums"],
  [/ GHL$/, "six-frets"],
  [/REAL_(GUITAR|BASS|KEYS)/, "pro-instruments"],
  [/^PART KEYS/, "keys"],
  [/VOCALS|^HARM|^PART HARM/, "vocals"],
];
const EVENTS = "EVENTS";

/** Sections of the song, and the tick of the coda, from which on big endings count. */
function readEvents(tracks: readonly MidiTrack[], notices: Notices) {
  const sections: RawChart["sections"] = [];
  const codas: number[] = [];
  const events = tracks.filter(({ name }) => name === EVENTS);
  if (events.some(({ notes }) => notes.length)) notices.add("animations"); // Sounds for practice in Rock Band
  for (const { tick, text } of events.flatMap(({ texts }) => texts)) {
    const event = eventText(text);
    const name = sectionName(event);
    if (name !== null) sections.push({ tick, name });
    else if (event === "coda") codas.push(tick);
    else notices.add(event === "end" ? "end-markers" : "other-events");
  }
  if (codas.length) notices.add("big-endings");
  return { sections, coda: codas.reduce<number | null>((first, tick) => Math.min(first ?? tick, tick), null) };
}

/** Of several tracks for one instrument, the first with notes counts. */
function readParts(
  tracks: readonly MidiTrack[],
  song: { coda: number | null; ini: SongIni },
  notices: Notices,
): RawTrack[] {
  const parts = new Map<Instrument, RawTrack[]>();
  const readAs = (instrument: Instrument, track: MidiTrack) => {
    if (parts.has(instrument)) {
      notices.add("several-tracks-for-one-part");
      return;
    }
    const read = readMidiPart(track, instrument, song, notices);
    if (read.length) parts.set(instrument, read);
  };

  for (const track of tracks) {
    const instrument = INSTRUMENTS.get(track.name);
    if (instrument) readAs(instrument, track);
    else if (hasContent(track) && track.name !== EVENTS && !isSpareLead(track)) {
      notices.add(OTHER_INSTRUMENTS.find(([pattern]) => pattern.test(track.name))?.[1] ?? "other-tracks");
    }
  }
  for (const track of tracks) {
    if (isSpareLead(track)) readAs("lead", track);
  }
  return [...parts.values()].flat();
}

export function readMidiFile(bytes: Uint8Array, ini: SongIni): ReadResult {
  const notices: Notices = new Set();
  const { resolution, tracks } = readMidiTracks(bytes);
  if (tracks.some(({ hasDamage }) => hasDamage)) notices.add("damaged-parts");
  // The standard keeps tempos and time signatures in the first track
  const [first, ...others] = tracks;
  if (others.some(({ tempos, timeSignatures }) => tempos.length || timeSignatures.length)) notices.add("other-events");
  const { sections, coda } = readEvents(tracks, notices);
  const raw: RawChart = {
    resolution,
    tempos: first?.tempos ?? [],
    timeSignatures: first?.timeSignatures ?? [],
    sections,
    offsetMs: 0,
    tracks: readParts(tracks, { coda, ini }, notices),
  };
  const third = Math.floor(resolution / 3);
  const rules = {
    hopoDistance: (iniHopoDistance(ini, resolution, notices) ?? third) + 1,
    chordBlocksHopo: true,
    sustainCutoff: iniSustainCutoff(ini, notices) ?? third,
  };
  return buildChart(raw, rules, ini, notices);
}
