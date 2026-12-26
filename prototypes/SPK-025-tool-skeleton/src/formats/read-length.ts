import { type Tempo, tickToSeconds } from "../chart/tempo";
// Stands in for an adapter: takes bytes, never files
export function readLength(bytes: Uint8Array): number {
  const text = new TextDecoder().decode(bytes);
  const tempos: Tempo[] = [...text.matchAll(/^(\d+) = B (\d+)$/gm)].map(([, tick, bpm]) => ({
    tick: Number(tick),
    bpm: Number(bpm) / 1000,
  }));
  const last = Math.max(0, ...[...text.matchAll(/^(\d+) = N/gm)].map(([, tick]) => Number(tick)));
  return tickToSeconds(last, tempos, 192);
}
