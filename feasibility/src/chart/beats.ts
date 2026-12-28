import type { Chart } from "./chart";
import { createTempoMap } from "./tempo-map";

/** A line across the neck. */
export type Beat = { seconds: number; isBar: boolean };

/** More than ten hours at 120 BPM. Only a damaged chart reaches it, and would otherwise fill the memory. */
const most = 100_000;

/** The beats from the start of the chart to this tick. Each time signature begins a new bar. */
export function beatsOf({ resolution, tempos, timeSignatures }: Chart, lastTick: number): Beat[] {
  const map = createTempoMap(resolution, tempos);
  const beats: Beat[] = [];
  for (const [i, { tick, top, bottom }] of timeSignatures.entries()) {
    const step = (resolution * 4) / bottom;
    const end = timeSignatures[i + 1]?.tick ?? lastTick + 1;
    for (let beat = 0; tick + beat * step < end && beats.length < most; beat++) {
      beats.push({ seconds: map.at(tick + beat * step).seconds, isBar: beat % top === 0 });
    }
  }
  return beats;
}
