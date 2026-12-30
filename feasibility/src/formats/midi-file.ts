// The adapter for MIDI charts, written from the documentation listed in RES-003 and the rules of ADR-0007
import { DIFFICULTIES, type Fret, type Instrument } from "../../../src/chart/chart";
import { addNote, buildChart, type RawChart, type RawNotes, type RawPhrase, type RawTrack } from "./build-chart";
import { type MidiTrack, readMidiTracks } from "./midi-tracks";
import type { Notice, ReadResult } from "./result";
import { iniHopoDistance, iniNumber, type SongIni } from "./song-ini";
import { eventText, sectionName } from "./text";

const instruments = new Map<string, Instrument>([
  ["T1 GEMS", "lead"], // Guitar Hero 1
  ["PART GUITAR", "lead"],
  ["PART GUITAR COOP", "coop"],
  ["PART BASS", "bass"],
  ["PART RHYTHM", "rhythm"],
]);
const otherTracks: [RegExp, Notice][] = [
  [/DRUM/, "drums"],
  [/ GHL$/, "six-fret guitar"],
  [/REAL_(GUITAR|BASS|KEYS)/, "pro guitar and pro keys"],
  [/^PART KEYS/, "keys"],
  [/VOCALS|^HARM|^PART HARM/, "vocals"],
];

const key = { solo: 103, tap: 104, faceOff: [105, 106], star: 116, ending: 120, tremolo: 126, trill: 127 };
const keysPerDifficulty = 12;
const greenOfEasy = 60;
const allDifficulties = 0xff;
const marker = { open: 1, tap: 4 };

type Span = { start: number; end: number }; // The end is excluded
const contains = (spans: Span[], tick: number) => spans.some(({ start, end }) => tick >= start && tick < end);
const spansOf = (track: MidiTrack, wanted: number): Span[] => {
  return track.notes
    .filter((note) => note.key === wanted)
    .map(({ start, end }) => ({ start, end: Math.max(end, start + 1) }));
};

function markerSpans(track: MidiTrack, kind: number, level: number, notices: Set<Notice>): Span[] {
  const spans: Span[] = [];
  let start: number | null = null;
  for (const event of track.markers) {
    if (event.kind !== kind || (event.difficulty !== level && event.difficulty !== allDifficulties)) continue;
    if (event.on) start ??= event.tick;
    else if (start !== null) {
      spans.push({ start, end: event.tick });
      start = null;
    }
  }
  if (start !== null) notices.add("notes or phrases that never end");
  return spans;
}

/** Which note marks star power, in the order of ADR-0007. */
function starKey(track: MidiTrack, level: number, asked: number | null): number {
  if (asked === key.solo || asked === key.star) return asked;
  const has = (wanted: number) => track.notes.some((note) => note.key === wanted);
  const own = greenOfEasy + 7 + keysPerDifficulty * level; // 67, 79, 91, and 103
  if (has(key.star)) return key.star;
  return has(own) ? own : key.solo;
}

function noticeUnused(track: MidiTrack, hasEnhancedOpens: boolean, notices: Set<Notice>) {
  if (track.unfinished) notices.add("notes or phrases that never end");
  if (track.texts.some(({ text }) => eventText(text) !== "ENHANCED_OPENS")) notices.add("other events");
  for (const { key: played } of track.notes) {
    const inDifficulty = played >= greenOfEasy && played < key.solo ? (played - greenOfEasy) % keysPerDifficulty : null;
    if (key.faceOff.includes(played) || inDifficulty === 9 || inDifficulty === 10) {
      notices.add("battle and face-off phrases");
    } else if (played === key.tremolo || played === key.trill) notices.add("lanes");
    else if (played >= key.ending && played <= key.ending + 4) notices.add("big endings");
    else if (inDifficulty === 11 || played === greenOfEasy - 1) {
      if (!hasEnhancedOpens) notices.add("animations and other markers");
    } else if (inDifficulty === null && ![key.solo, key.tap, key.star].includes(played)) {
      notices.add("animations and other markers");
    }
  }
}

function readPart(track: MidiTrack, instrument: Instrument, ini: SongIni, notices: Set<Notice>): RawTrack[] {
  const hasEnhancedOpens = track.texts.some(({ text }) => eventText(text) === "ENHANCED_OPENS");
  noticeUnused(track, hasEnhancedOpens, notices);
  const asked = iniNumber(ini, "multiplier_note", notices) ?? iniNumber(ini, "star_power_note", notices);
  const tapNotes = spansOf(track, key.tap);

  return DIFFICULTIES.flatMap((difficulty, level) => {
    const green = greenOfEasy + keysPerDifficulty * level;
    const opens = markerSpans(track, marker.open, level, notices);
    const notes: RawNotes = new Map();
    for (const { key: played, start, end } of track.notes) {
      if (played >= green && played <= green + 4) {
        addNote(notes, start, contains(opens, start) ? 0 : ((played - green + 1) as Fret), end - start);
      } else if (hasEnhancedOpens && played === green - 1) addNote(notes, start, 0, end - start);
    }
    if (!notes.size) return [];
    const ticks = [...notes.keys()].sort((a, b) => a - b);
    if (ticks.some((tick, i) => tick - (ticks[i - 1] ?? Number.NEGATIVE_INFINITY) <= 10)) {
      notices.add("notes that nearly meet");
    }

    // A tap phrase by marker includes a note at its end, unlike every other phrase (SPEC-001, F-8)
    const tapMarkers = markerSpans(track, marker.tap, level, notices).map(({ start, end }) => {
      return {
        start,
        end: end + 1,
      };
    });
    const taps = [...tapNotes, ...tapMarkers];
    const forcedHopos = spansOf(track, green + 5);
    const forcedStrums = spansOf(track, green + 6);
    const star = starKey(track, level, asked);
    const phrases: RawPhrase[] = spansOf(track, star).map((span) => ({ kind: "star power", ...span }));
    if (star === key.star) {
      phrases.push(...spansOf(track, key.solo).map((span) => ({ kind: "solo" as const, ...span })));
    }
    return {
      instrument,
      difficulty,
      notes,
      phrases,
      typeAt: (tick, natural) => {
        if (contains(taps, tick)) return "tap";
        if (contains(forcedHopos, tick)) return "hopo";
        return natural && !contains(forcedStrums, tick) ? "hopo" : "strum";
      },
    };
  });
}

export function readMidiFile(bytes: Uint8Array, ini: SongIni): ReadResult {
  const notices = new Set<Notice>();
  const { resolution, tracks } = readMidiTracks(bytes);
  const raw: RawChart = {
    resolution,
    tempos: tracks[0]?.tempos ?? [],
    timeSignatures: tracks[0]?.timeSignatures ?? [],
    sections: [],
    offsetMs: 0,
    tracks: [],
  };
  const seen = new Set<Instrument>();
  for (const track of tracks) {
    if (track.damaged) notices.add("damaged lines or events");
    const instrument = instruments.get(track.name);
    if (track.name === "EVENTS") {
      for (const { tick, text } of track.texts) {
        const event = eventText(text);
        const name = sectionName(event);
        if (name !== null) raw.sections.push({ tick, name });
        else notices.add(event === "end" ? "end markers" : "other events");
      }
    } else if (!instrument) {
      if (track.notes.length) {
        notices.add(otherTracks.find(([pattern]) => pattern.test(track.name))?.[1] ?? "other tracks");
      }
    } else if (seen.has(instrument)) notices.add("several tracks for one part");
    else {
      const parts = readPart(track, instrument, ini, notices);
      if (parts.length) seen.add(instrument);
      raw.tracks.push(...parts);
    }
  }
  const third = Math.floor(resolution / 3);
  const rules = {
    hopoDistance: (iniHopoDistance(ini, resolution, notices) ?? third) + 1,
    chordBlocksHopo: true,
    sustainCutoff: iniNumber(ini, "sustain_cutoff_threshold", notices) ?? third,
  };
  return buildChart(raw, rules, ini, notices);
}
