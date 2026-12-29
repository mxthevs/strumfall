// Used by the tests and by scripts/make-audio.mjs, so it must run in Node.js.
import { PULSE_SECONDS, pulseAt } from "../../src/audio/pulses.ts";

/** Pulses over a quiet hum. */
export function makePulses(rate: number, seconds: number, times: readonly number[], humHz = 220): Float32Array {
  const samples = Float32Array.from({ length: seconds * rate }, (_, i) => {
    return 0.02 * Math.sin((2 * Math.PI * humHz * i) / rate);
  });
  for (const time of times) {
    const first = Math.ceil(time * rate);
    const last = Math.min(samples.length, first + Math.ceil(PULSE_SECONDS * rate));
    for (let i = first; i < last; i++) samples[i] = (samples[i] ?? 0) + pulseAt(i / rate - time);
  }
  return samples;
}
