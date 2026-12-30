// The adapter for .chart files, written from the documentation listed in RES-003 and the rules of ADR-0007
import type { Difficulty, Instrument } from "../chart/chart";
import { buildChart, LAST_TICK, type RawChart } from "./build-chart";
import { readLines, splitSections } from "./chart-sections";
import { readChartTrack } from "./chart-track";
import { type NoticeCode, type Notices, type ReadResult, Unreadable } from "./format-codes";
import { iniHopoDistance, iniSustainCutoff, readIni, type SongIni } from "./song-ini";
import { eventText, sectionName } from "./text";

const INSTRUMENTS = new Map<string, Instrument>([
  ["Single", "lead"],
  ["DoubleGuitar", "coop"],
  ["DoubleBass", "bass"],
  ["DoubleRhythm", "rhythm"],
]);
const OTHER_INSTRUMENTS: [RegExp, NoticeCode][] = [
  [/Drums$/, "drums"],
  [/Keyboard$/, "keys"],
  [/GHL/, "six-frets"],
  [/Vocals$/, "vocals"],
];
const GLOBAL_SECTIONS = ["Song", "SyncTrack", "Events"];

/** YARG assumes it too (SPEC-006, F-2). */
const USUAL_RESOLUTION = 192;
/** Bottoms of time signatures are written as powers of two. More than a 64th is damage. */
const MOST_BOTTOM_POWER = 6;

function readResolution(song: SongIni, notices: Notices): number {
  const written = song.get("resolution");
  if (!written) notices.add("guessed-resolution");
  const resolution = Number(written || USUAL_RESOLUTION);
  if (Number.isInteger(resolution) && resolution > 0 && resolution <= LAST_TICK) return resolution;
  throw new Unreadable("no-usable-resolution");
}

function readOffset(song: SongIni, notices: Notices): number {
  const offsetMs = Math.round(Number(song.get("offset") ?? 0) * 1000);
  if (Number.isFinite(offsetMs)) return offsetMs;
  notices.add("unusable-offset");
  return 0;
}

function readTiming(
  lines: readonly string[] | undefined,
  notices: Notices,
): Pick<RawChart, "tempos" | "timeSignatures"> {
  const tempos: RawChart["tempos"] = [];
  const timeSignatures: RawChart["timeSignatures"] = [];
  for (const { tick, code, numbers } of readLines(lines, notices)) {
    const [first = 0, power = 2] = numbers;
    if (code === "B" && first > 0) tempos.push({ tick, bpm: first / 1000 });
    else if (code === "TS" && first > 0 && power <= MOST_BOTTOM_POWER) {
      timeSignatures.push({ tick, top: first, bottom: 2 ** power });
    } else if (code !== "A") notices.add("damaged-parts"); // A only helps the editor
  }
  return { tempos, timeSignatures };
}

function noticeOfEvent(code: string, event: string): NoticeCode {
  if (code === "H") return "animations";
  if (event === "end") return "end-markers";
  return /^(lyric|phrase_start|phrase_end)/.test(event) ? "lyrics" : "other-events";
}

function readEvents(lines: readonly string[] | undefined, notices: Notices): RawChart["sections"] {
  const sections: RawChart["sections"] = [];
  for (const { tick, code, text } of readLines(lines, notices)) {
    const event = code === "E" ? eventText(text) : "";
    const name = sectionName(event);
    if (name !== null) sections.push({ tick, name });
    else notices.add(noticeOfEvent(code, event));
  }
  return sections;
}

function readTracks(sections: ReadonlyMap<string, string[]>, notices: Notices): RawChart["tracks"] {
  const tracks: RawChart["tracks"] = [];
  for (const [name, lines] of sections) {
    if (GLOBAL_SECTIONS.includes(name)) continue;
    const [, level = "", suffix = ""] = name.match(/^(Easy|Medium|Hard|Expert)(.+)$/) ?? [];
    const instrument = INSTRUMENTS.get(suffix);
    if (!instrument) {
      notices.add(OTHER_INSTRUMENTS.find(([pattern]) => pattern.test(suffix))?.[1] ?? "other-tracks");
      continue;
    }
    const track = readChartTrack(readLines(lines, notices), notices);
    if (track.notes.size) tracks.push({ instrument, difficulty: level.toLowerCase() as Difficulty, ...track });
  }
  return tracks;
}

const valuesIn = (sections: ReadonlyMap<string, string[]>) => readIni((sections.get("Song") ?? []).join("\n"));

/** The title, artist, and so on that a .chart file holds itself. The year is often written as ", 2008". */
export function readChartValues(text: string): SongIni {
  const values = [...valuesIn(splitSections(text))];
  return new Map(
    values.map(([key, value]) => {
      return [
        key,
        value
          .replace(/^"(.*)"$/, "$1")
          .replace(/^,/, "")
          .trim(),
      ];
    }),
  );
}

export function readChartFile(text: string, ini: SongIni): ReadResult {
  const notices: Notices = new Set();
  const sections = splitSections(text);
  const song = valuesIn(sections);
  if (song.has("hopo")) notices.add("old-hopo-setting");
  const resolution = readResolution(song, notices);
  const raw: RawChart = {
    resolution,
    ...readTiming(sections.get("SyncTrack"), notices),
    sections: readEvents(sections.get("Events"), notices),
    offsetMs: readOffset(song, notices),
    tracks: readTracks(sections, notices),
  };
  const rules = {
    hopoDistance: iniHopoDistance(ini, resolution, notices) ?? Math.floor((resolution * 65) / 192),
    chordBlocksHopo: false,
    sustainCutoff: iniSustainCutoff(ini, notices) ?? 0,
  };
  return buildChart(raw, rules, ini, notices);
}
