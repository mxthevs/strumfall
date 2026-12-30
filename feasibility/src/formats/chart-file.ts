// The adapter for .chart files, written from the documentation listed in RES-003 and the rules of ADR-0007
import type { Difficulty, Fret, Instrument } from "../../../src/chart/chart";
import { addNote, buildChart, lastTick, type RawChart, type RawNotes, type RawPhrase } from "./build-chart";
import { ChartError, type Notice, type ReadResult } from "./result";
import { iniHopoDistance, iniNumber, readIni, type SongIni } from "./song-ini";
import { eventText, linesOf, sectionName } from "./text";

const instruments = new Map<string, Instrument>([
  ["Single", "lead"],
  ["DoubleGuitar", "coop"],
  ["DoubleBass", "bass"],
  ["DoubleRhythm", "rhythm"],
]);
const otherTracks: [RegExp, Notice][] = [
  [/Drums$/, "drums"],
  [/Keyboard$/, "keys"],
  [/GHL/, "six-fret guitar"],
  [/Vocals$/, "vocals"],
];

function splitSections(text: string): Map<string, string[]> {
  const sections = new Map<string, string[]>();
  let name: string | null = null;
  let body: string[] | null = null;
  for (const line of linesOf(text).map((part) => part.trim())) {
    if (body) {
      if (line === "}") body = null;
      else body.push(line);
      continue;
    }
    const [, header, brace] = line.match(/^\[(.+)\]\s*(\{)?$/) ?? [];
    if (header !== undefined) name = header;
    if (name !== null && (brace || line === "{")) {
      body = [];
      // A repeated section continues the first one, so that no note disappears silently
      const earlier = sections.get(name);
      if (earlier) body = earlier;
      else sections.set(name, body);
      name = null;
    }
  }
  if (body || name !== null) throw new ChartError("The .chart file is cut off.");
  return sections;
}

type Line = { tick: number; code: string; text: string; numbers: number[] };
function readLines(lines: string[], notices: Set<Notice>): Line[] {
  return lines.flatMap((line) => {
    if (!line) return [];
    const [, tick, code, text = ""] = line.match(/^(\d+)\s*=\s*(\S+)\s*(.*)$/) ?? [];
    const numbers = text.split(/\s+/).map((part) => (/^\d+$/.test(part) ? Number(part) : Number.NaN));
    if (code === undefined || Number(tick) > lastTick || (code !== "E" && !((numbers[0] ?? -1) >= 0))) {
      notices.add("damaged lines or events");
      return [];
    }
    return [{ tick: Number(tick), code, text, numbers }];
  });
}

function readTrack(lines: Line[], notices: Set<Notice>) {
  const notes: RawNotes = new Map();
  const flips = new Set<number>();
  const taps = new Set<number>();
  const phrases: RawPhrase[] = [];
  let solo: number | null = null;
  for (const { tick, code, text, numbers } of lines) {
    const [kind = 0, length = 0] = numbers;
    const event = code === "E" ? eventText(text) : null;
    if (event === "solo") solo ??= tick;
    else if (event === "soloend") {
      // Notes at the same tick still belong to the solo
      if (solo !== null) phrases.push({ kind: "solo", start: solo, end: tick + 1 });
      solo = null;
    } else if (event !== null) notices.add("other events");
    else if (!(length <= lastTick)) notices.add("damaged lines or events");
    else if (code === "N" && kind <= 4) addNote(notes, tick, (kind + 1) as Fret, length);
    else if (code === "N" && kind === 5) flips.add(tick);
    else if (code === "N" && kind === 6) taps.add(tick);
    else if (code === "N" && kind === 7) addNote(notes, tick, 0, length);
    else if (code === "S" && kind === 2) {
      phrases.push({ kind: "star power", start: tick, end: tick + Math.max(1, length) });
    } else if (code === "S" && kind <= 5) notices.add("battle and face-off phrases");
    else notices.add("other events");
  }
  if (solo !== null) notices.add("notes or phrases that never end");
  return { notes, flips, taps, phrases };
}

export function readChartFile(text: string, ini: SongIni): ReadResult {
  const notices = new Set<Notice>();
  const sections = splitSections(text);
  if (!sections.size) throw new ChartError("This is not a .chart file.");
  const song = readIni((sections.get("Song") ?? []).join("\n"));
  const resolution = Number(song.get("resolution") || 192); // 192 as YARG does (SPEC-001, F-8)
  if (!song.get("resolution")) notices.add("no resolution, so 192 was used");
  if (!(Number.isInteger(resolution) && resolution > 0 && resolution <= lastTick)) {
    throw new ChartError("The chart's number of ticks in a beat cannot be read.");
  }
  const offsetMs = Math.round(Number(song.get("offset") ?? 0) * 1000);
  if (!Number.isFinite(offsetMs)) notices.add("an unusable Offset");
  const raw: RawChart = {
    resolution,
    tempos: [],
    timeSignatures: [],
    sections: [],
    offsetMs: Number.isFinite(offsetMs) ? offsetMs : 0,
    tracks: [],
  };

  for (const { tick, code, numbers } of readLines(sections.get("SyncTrack") ?? [], notices)) {
    const [first = 0, power = 2] = numbers;
    if (code === "B" && first > 0) raw.tempos.push({ tick, bpm: first / 1000 });
    else if (code === "TS" && first > 0 && power <= 6) {
      raw.timeSignatures.push({ tick, top: first, bottom: 2 ** power });
    } else if (code !== "A") notices.add("damaged lines or events"); // A only helps the editor
  }
  for (const { tick, code, text: words } of readLines(sections.get("Events") ?? [], notices)) {
    const event = code === "E" ? eventText(words) : "";
    const name = sectionName(event);
    if (name !== null) raw.sections.push({ tick, name });
    else if (event === "end") notices.add("end markers");
    else if (/^(lyric|phrase_start|phrase_end)/.test(event)) notices.add("lyrics");
    else notices.add(code === "H" ? "animations and other markers" : "other events");
  }
  for (const [name, lines] of sections) {
    if (["Song", "SyncTrack", "Events"].includes(name)) continue;
    const [, level = "", suffix = ""] = name.match(/^(Easy|Medium|Hard|Expert)(.+)$/) ?? [];
    const instrument = instruments.get(suffix);
    if (!instrument) {
      notices.add(otherTracks.find(([pattern]) => pattern.test(suffix))?.[1] ?? "other tracks");
      continue;
    }
    const { notes, flips, taps, phrases } = readTrack(readLines(lines, notices), notices);
    if (!notes.size) continue;
    raw.tracks.push({
      instrument,
      difficulty: level.toLowerCase() as Difficulty,
      notes,
      phrases,
      typeAt: (tick, natural) => (taps.has(tick) ? "tap" : natural !== flips.has(tick) ? "hopo" : "strum"),
    });
  }
  const rules = {
    hopoDistance: iniHopoDistance(ini, resolution, notices) ?? Math.floor((resolution * 65) / 192),
    chordBlocksHopo: false,
    sustainCutoff: iniNumber(ini, "sustain_cutoff_threshold", notices) ?? 0,
  };
  return buildChart(raw, rules, ini, notices);
}
