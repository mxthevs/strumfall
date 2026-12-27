import type { Notice } from "./result";
import { linesOf } from "./text";

/** Keys are in lower case. */
export type SongIni = ReadonlyMap<string, string>;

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

/** The whole number of a key, which may be followed by a comment. */
export function iniNumber(ini: SongIni, key: string, notices: Set<Notice>): number | null {
  const value = ini.get(key)?.split(/[;#]/)[0]?.trim();
  if (!value) return null;
  if (/^[+-]?\d{1,9}$/.test(value)) return Number(value);
  notices.add("an unusable value in song.ini");
  return null;
}

/** The largest distance of a natural hammer-on in ticks, if the song sets it (RES-003). */
export function iniHopoDistance(ini: SongIni, resolution: number, notices: Set<Notice>): number | null {
  const ticks = iniNumber(ini, "hopo_frequency", notices);
  if (ticks !== null && ticks > 0) return ticks;
  const eighth = ini.get("eighthnote_hopo");
  if (eighth) return Math.floor(resolution / (/^(1|true)\b/i.test(eighth) ? 2 : 3));
  const step = iniNumber(ini, "hopofreq", notices);
  if (step === null) return null;
  const divisor = [24, 16, 12, 8, 6, 4][step];
  if (divisor) return Math.floor((4 * resolution) / divisor);
  notices.add("an unusable value in song.ini");
  return null;
}
