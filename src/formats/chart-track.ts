import type { Fret } from "../chart/chart";
import { addNote, type RawNotes, type RawPhrase, type RawTrack } from "./build-chart";
import type { ChartLine } from "./chart-sections";
import type { Notices } from "./format-codes";
import { eventText } from "./text";

/** The numbers behind `N`. Below them are the five frets. */
const FLIP = 5;
const TAP = 6;
const OPEN = 7;
/** The numbers behind `S`. The others up to `LAST_BATTLE` are for two players. */
const STAR_POWER = 2;
const LAST_BATTLE = 5;

/** The notes and phrases of one instrument and difficulty. */
export function readChartTrack(
  lines: readonly ChartLine[],
  notices: Notices,
): Pick<RawTrack, "notes" | "phrases" | "typeAt"> {
  const notes: RawNotes = new Map();
  const flips = new Set<number>();
  const taps = new Set<number>();
  const phrases: RawPhrase[] = [];
  let solo: number | null = null;

  const readNote = (tick: number, kind: number, length: number) => {
    if (kind < FLIP) addNote(notes, tick, (kind + 1) as Fret, length);
    else if (kind === OPEN) addNote(notes, tick, 0, length);
    else if (kind === FLIP) flips.add(tick);
    else if (kind === TAP) taps.add(tick);
    else notices.add("other-events");
  };
  const readPhrase = (tick: number, kind: number, length: number) => {
    if (kind === STAR_POWER) phrases.push({ kind: "star power", start: tick, end: tick + Math.max(1, length) });
    else notices.add(kind <= LAST_BATTLE ? "face-off-phrases" : "other-events");
  };
  const readEvent = (tick: number, event: string) => {
    if (event === "solo") solo ??= tick;
    else if (event === "soloend") {
      // Notes at the same tick still belong to the solo
      if (solo !== null) phrases.push({ kind: "solo", start: solo, end: tick + 1 });
      solo = null;
    } else notices.add("other-events");
  };

  for (const { tick, code, text, numbers } of lines) {
    const [kind = 0, length = 0] = numbers;
    if (code === "E") readEvent(tick, eventText(text));
    else if (code === "N") readNote(tick, kind, length);
    else if (code === "S") readPhrase(tick, kind, length);
    else notices.add("other-events");
  }
  if (solo !== null) notices.add("never-ends");
  return {
    notes,
    phrases,
    typeAt: (tick, isNaturalHopo) => {
      if (taps.has(tick)) return "tap";
      return isNaturalHopo !== flips.has(tick) ? "hopo" : "strum";
    },
  };
}
