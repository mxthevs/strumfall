import type { Notices } from "./format-codes";
import { linesOf } from "./text";

/** Keys are in lower case. */
export type SongIni = ReadonlyMap<string, string>;

/** Every key that decides what a chart becomes. Saved with a song, they are enough to read its chart again. */
export const KEYS_THAT_CHANGE_CHARTS = [
  "delay",
  "eighthnote_hopo",
  "end_events",
  "hopo_frequency",
  "hopofreq",
  "multiplier_note",
  "star_power_note",
  "sustain_cutoff_threshold",
];

/** Also reads the `Name = value` lines in the [Song] section of a .chart file. */
export function readIni(text: string): SongIni {
  const values = new Map<string, string>();
  for (const line of linesOf(text)) {
    // No pattern for the whole line: on a long run of spaces, its time would grow with the square of the length
    const equals = line.indexOf("=");
    const key = line.slice(0, Math.max(0, equals)).trim().toLowerCase();
    if (key && !/[;#[]/.test(key)) values.set(key, line.slice(equals + 1).trim());
  }
  return values;
}

/** The value of a key, which may be followed by a comment. */
const iniValue = (ini: SongIni, key: string) => ini.get(key)?.split(/[;#]/)[0]?.trim() || null;

export function iniNumber(ini: SongIni, key: string, notices: Notices): number | null {
  const value = iniValue(ini, key);
  if (value === null) return null;
  if (/^[+-]?\d{1,9}$/.test(value)) return Number(value);
  notices.add("unusable-setting");
  return null;
}

/** For numbers that cannot be negative. The documentation of song.ini gives -1 the meaning of "not set". */
function iniCount(ini: SongIni, key: string, notices: Notices): number | null {
  const value = iniNumber(ini, key, notices);
  return value !== null && value >= 0 ? value : null;
}

function iniSwitch(ini: SongIni, key: string, notices: Notices): boolean {
  const value = iniValue(ini, key)?.toLowerCase() ?? "0";
  if (!["0", "1", "false", "true"].includes(value)) notices.add("unusable-setting");
  return value === "1" || value === "true";
}

/** What `hopofreq` divides a whole note by, for each of its values from 0. */
const HOPOFREQ_DIVISORS = [24, 16, 12, 8, 6, 4];

/** The largest distance of a natural hammer-on in ticks, if the song sets it (RES-003). */
export function iniHopoDistance(ini: SongIni, resolution: number, notices: Notices): number | null {
  const ticks = iniCount(ini, "hopo_frequency", notices);
  if (ticks) return ticks;
  if (iniSwitch(ini, "eighthnote_hopo", notices)) return Math.floor(resolution / 2);
  const step = iniCount(ini, "hopofreq", notices);
  if (step === null) return null;
  const divisor = HOPOFREQ_DIVISORS[step];
  if (divisor) return Math.floor((4 * resolution) / divisor);
  notices.add("unusable-setting");
  return null;
}

/** Sustains shorter than this many ticks are cut, if the song sets it. */
export const iniSustainCutoff = (ini: SongIni, notices: Notices) => {
  return iniCount(ini, "sustain_cutoff_threshold", notices);
};

/** The MIDI note that the song asks to be read as star power. Only the notes given here are possible. */
export function iniStarNote(ini: SongIni, possible: readonly number[], notices: Notices): number | null {
  for (const key of ["multiplier_note", "star_power_note"]) {
    const asked = iniCount(ini, key, notices);
    if (asked === null) continue;
    if (possible.includes(asked)) return asked;
    notices.add("unusable-setting");
  }
  return null;
}
