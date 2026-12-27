import { readChartFile } from "./chart-file";
import { readMidiFile } from "./midi-file";
import type { ReadResult } from "./result";
import type { SongIni } from "./song-ini";
import { decodeText } from "./text";

// notes.* first, then names that mark forced notes, then any other .chart (RES-003)
const preferred = [/^notes\.mid$/i, /^notes\.midi$/i, /^notes\.chart$/i, /[[(][yf][\])]\.chart$/i, /\.chart$/i];

/** Which file of a song folder is its chart. */
export function chooseChart(names: readonly string[]): string | null {
  for (const pattern of preferred) {
    const found = names.find((name) => pattern.test(name));
    if (found !== undefined) return found;
  }
  return null;
}

/** Throws a ChartError with a message for the player if the chart cannot be played. */
export function readChart(name: string, bytes: Uint8Array, ini: SongIni): ReadResult {
  return /\.chart$/i.test(name) ? readChartFile(decodeText(bytes), ini) : readMidiFile(bytes, ini);
}
