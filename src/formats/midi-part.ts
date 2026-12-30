// One guitar or bass track of a MIDI chart, with all its difficulties
import { DIFFICULTIES, type Fret, type Instrument, type PhraseKind } from "../chart/chart";
import { addNote, type RawNotes, type RawPhrase, type RawTrack } from "./build-chart";
import type { Notices } from "./format-codes";
import type { MidiNote, MidiTrack } from "./midi-events";
import { iniStarNote, type SongIni } from "./song-ini";
import { createSpanLookup, type Span } from "./spans";
import { eventText } from "./text";

/** Notes that count for all difficulties. */
const KEY = {
  solo: 103,
  tap: 104,
  versus: [105, 106],
  star: 116,
  ending: [120, 121, 122, 123, 124],
  tremolo: 126,
  trill: 127,
};

/** The notes of a difficulty, counted from its green one. */
const FROM_GREEN = { open: -1, lastFret: 4, forcedHopo: 5, forcedStrum: 6, star: 7, versus: [9, 10] };
const GREEN_OF_EASY = 60;
const KEYS_PER_DIFFICULTY = 12;
const greenOf = (level: number) => GREEN_OF_EASY + KEYS_PER_DIFFICULTY * level;

/** Phase Shift's markers. */
const MARKER = { open: 1, tap: 4 };
const EVERY_DIFFICULTY = 0xff;

/** Games that join notes into a chord do so up to this distance. */
const NEARLY_TOGETHER = 10;

const ENHANCED_OPENS = "ENHANCED_OPENS";
const EXPERT = DIFFICULTIES.indexOf("expert");

/** The end is moved if needed, so that a phrase holds at least the tick where it starts. */
const asSpan = ({ start, end }: Span): Span => ({ start, end: Math.max(end, start + 1) });
const spansOf = (track: MidiTrack, key: number) => track.notes.filter((note) => note.key === key).map(asSpan);

function markerSpans(track: MidiTrack, kind: number, level: number, notices: Notices): Span[] {
  const spans: Span[] = [];
  let start: number | null = null;
  for (const marker of track.markers) {
    if (marker.kind !== kind || (marker.difficulty !== level && marker.difficulty !== EVERY_DIFFICULTY)) continue;
    if (marker.isOn) start ??= marker.tick;
    else if (start !== null) {
      spans.push({ start, end: marker.tick });
      start = null;
    }
  }
  if (start !== null) notices.add("never-ends");
  return spans;
}

/** Which note marks star power, in the order of ADR-0007. */
function starKeyOf(track: MidiTrack, level: number, asked: number | null): number {
  if (asked !== null) return asked;
  const has = (key: number) => track.notes.some((note) => note.key === key);
  const own = greenOf(level) + FROM_GREEN.star; // 67, 79, 91, and 103
  if (has(KEY.star)) return KEY.star;
  return has(own) ? own : KEY.solo;
}

/** The lowest difficulty that a lane counts for (SPEC-006, F-2). */
function lowestLevelOfLane({ velocity }: MidiNote): number {
  if (velocity >= 21 && velocity <= 30) return 0;
  if (velocity >= 31 && velocity <= 40) return 1;
  return velocity >= 41 && velocity <= 50 ? 2 : EXPERT;
}

function lanesOf(track: MidiTrack, level: number): RawPhrase[] {
  const lanes = (key: number, kind: PhraseKind) => {
    return track.notes
      .filter((note) => note.key === key && level >= lowestLevelOfLane(note))
      .map((note): RawPhrase => ({ kind, ...asSpan(note) }));
  };
  return [...lanes(KEY.trill, "trill lane"), ...lanes(KEY.tremolo, "tremolo lane")];
}

/** Big endings need all five of their notes at once, and a coda before them. */
function endingsOf(track: MidiTrack, coda: number | null): RawPhrase[] {
  if (coda === null) return [];
  const [first, ...others] = KEY.ending.map(
    (key) => new Map(spansOf(track, key).map(({ start, end }) => [start, end])),
  );
  return [...(first ?? [])]
    .filter(([start]) => start >= coda && others.every((starts) => starts.has(start)))
    .map(([start, end]) => ({ kind: "big ending", start, end }));
}

function noticeKey(key: number, hasEnhancedOpens: boolean, notices: Notices) {
  if (KEY.versus.includes(key)) notices.add("face-off-phrases");
  else if (key === KEY.tremolo || key === KEY.trill) notices.add("lanes");
  else if (KEY.ending.includes(key)) notices.add("big-endings");
  else if (key >= greenOf(0) + FROM_GREEN.open && key < KEY.solo) {
    const fromGreen = ((key - greenOf(0) + 1) % KEYS_PER_DIFFICULTY) - 1;
    if (FROM_GREEN.versus.includes(fromGreen)) notices.add("face-off-phrases");
    else if (fromGreen === FROM_GREEN.open && !hasEnhancedOpens) notices.add("animations");
    else if (fromGreen === 8) notices.add("other-events"); // No game gave 68, 80, and 92 a meaning
  } else if (![KEY.solo, KEY.tap, KEY.star].includes(key)) notices.add("animations");
}

function noticeUnused(track: MidiTrack, hasEnhancedOpens: boolean, notices: Notices) {
  if (track.hasEndless) notices.add("never-ends");
  const hasOtherText = track.texts.some(({ text }) => eventText(text) !== ENHANCED_OPENS);
  const hasOtherMarker = track.markers.some(({ kind }) => kind !== MARKER.open && kind !== MARKER.tap);
  if (hasOtherText || hasOtherMarker || track.hasUnknown) notices.add("other-events");
  for (const key of new Set(track.notes.map((note) => note.key))) noticeKey(key, hasEnhancedOpens, notices);
}

function notesOf(track: MidiTrack, level: number, hasEnhancedOpens: boolean, notices: Notices): RawNotes {
  const green = greenOf(level);
  const isMarkedOpen = createSpanLookup(markerSpans(track, MARKER.open, level, notices));
  const notes: RawNotes = new Map();
  for (const { key, start, end } of track.notes) {
    if (key >= green && key <= green + FROM_GREEN.lastFret) {
      addNote(notes, start, isMarkedOpen(start) ? 0 : ((key - green + 1) as Fret), end - start);
    } else if (hasEnhancedOpens && key === green + FROM_GREEN.open) addNote(notes, start, 0, end - start);
  }
  // The notes are in order, so their positions are too
  const ticks = [...notes.keys()];
  const isNear = (tick: number, i: number) => i > 0 && tick - (ticks[i - 1] ?? 0) <= NEARLY_TOGETHER;
  if (ticks.some(isNear)) notices.add("nearly-together");
  return notes;
}

function typeRule(track: MidiTrack, level: number, notices: Notices): RawTrack["typeAt"] {
  // A tap phrase by marker includes a note at its end, unlike every other phrase (SPEC-006, F-2)
  const tapMarkers = markerSpans(track, MARKER.tap, level, notices).map(({ start, end }) => ({ start, end: end + 1 }));
  const isTap = createSpanLookup([...spansOf(track, KEY.tap), ...tapMarkers]);
  const isForcedHopo = createSpanLookup(spansOf(track, greenOf(level) + FROM_GREEN.forcedHopo));
  const isForcedStrum = createSpanLookup(spansOf(track, greenOf(level) + FROM_GREEN.forcedStrum));
  return (tick, isNaturalHopo) => {
    if (isTap(tick)) return "tap";
    if (isForcedHopo(tick)) return "hopo";
    return isNaturalHopo && !isForcedStrum(tick) ? "hopo" : "strum";
  };
}

/** The difficulties that have notes. The coda is the tick from which on big endings count, or null. */
export function readMidiPart(
  track: MidiTrack,
  instrument: Instrument,
  { coda, ini }: { coda: number | null; ini: SongIni },
  notices: Notices,
): RawTrack[] {
  const hasEnhancedOpens = track.texts.some(({ text }) => eventText(text) === ENHANCED_OPENS);
  noticeUnused(track, hasEnhancedOpens, notices);
  const asked = iniStarNote(ini, [KEY.solo, KEY.star], notices);
  const endings = endingsOf(track, coda);

  return DIFFICULTIES.flatMap((difficulty, level) => {
    const notes = notesOf(track, level, hasEnhancedOpens, notices);
    if (!notes.size) return [];
    const phrases = (key: number, kind: PhraseKind) => spansOf(track, key).map((span) => ({ kind, ...span }));
    const starKey = starKeyOf(track, level, asked);
    const otherStarKeys = [KEY.star, greenOf(level) + FROM_GREEN.star].filter(
      (key) => key !== starKey && key !== KEY.solo,
    );
    if (track.notes.some(({ key }) => otherStarKeys.includes(key))) notices.add("other-star-power");
    return {
      instrument,
      difficulty,
      notes,
      phrases: [
        ...phrases(starKey, "star power"),
        ...(starKey === KEY.star ? phrases(KEY.solo, "solo") : []),
        ...lanesOf(track, level),
        ...endings,
      ],
      typeAt: typeRule(track, level, notices),
    };
  });
}
