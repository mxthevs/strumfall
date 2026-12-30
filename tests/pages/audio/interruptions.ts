import type { Result } from "../check-page";
import { followRamp, makeRamp } from "./ramp";
import { describeInterruption, devices, hideStops, openSong, play, until, wait } from "./song";

const RATE = 48000;
const SMALLEST_LOSS = 18; // Milliseconds. Every changed device cost at least this (SPK-020)
const LONGEST_REACTION = 1000;
const MOST_OFF = 10;
const DEVICE_WAIT = 30; // Seconds to change it

/** The output really loses time. No event may help, because real devices often send none (SPK-020). */
async function checkLoss(gapMs: number): Promise<Result> {
  const { song } = openSong([makeRamp(RATE, 20)]);
  let heard = { time: 0, now: 0 };
  const before = await play(song, {
    from: 5,
    onOutput: ({ context }) => hideStops(context),
    onFrame(time) {
      heard = { time, now: performance.now() };
    },
  });
  try {
    await until(before, 7);
    const lostAt = performance.now();
    const last = heard;
    await before.output.context.suspend();
    await wait(gapMs);
    await before.output.context.resume();
    while (!before.interruption() && performance.now() - lostAt < 3000) await wait(5);
    const interruption = before.interruption();
    if (!interruption) return { passed: false, lines: [`Output stopped for ${gapMs} ms: not noticed`] };
    const { code, at, now } = interruption;
    const jumpMs = interruption.jumpMs ?? 0;
    // The sound went on for this long, less what was lost
    const expected = last.time + (now - last.now + jumpMs) / 1000;
    const off = Math.abs(at - expected) * 1000;
    const ramp = followRamp(Math.round(at * RATE), 20 * RATE);
    const after = await play(song, { from: at, onBlock: ramp.onBlock });
    await until(after, at + 0.5);
    const isSmooth = ramp.state.heard > 0 && !ramp.state.wrong;
    const took = now - lostAt;
    const isNoticed = code === "clock-jumped" && -jumpMs >= SMALLEST_LOSS && took < LONGEST_REACTION;
    const how = `${describeInterruption(interruption)}, after ${took.toFixed(0)} ms`;
    return {
      passed: isNoticed && off <= MOST_OFF && isSmooth,
      lines: [`Output stopped for ${gapMs} ms: ${how}, position off by ${off.toFixed(1)} ms`],
    };
  } finally {
    song.close();
  }
}

export function checkLosses() {
  devices.device.rate = RATE;
  devices.prepare(4);
  return Promise.all([60, 120].map(checkLoss));
}

const block = (ms: number) => {
  const end = performance.now() + ms;
  while (performance.now() < end);
};

/** Three kinds of busy frames, one after the other. */
function createBusyFrames(phase: number) {
  let frames = 0;
  let nextLong = 0;
  return (time: number) => {
    frames++;
    if (time < 0) return;
    if (time < phase) block(10);
    else if (time < 2 * phase) block(frames % 30 ? 0 : 35);
    else if (time > nextLong) {
      nextLong = time + 1;
      block(150);
    }
  };
}

/** Tells a real loss of sound from a clock that only answered late. The output stays open after a pause for this. */
function watchClock(context: AudioContext) {
  const close = context.close.bind(context);
  context.close = async () => {
    await wait(1500);
    await close();
  };
  const readings: { now: number; ahead: number }[] = [];
  const timer = setInterval(() => {
    const now = performance.now();
    readings.push({ now, ahead: context.currentTime * 1000 - now });
  }, 5);
  // A reading can be too old but never too new
  const ahead = (from: number, to: number) => {
    return Math.max(...readings.filter(({ now }) => now >= from && now < to).map((each) => each.ahead));
  };
  return {
    lostAround: (now: number) => ahead(now - 1200, now - 700) - ahead(now + 500, Infinity),
    stop: () => clearInterval(timer),
  };
}

/** Busy frames without a changed device do not pause the song (AC-7). */
export async function checkBusyPage(): Promise<Result[]> {
  devices.device.rate = RATE;
  devices.prepare(1);
  const phase = 8; // Seconds
  const { song } = openSong([makeRamp(RATE, 4 * phase)]);
  let clock: ReturnType<typeof watchClock> | null = null;
  const playing = await play(song, {
    onOutput({ context }) {
      clock = watchClock(context);
    },
    onFrame: createBusyFrames(phase),
  });
  const watched = clock as ReturnType<typeof watchClock> | null;
  await until(playing, 3 * phase);
  const interruption = playing.interruption();
  let what = "no pause";
  if (interruption) {
    await wait(1000);
    const lost = watched?.lostAround(interruption.now) ?? 0;
    what = `${describeInterruption(interruption)}. One second later the clock was ${lost.toFixed(1)} ms behind`;
  }
  watched?.stop();
  song.close();
  return [{ passed: !interruption, lines: [`Busy frames for ${3 * phase} s: ${what}`] }];
}

/** For a person, who pulls out headphones or connects them while a quiet tone plays (AC-7). */
export async function checkRealDevice(): Promise<Result[]> {
  devices.device.rate = null;
  devices.prepare(1);
  const { song } = openSong([makeRamp(RATE, DEVICE_WAIT + 5)]);
  const playing = await play(song);
  await until(playing, DEVICE_WAIT);
  const interruption = playing.interruption();
  song.close();
  const what = interruption ? describeInterruption(interruption) : `no pause within ${DEVICE_WAIT} s`;
  return [{ passed: interruption !== null, lines: [`Changed device: ${what}`] }];
}
