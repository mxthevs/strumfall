import { readChartFile, readChartValues } from "./chart-file";
import { failureOf, type ReadResult } from "./format-codes";
import { readMidiFile } from "./midi-file";
import type { SongIni } from "./song-ini";
import { decodeText } from "./text";

// notes.* first, then names that mark forced notes, then any other .chart (SPEC-006, F-3)
const PREFERRED_NAMES = [
  /^notes\.mid$/i,
  /^notes\.midi$/i,
  /^notes\.chart$/i,
  /^[^/\\]*[[(][yf][\])]\.chart$/i,
  /^[^/\\]*\.chart$/i,
];

/** Which file of a song is its chart. Files in folders below the song never are. */
export function chooseChart(names: readonly string[]): string | null {
  for (const pattern of PREFERRED_NAMES) {
    const found = names.find((name) => pattern.test(name));
    if (found !== undefined) return found;
  }
  return null;
}

const isChartFile = (name: string) => /\.chart$/i.test(name);

/** The name decides the format. */
export function readChart(name: string, bytes: Uint8Array, ini: SongIni): ReadResult {
  try {
    return isChartFile(name) ? readChartFile(decodeText(bytes), ini) : readMidiFile(bytes, ini);
  } catch (error) {
    return failureOf(error);
  }
}

/** The title, artist, and so on inside the chart itself, for songs whose song.ini lacks them. MIDI has none. */
export function readValuesInChart(name: string, bytes: Uint8Array): SongIni {
  if (!isChartFile(name)) return new Map();
  try {
    return readChartValues(decodeText(bytes));
  } catch (error) {
    failureOf(error); // Only a damaged file has no values. Whoever reads the chart learns why
    return new Map();
  }
}
