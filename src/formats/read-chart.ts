import { readChartFile } from "./chart-file";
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

/** The name decides the format. */
export function readChart(name: string, bytes: Uint8Array, ini: SongIni): ReadResult {
  try {
    return /\.chart$/i.test(name) ? readChartFile(decodeText(bytes), ini) : readMidiFile(bytes, ini);
  } catch (error) {
    return failureOf(error);
  }
}
