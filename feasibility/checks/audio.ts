// Judges the game's own audio code in a real browser, and shows the result as text: SPEC-001, AC-8 to AC-10, AC-22. Automation
// presses the same buttons as a person. Options in the address: seconds=30 shortens the long song, imitate decodes as
// Safari does, and assume uses the delays of Edge and Firefox instead of measuring, which must then fail.
import { createClockError } from "../src/audio/clock-error";
import { type DecoderDelays, measureDecoderDelays } from "../src/audio/decoder-delays";
import { openOutput } from "../src/audio/output";
import { createOutputDelay } from "../src/audio/output-delay";
import type { Faults } from "../src/audio/piece-messages";
import { preparePieces } from "../src/audio/pieces";
import { countdown, type Pause, startPlayback } from "../src/audio/playback";
import { findPulses } from "../src/audio/pulses";
import { loadSound, type Sound } from "../src/audio/sound";
import { readStemInfo } from "../src/audio/stem-info";
import { decodeStem, lengthOf, type Stem } from "../src/audio/stems";
import { repeatMp3, repeatOpus, withSecondStream } from "../tests/audio/long-files";
import { audioFiles, seconds as fileSeconds, pulseTimes } from "../tests/fixtures/audio/files";
import imitatingWorker from "./imitating.worker.ts?worker&url";
import { imitateSafari } from "./safari-decoding";

const query = new URLSearchParams(location.search);
if (query.has("imitate")) {
  imitateSafari();
  const Original = Worker;
  globalThis.Worker = class extends Original {
    constructor() {
      super(imitatingWorker, { type: "module" });
    }
  };
}
const longSeconds = Number(query.get("seconds") ?? 300);
const addresses = import.meta.glob<string>("../tests/fixtures/audio/*.{ogg,opus,mp3}", {
  query: "?url",
  import: "default",
  eager: true,
});

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
type Block = { at: number; channels: Float32Array[] };
type Result = { passed: boolean; lines: string[] };

const load = async (name: string) => {
  return (await fetch(addresses[`../tests/fixtures/audio/${name}`] ?? "")).blob();
};
const infoOf = async (file: Blob) => {
  const info = await readStemInfo(file);
  if (!info) throw new Error("A file was not recognized");
  return info;
};
const wholeSound = (whole: readonly Stem[]): Sound => ({ whole, pieces: null, seconds: lengthOf(whole) });

/** Plays with the code of the game, passes on every block of the output, and draws nothing. */
async function play(
  output: ReturnType<typeof openOutput>,
  sound: Sound,
  from: number,
  onBlock: (block: Block) => void,
  eachFrame: (time: number) => void = () => {},
  lead?: number,
) {
  const { context } = output;
  if ((await output.started) === null) throw new Error("The sound output did not start");
  await context.audioWorklet.addModule(new URL("./recorder.worklet.js", import.meta.url));
  await preparePieces(context);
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
  const faults: Faults = { late: 0, missing: 0 };
  const playback = startPlayback({ context, sound, from, lead, error, delay, faults, onPause, to: through });
  const frame = () => {
    const time = playback.update(performance.now());
    if (time === null) return;
    eachFrame(time);
    requestAnimationFrame(frame);
  };
  frame();
  return { playback, error, delay, faults, paused: () => pause };
}

const pausedAt = 1.3; // Seconds. Between two sounds of every file, and in the second piece
const assumed: DecoderDelays = { untaggedMp3: 1105, vorbis: 0, mp3InPieces: 529 };
/** "mixed": all but one file in pieces, and that one can only be decoded as a whole (AC-22). */
type How = "in pieces" | "mixed" | "as whole files";

async function loadFixtures(how: How, rate: number, delays: DecoderDelays) {
  const sources = await Promise.all(
    audioFiles.map(async ({ name }) => {
      const plain = await load(name);
      const file = how === "mixed" && name === "crowd.ogg" ? withSecondStream(plain) : plain;
      return { file, info: await infoOf(file) };
    }),
  );
  if (how === "as whole files") {
    return wholeSound(await Promise.all(sources.map(({ file, info }) => decodeStem(file, info, rate, delays))));
  }
  const { sound, failures } = await loadSound({ sources, rate, delays, onFailed: () => {} });
  const expected = how === "mixed" ? 1 : 0;
  if (failures.length || sound.whole.length !== expected) {
    throw new Error(`${sound.whole.length} files were decoded as a whole, and ${failures.length} failed`);
  }
  return sound;
}

/** AC-8 and AC-22: every sound of every file is where it belongs, also when the song pauses and continues. */
async function checkPositions(how: How, rate: number): Promise<Result> {
  const outputs = [openOutput(rate), openOutput(rate)] as const;
  const delays = query.has("assume") ? assumed : await measureDecoderDelays();
  const sound = await loadFixtures(how, rate, delays);
  const heard = [0, 1].map(() => new Float32Array(fileSeconds * rate));
  const keep = (blocks: readonly Block[], startFrame: number) => {
    for (const { at, channels } of blocks) {
      const place = at - startFrame;
      if (place < 0 || place + 128 > fileSeconds * rate) continue;
      if (!channels.some((samples) => samples.some(Boolean))) continue; // The silence of the countdown
      heard.forEach((samples, channel) => {
        samples.set(channels[channel] ?? channels[0] ?? [], place);
      });
    }
  };
  const faults: number[] = [];
  let reported = 0;
  let jumps = 0;
  /** Plays up to this place, and gives the place where the song goes on. */
  const playPart = async (output: ReturnType<typeof openOutput>, paused: number, until: number) => {
    const blocks: Block[] = [];
    // As the game does: a second is played again, and its pieces must be there within half a second
    const from = Math.max(0, paused - 1);
    const lead = paused > 0 ? 0.5 : undefined;
    const part = await play(output, sound, from, (block) => blocks.push(block), undefined, lead);
    while ((part.playback.update(performance.now()) ?? Number.POSITIVE_INFINITY) < until) await wait(5);
    reported ||= (output.context.outputLatency || 0) * 1000;
    if (part.paused()) jumps++;
    else part.playback.pause("the player");
    keep(blocks, part.playback.startFrame);
    faults.push(part.faults.late + part.faults.missing);
    return Math.max(paused, part.paused()?.at ?? 0);
  };
  const at = await playPart(outputs[0], 0, pausedAt);
  // On a busy computer, the clock of the output can really jump, and the song pauses by itself. Its sounds must still
  // be in their places when it goes on. The other checks judge the pauses
  let place = await playPart(outputs[1], at, fileSeconds + 0.5);
  while (place < fileSeconds && jumps < 10) place = await playPart(openOutput(rate), place, fileSeconds + 0.5);
  sound.pieces?.close();
  let passed = faults.every((count) => count === 0);
  const lines = audioFiles.map(({ name, channels }, slot) => {
    const found = heard.flatMap((samples, channel) => {
      return findPulses(samples, rate, pulseTimes(slot, channels === 1 ? 0 : channel), 8);
    });
    const errors = found.map((late) => (late === null ? Infinity : Math.abs(late / rate) * 1000));
    const worst = Math.max(...errors);
    if (worst > 1) passed = false;
    return `  ${name}: worst ${worst.toFixed(3)} ms of ${found.length} sounds`;
  });
  const { untaggedMp3, vorbis, mp3InPieces } = delays;
  const measured = `  Delays used: MP3 ${untaggedMp3} and ${mp3InPieces} in pieces, Vorbis ${vorbis} samples`;
  const pause = `  Paused at ${at.toFixed(3)} s and continued. Pauses because the clock jumped: ${jumps}. Late or missing: ${faults.join(" and ")}`;
  const title = `Positions at ${rate} Hz, ${how}`;
  return { passed, lines: [title, measured, `  Reported output delay: ${reported.toFixed(1)} ms`, pause, ...lines] };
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
  const sound = wholeSound([makeRamp(before.context.sampleRate, 30)]);
  const { context } = before;
  context.addEventListener("statechange", (event) => {
    if (context.state !== "closed") event.stopImmediatePropagation();
  });
  let heard = { time: 0, now: 0 };
  const start = await play(
    before,
    sound,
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
  const again = await play(after, sound, pause.at, ramp.onBlock);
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
    wholeSound([makeRamp(output.context.sampleRate, 4 * phase)]),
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
async function checkClock(output: ReturnType<typeof openOutput>, loaded: Promise<unknown>): Promise<Result> {
  await loaded; // Loading keeps the page busy, and the game does that before a song begins
  const rate = output.context.sampleRate;
  const ramp = followRamp();
  const silent = longSeconds > 60 ? 45 : 0;
  const { playback, error, delay, paused } = await play(
    output,
    wholeSound([makeRamp(rate, longSeconds, silent)]),
    0,
    ramp.onBlock,
  );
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

/** Eight stereo files, half of them converted to the rate of the output. */
async function loadLongPieces(rate: number) {
  const [opus, mp3] = await Promise.all([
    repeatOpus(await load("guitar.opus"), longSeconds),
    repeatMp3(await load("bass.mp3"), longSeconds),
  ]);
  const kinds = [
    { ...opus, slot: 1, info: await infoOf(opus.file) },
    { ...mp3, slot: 3, info: await infoOf(mp3.file) },
  ];
  const sources = kinds.flatMap(({ file, info }) => {
    return new Array<{ file: Blob; info: typeof info }>(4).fill({ file, info });
  });
  const asked = performance.now();
  const delays = await measureDecoderDelays();
  const failed = { count: 0 };
  const { sound } = await loadSound({ sources, rate, delays, onFailed: () => failed.count++ });
  return { sound, kinds, failed, readyMs: performance.now() - asked };
}

/** AC-9 and AC-22, over a long song. */
async function checkLongPieces(
  output: ReturnType<typeof openOutput>,
  loaded: ReturnType<typeof loadLongPieces>,
): Promise<Result> {
  const rate = output.context.sampleRate;
  const { sound, kinds, failed, readyMs } = await loaded;
  // Three parts of the song are compared. The player itself counts what is late or missing in all of it
  const span = 10;
  const parts = [0, longSeconds / 2 - span / 2, longSeconds - span - 1].map((from) => {
    const start = Math.max(0, Math.round(from * rate));
    return { start, channels: [0, 1].map(() => new Float32Array(span * rate)) };
  });
  const long = await play(output, sound, 0, ({ at, channels }) => {
    const place = at - long.playback.startFrame;
    for (const part of parts) {
      const inPart = place - part.start;
      if (inPart < 0 || inPart + 128 > span * rate) continue;
      part.channels.forEach((samples, channel) => {
        samples.set(channels[channel] ?? [], inPart);
      });
    }
  });
  const { playback, error, faults, paused } = long;
  const end = performance.now() + (countdown + longSeconds - 0.5) * 1000;
  while (!paused() && performance.now() < end) await wait(100);
  playback.stop();
  sound.pieces?.close();
  const errors = parts.flatMap(({ start, channels }) => {
    return kinds.flatMap(({ slot, every }) => {
      return channels.flatMap((samples, channel) => {
        const times: number[] = [];
        for (let turn = Math.floor(start / rate / every); turn * every < start / rate + span; turn++) {
          times.push(...pulseTimes(slot, channel).map((time) => time + turn * every - start / rate));
        }
        const inside = times.filter((time) => time > 0.05 && time < span - 0.05);
        return findPulses(samples, rate, inside, 8).map((late) => {
          return late === null ? Infinity : Math.abs(late / rate) * 1000;
        });
      });
    });
  });
  const worst = Math.max(...errors);
  const result = error.result();
  const pause = paused();
  const isWhole = sound.whole.length > 0;
  const isRight = worst <= 1 && !faults.late && !faults.missing && !failed.count && !isWhole;
  return {
    passed: !pause && isRight && result !== null && result.p99Ms <= 2,
    lines: [
      `Song of ${longSeconds} s, eight files in pieces: ${pause ? `paused at ${pause.at.toFixed(1)} s, because ${pause.cause} by ${pause.jumpMs} ms` : "no pause"}`,
      `  Ready after ${readyMs.toFixed(0)} ms, ${sound.whole.length} decoded as a whole, ${failed.count} failed later`,
      `  Clock error: median ${result?.medianMs.toFixed(2)}, 99% below ${result?.p99Ms.toFixed(2)}, longest ${result?.longestMs.toFixed(2)} ms`,
      `  Late pieces: ${faults.late}, missing samples: ${faults.missing}, worst position ${worst.toFixed(3)} ms of ${errors.length} sounds`,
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
  [
    "1. Positions",
    () => {
      return Promise.all([
        checkPositions("mixed", 44100),
        checkPositions("in pieces", 48000),
        checkPositions("as whole files", 44100),
      ]);
    },
  ],
  [
    "2. Interruptions",
    () => Promise.all([60, 120].map((gap) => checkLoss(gap, [openOutput(48000), openOutput(48000)]))),
  ],
  ["3. Busy page", async () => [await checkBusy(openOutput(48000))]],
  [
    `4. Long song (${Math.ceil(longSeconds / 60)} min)`,
    () => {
      const outputs = [openOutput(48000), openOutput(48000)] as const;
      const loaded = loadLongPieces(48000);
      return Promise.all([checkClock(outputs[0], loaded), checkLongPieces(outputs[1], loaded)]);
    },
  ],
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
