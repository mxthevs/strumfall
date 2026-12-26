import { type Tempo, tickToSeconds } from "../chart/tempo";
export const isHit = (pressed: number, tick: number, tempos: readonly Tempo[]) =>
  Math.abs(pressed - tickToSeconds(tick, tempos, 192)) <= 0.07;
