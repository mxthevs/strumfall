// A sound in which every sample states its own place, so that a missing or misplaced one is noticed. It is far too quiet
// to hear.

import type { Block } from "../../audio/test-output";
import { makeWav } from "../../audio/wav";

const PERIOD = 2 ** 20; // Samples until it repeats
const UNIT = 2 ** -27; // Fine enough to be quiet, and coarse enough to stay exact beside the sound of the open output

export function makeRamp(rate: number, seconds: number, silent = 0) {
  const samples = new Float32Array(Math.round(seconds * rate));
  for (let i = Math.round(silent * rate); i < samples.length; i++) samples[i] = ((i % PERIOD) + 1) * UNIT;
  return makeWav(rate, [samples]);
}

/** Follows a ramp from this sample to that one, and counts what is not where it belongs. */
export function followRamp(first: number, last: number) {
  let base: number | null = null; // What an open output always plays, heard before the song begins
  let next: number | null = null;
  const state = { heard: 0, wrong: 0 };
  const onBlock = (place: number, [samples]: Block["channels"]) => {
    for (const [i, sample] of (samples ?? []).entries()) {
      base ??= sample;
      const at = place + i;
      if (at < first || at >= last) continue;
      if (next !== null && at !== next) state.wrong += Math.abs(at - next); // The recorder itself missed some
      next = at + 1;
      state.heard++;
      if (Math.round((sample - base) / UNIT) !== (at % PERIOD) + 1) state.wrong++;
    }
  };
  return { state, onBlock };
}
