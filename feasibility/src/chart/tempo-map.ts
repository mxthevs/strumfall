import type { Position } from "../../../src/chart/chart";

export type TempoChange = { tick: number; bpm: number };

/** Needs at least one tempo, in order of ticks and with the first at tick 0. Of several at one tick, the last counts. */
export function createTempoMap(resolution: number, changes: readonly TempoChange[]) {
  const tempos: (Position & { bpm: number })[] = [];
  const secondsFrom = (tempo: Position & { bpm: number }, tick: number) => {
    return tempo.seconds + ((tick - tempo.tick) * 60) / (resolution * tempo.bpm);
  };
  for (const { tick, bpm } of changes) {
    const last = tempos.at(-1);
    if (last?.tick === tick) last.bpm = bpm;
    else tempos.push({ tick, bpm, seconds: last ? secondsFrom(last, tick) : 0 });
  }
  const [first] = tempos;
  if (first?.tick !== 0) throw new Error("A tempo map starts at tick 0");

  return {
    tempos,
    at(tick: number): Position {
      let low = 0;
      let high = tempos.length - 1;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if ((tempos[middle] ?? first).tick <= tick) low = middle;
        else high = middle - 1;
      }
      return { tick, seconds: secondsFrom(tempos[low] ?? first, tick) };
    },
  };
}
