// What a song says about itself for the song list, and what does not change how it plays (SPEC-008, F-9 and F-29).
import type { Instrument } from "../chart/chart";
import { iniNumber, type SongIni } from "../formats/song-ini";
import { INSTRUMENTS, type PreviewTimes, type SongFacts } from "./song";

const INTENSITY_KEYS: Readonly<Record<Instrument, string>> = {
  lead: "diff_guitar",
  coop: "diff_guitar_coop",
  rhythm: "diff_rhythm",
  bass: "diff_bass",
};
export const HIGHEST_INTENSITY = 6;

/** Null for a missing or unreadable value, and for -1, which means "not set". These values deserve no notice. */
const countIn = (values: SongIni, key: string) => {
  const value = iniNumber(values, key, new Set());
  return value !== null && value >= 0 ? value : null;
};

export function readIntensities(values: SongIni): SongFacts["intensities"] {
  const intensities: Partial<Record<Instrument, number>> = {};
  for (const instrument of INSTRUMENTS) {
    const value = countIn(values, INTENSITY_KEYS[instrument]);
    if (value !== null) intensities[instrument] = Math.min(value, HIGHEST_INTENSITY);
  }
  return intensities;
}

/** A .chart holds seconds, with a point. Zero means "not set" there, because editors always write the value. */
const secondsIn = (values: SongIni, key: string) => {
  const seconds = Number(values.get(key));
  return seconds > 0 && Number.isFinite(seconds) ? Math.round(seconds * 1000) : null;
};

/** From song.ini, and otherwise from the chart. */
export function readPreviewTimes(values: SongIni, inChart: SongIni): PreviewTimes {
  const written = { start: countIn(values, "preview_start_time"), end: countIn(values, "preview_end_time") || null };
  if (written.start !== null || written.end !== null) return written;
  return { start: secondsIn(inChart, "previewstart"), end: secondsIn(inChart, "previewend") };
}
