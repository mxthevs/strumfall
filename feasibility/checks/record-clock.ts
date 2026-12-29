// Records the raw audio clock at the rate of most songs and at the rate of the computer's own output, to see why the
// song clock is less exact in some browsers (SPEC-001, N-3). It plays nothing that can be heard.
import { closeOutput, openOutput } from "../../src/audio/output";

const tenths = (ms: number) => Math.round(ms * 10);

/** Every reading is five numbers in tenths of a millisecond, since the start or against the clock of the page. */
async function recordAt(context: AudioContext, seconds: number) {
  const readings: number[][] = [];
  const begin = performance.now();
  while (performance.now() - begin < seconds * 1000) {
    await new Promise((done) => requestAnimationFrame(done));
    const now = performance.now();
    const audio = context.currentTime * 1000;
    const stamp = context.getOutputTimestamp();
    const heard = (stamp.contextTime ?? 0) * 1000 - (stamp.performanceTime ?? 0);
    const age = now - (stamp.performanceTime ?? 0);
    readings.push([now - begin, audio - now, heard, age, context.outputLatency * 1000].map(tenths));
  }
  return { rate: context.sampleRate, baseLatency: context.baseLatency, readings };
}

/** Must run first in the click. Null if the browser does not start the sound. */
export async function recordClock(secondsEach: number) {
  const own = new AudioContext();
  const ownRate = own.sampleRate;
  void own.close();
  const first = openOutput(44100);
  const second = openOutput(ownRate);
  const started = await Promise.all([first.started, second.started]);
  if (started.includes(false)) {
    for (const { context } of [first, second]) closeOutput(context);
    return null;
  }
  await second.context.suspend(); // One at a time, as in the game
  const runs = [];
  for (const { context } of [first, second]) {
    await context.resume();
    await new Promise((done) => setTimeout(done, 1500));
    runs.push(await recordAt(context, secondsEach));
    closeOutput(context);
  }
  return JSON.stringify({ browser: navigator.userAgent, ownRate, runs });
}
