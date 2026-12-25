// Small stand-in for a gameplay rule: turns chart ticks into seconds.
export interface Tempo { tick: number; bpm: number }
export function tickToSeconds(tick: number, tempos: Tempo[], resolution: number): number {
  let seconds = 0;
  for (let i = 0; i < tempos.length && tempos[i].tick < tick; i += 1) {
    const end = Math.min(tick, tempos[i + 1]?.tick ?? tick);
    seconds += ((end - tempos[i].tick) / resolution) * (60 / tempos[i].bpm);
  }
  return seconds;
}
