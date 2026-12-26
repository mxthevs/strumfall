export type Tempo = { tick: number; bpm: number };
export function tickToSeconds(tick: number, tempos: readonly Tempo[], resolution: number): number {
  let seconds = 0;
  tempos.forEach((tempo, i) => {
    const end = Math.min(tick, tempos[i + 1]?.tick ?? tick);
    if (end > tempo.tick) seconds += ((end - tempo.tick) / resolution) * (60 / tempo.bpm);
  });
  return seconds;
}
