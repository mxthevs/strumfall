// Judges the game's own audio code in a real browser, and shows the result as text: SPEC-001, AC-8 to AC-10. Automation
// presses the same buttons as a person. Options in the address: seconds=30 shortens the long song, imitate decodes as
// Safari does, and assume uses the delays of Edge and Firefox instead of measuring, which must then fail.
import { createClockError } from "../src/audio/clock-error";
import { measureDecoderDelays } from "../src/audio/decoder-delays";
import { openOutput } from "../src/audio/output";
import { createOutputDelay } from "../src/audio/output-delay";
import { countdown, type Pause, startPlayback } from "../src/audio/playback";
import { findPulses } from "../src/audio/pulses";
import { readStemInfo } from "../src/audio/stem-info";
import { decodeStem, type Stem } from "../src/audio/stems";
import { audioFiles, seconds as fileSeconds, pulseTimes } from "../tests/fixtures/audio/files";
import { imitateSafari } from "./safari-decoding";

const query = new URLSearchParams(location.search);
if (query.has("imitate")) imitateSafari();
const longSeconds = Number(query.get("seconds") ?? 300);
const addresses = import.meta.glob<string>("../tests/fixtures/audio/*.{ogg,opus,mp3}", {
  query: "?url",
  import: "default",
  eager: true,
});

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
type Block = { at: number; channels: Float32Array[] };
type Result = { passed: boolean; lines: string[] };

/** Plays with the code of the game, passes on every block of the output, and draws nothing. */
async function play(
  output: ReturnType<typeof openOutput>,
  stems: readonly Stem[],
  from: number,
  onBlock: (block: Block) => void,
  eachFrame: (time: number) => void = () => {},
) {
  const { context } = output;
  if ((await output.started) === null) throw new Error("The sound output did not start");
  await context.audioWorklet.addModule(new URL("./recorder.worklet.js", import.meta.url));
  const recorder = new AudioWorkletNode(context, "recorder", { numberOfOutputs: 0 });
  recorder.port.onmessage = ({ data }: MessageEvent<Block>) => onBlock(data);
  const through = new GainNode(context);
  through.connect(recorder);
  through.connect(new GainNode(context, { gain: 0.05 })).connect(context.destination);
  const error = createClockError();
  const delay = createOutputDelay();
  let pause: (Pause & { now: number }) | null = null;
  const onPause = (happened: Pause) => {
    pause = { ...happened, now: performance.now() };
  };
  const playback = startPlayback({ context, stems, from, error, delay, onPause, to: through });
  const frame = () => {
    const time = playback.update(performance.now());
    if (time === null) return;
    eachFrame(time);
    requestAnimationFrame(frame);
  };
  frame();
  return { playback, error, delay, paused: () => pause };
}

/** AC-8: every sound of every kind of file is where it belongs, at one output rate. */
async function checkPositions(rate: number, output: ReturnType<typeof openOutput>): Promise<Result> {
  const delays = query.has("assume") ? { untaggedMp3: 1105, vorbis: 0 } : await measureDecoderDelays();
  const stems = await Promise.all(
    audioFiles.map(async ({ name }) => {
      const file = await (await fetch(addresses[`../tests/fixtures/audio/${name}`] ?? "")).blob();
      const info = await readStemInfo(file);
      if (!info) throw new Error(`${name} was not recognized`);
      return decodeStem(file, info, rate, delays);
    }),
  );
  const heard = [0, 1].map(() => new Float32Array(fileSeconds * rate));
  const blocks: Block[] = [];
  const { playback } = await play(output, stems, 0, (block) => blocks.push(block));
  await wait((countdown + fileSeconds + 0.5) * 1000);
  const reported = `${((output.context.outputLatency || 0) * 1000).toFixed(1)} ms`;
  playback.stop();
  for (const { at, channels } of blocks) {
    const place = at - playback.startFrame;
    if (place < 0 || place + 128 > fileSeconds * rate) continue;
    heard.forEach((samples, channel) => {
      samples.set(channels[channel] ?? channels[0] ?? [], place);
    });
  }
  let passed = true;
  const lines = audioFiles.map(({ name, channels }, slot) => {
    const found = heard.flatMap((samples, channel) => {
      return findPulses(samples, rate, pulseTimes(slot, channels === 1 ? 0 : channel), 8);
    });
    const errors = found.map((late) => (late === null ? Infinity : Math.abs(late / rate) * 1000));
    const worst = Math.max(...errors);
    if (worst > 1) passed = false;
    return `  ${name}: worst ${worst.toFixed(3)} ms of ${found.length} sounds`;
  });
  const measured = `  Delays used: MP3 ${delays.untaggedMp3}, Vorbis ${delays.vorbis} samples`;
  return { passed, lines: [`Positions at ${rate} Hz`, measured, `  Reported output delay: ${reported}`, ...lines] };
}

// Each sample states its own place, exactly, so that a missing one is noticed. It is far too quiet to hear
const unit = 2 ** -30;
function makeRamp(rate: number, seconds: number, silent = 0): Stem {
  const buffer = new AudioBuffer({ sampleRate: rate, length: Math.round(seconds * rate) });
  const samples = buffer.getChannelData(0);
  for (let i = Math.round(silent * rate); i < samples.length; i++) samples[i] = (i + 1) * unit;
  return { buffer, late: 0 };
}
/** Follows a ramp, and counts the samples that are not where they belong. */
function followRamp() {
  let first: number | null = null;
  let next: number | null = null;
  const state = { first: () => first, heard: 0, wrong: 0 };
  const onBlock = ({ channels: [samples] }: Block) => {
    for (const sample of samples ?? []) {
      if (!sample) {
        if (next !== null) state.wrong++;
        continue;
      }
      const place = Math.round(sample / unit) - 1;
      first ??= place;
      if (next !== null && place !== next) state.wrong++;
      next = place + 1;
      state.heard++;
    }
  };
  return { state, onBlock };
}

/** AC-10: the output really loses time. No event may help, because real devices send none (SPK-020). */
async function checkLoss(gapMs: number, outputs: ReturnType<typeof openOutput>[]): Promise<Result> {
  const [before, after] = outputs;
  if (!before || !after) throw new Error("An output is missing");
  const stems = [makeRamp(before.context.sampleRate, 30)];
  const { context } = before;
  context.addEventListener("statechange", (event) => {
    if (context.state !== "closed") event.stopImmediatePropagation();
  });
  let heard = { time: 0, now: 0 };
  const start = await play(
    before,
    stems,
    10,
    () => {},
    (time) => {
      heard = { time, now: performance.now() };
    },
  );
  await wait((countdown + 2) * 1000);
  const lostAt = performance.now();
  const heardBefore = heard;
  await context.suspend();
  await wait(gapMs);
  await context.resume();
  while (!start.paused() && performance.now() - lostAt < 3000) await wait(5);
  const pause = start.paused();
  start.playback.stop();
  if (!pause) return { passed: false, lines: [`Output stopped for ${gapMs} ms: not noticed`] };
  const took = pause.now - lostAt;
  // The sound went on for this long, less what was lost
  const expected = heardBefore.time + (pause.now - heardBefore.now + (pause.jumpMs ?? 0)) / 1000;
  const ramp = followRamp();
  const again = await play(after, stems, pause.at, ramp.onBlock);
  await wait((countdown + 0.5) * 1000);
  again.playback.stop();
  const continued = (ramp.state.first() ?? Infinity) / after.context.sampleRate;
  const position = Math.max(Math.abs(continued - pause.at), Math.abs(pause.at - expected)) * 1000;
  const lost = -(pause.jumpMs ?? 0);
  if (lost < 18) return { passed: false, lines: [`Output stopped for ${gapMs} ms: only ${lost} ms were lost`] };
  const passed = pause.cause === "the audio clock jumped" && took < 1000 && position <= 10 && !ramp.state.wrong;
  const how = `paused after ${took.toFixed(0)} ms, because ${pause.cause} by ${pause.jumpMs?.toFixed(1)} ms`;
  return { passed, lines: [`Output stopped for ${gapMs} ms: ${how}, position off by ${position.toFixed(1)} ms`] };
}

/** AC-10: busy frames without a changed device do not pause the song. */
async function checkBusy(output: ReturnType<typeof openOutput>): Promise<Result> {
  const block = (ms: number) => {
    const end = performance.now() + ms;
    while (performance.now() < end);
  };
  const phase = 8;
  const { context } = output;
  // Stays open after a pause, to tell a real loss of sound from a clock that only answered late
  const close = context.close.bind(context);
  context.close = async () => {
    await wait(1500);
    await close();
  };
  const readings: { now: number; ahead: number }[] = [];
  const reading = setInterval(() => {
    const now = performance.now();
    readings.push({ now, ahead: context.currentTime * 1000 - now });
  }, 5);
  // A reading can be too old but never too new
  const ahead = (from: number, to: number) => {
    return Math.max(...readings.filter(({ now }) => now >= from && now < to).map((each) => each.ahead));
  };
  let frames = 0;
  let nextLong = 0;
  const { playback, paused } = await play(
    output,
    [makeRamp(output.context.sampleRate, 4 * phase)],
    0,
    () => {},
    (time) => {
      frames++;
      if (time < 0) return;
      if (time < phase) block(10);
      else if (time < 2 * phase) block(frames % 30 ? 0 : 35);
      else if (time > nextLong) {
        nextLong = time + 1;
        block(150);
      }
    },
  );
  const end = performance.now() + (countdown + 3 * phase) * 1000;
  while (!paused() && performance.now() < end) await wait(50);
  const pause = paused();
  let what = "no pause";
  if (pause) {
    await wait(1000);
    const lost = ahead(pause.now - 1200, pause.now - 700) - ahead(pause.now + 500, Infinity);
    what =
      `paused at ${pause.at.toFixed(1)} s, because ${pause.cause} by ${pause.jumpMs?.toFixed(1)} ms. ` +
      `One second later the clock was ${lost.toFixed(1)} ms behind`;
  }
  clearInterval(reading);
  playback.stop();
  return { passed: !pause, lines: [`Busy frames for ${3 * phase} s: ${what}`] };
}

/** AC-9: N-3 and N-4 over a long song. It begins silent, because Chromium switches silent outputs off after 30 s. */
async function checkClock(output: ReturnType<typeof openOutput>): Promise<Result> {
  const rate = output.context.sampleRate;
  const ramp = followRamp();
  const silent = longSeconds > 60 ? 45 : 0;
  const stems = [makeRamp(rate, longSeconds, silent)];
  const { playback, error, delay, paused } = await play(output, stems, 0, ramp.onBlock);
  const end = performance.now() + (countdown + longSeconds - 0.5) * 1000;
  while (!paused() && performance.now() < end) await wait(100);
  playback.stop();
  const { state } = ramp;
  const result = error.result();
  const pause = paused();
  const complete = state.heard / rate > longSeconds - silent - 1;
  const passed = !pause && complete && !state.wrong && result !== null && result.p99Ms <= 2;
  return {
    passed,
    lines: [
      `Song of ${longSeconds} s: ${pause ? `paused at ${pause.at.toFixed(1)} s, because ${pause.cause} by ${pause.jumpMs} ms` : "no pause"}`,
      `  Clock error: median ${result?.medianMs.toFixed(2)}, 99% below ${result?.p99Ms.toFixed(2)}, longest ${result?.longestMs.toFixed(2)} ms, ${result?.readings} readings`,
      `  Samples: ${state.heard} heard, ${state.wrong} missing or misplaced`,
      `  Output delay: ${JSON.stringify(delay.facts)}`,
    ],
  };
}

const status = document.querySelector("[role=status]");
const report = document.querySelector("pre");
const buttons = document.getElementById("buttons");
if (!status || !report || !buttons) throw new Error("The page is incomplete");
report.textContent = `${navigator.userAgent}\n`;

// The outputs are opened directly on the click, or Safari stays silent
const checks: [name: string, run: () => Promise<Result[]>][] = [
  ["1. Positions", () => Promise.all([44100, 48000].map((rate) => checkPositions(rate, openOutput(rate))))],
  [
    "2. Interruptions",
    () => Promise.all([60, 120].map((gap) => checkLoss(gap, [openOutput(48000), openOutput(48000)]))),
  ],
  ["3. Busy page", async () => [await checkBusy(openOutput(48000))]],
  [`4. Long song (${Math.ceil(longSeconds / 60)} min)`, async () => [await checkClock(openOutput(48000))]],
];
for (const [name, run] of checks) {
  const button = document.createElement("button");
  button.textContent = name;
  button.addEventListener("click", async () => {
    const running = run();
    status.textContent = `Running: ${name}`;
    for (const each of buttons.querySelectorAll("button")) each.disabled = true;
    try {
      for (const { passed, lines } of await running) report.append(`${passed ? "pass" : "FAIL"} ${lines.join("\n")}\n`);
    } catch (error) {
      report.append(`FAIL ${name}: ${error}\n`);
    }
    for (const each of buttons.querySelectorAll("button")) each.disabled = false;
    status.textContent = `Finished: ${name}`;
  });
  buttons.append(button);
}
