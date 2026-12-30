import { findPulses } from "../../../src/audio/pulses";
import { repeatMp3, repeatOpus } from "../../audio/long-files";
import type { Block } from "../../audio/test-output";
import { pulseTimes } from "../../fixtures/audio/files";
import type { Result } from "../check-page";
import { query } from "./options";
import { followRamp, makeRamp } from "./ramp";
import { describeInterruption, devices, load, openSong, type Playing, play, until } from "./song";

export const longSeconds = Number(query.get("seconds") ?? 300);
const otherRate = Number(query.get("rate") ?? 0);
const RATE = otherRate || 48000;
const LARGEST_ERROR = 2; // Milliseconds, for 99% of the readings (N-1)
const LIMIT_MS = 1;
const SPAN = 10; // Seconds of each part that is compared

function judgeClock({ error, interruption }: Playing) {
  const result = error.result();
  const paused = interruption();
  const ms = (value = Number.NaN) => value.toFixed(2);
  return {
    isRight: !paused && result !== null && result.p99Ms <= LARGEST_ERROR,
    pause: paused ? describeInterruption(paused) : "no pause",
    line: `  Clock error: median ${ms(result?.medianMs)}, 99% below ${ms(result?.p99Ms)}, longest ${ms(result?.longestMs)} ms, ${result?.readings} readings`,
  };
}

/** Not a sample is missing. It begins silent, because Chromium switches silent outputs off after 30 seconds. */
async function checkSamples(ready: Promise<unknown>): Promise<Result> {
  await ready; // Loading keeps the page busy, and the game does that before a song begins
  const silent = longSeconds > 60 ? 45 : 0;
  const { song } = openSong([makeRamp(RATE, longSeconds, silent)]);
  const ramp = followRamp(silent * RATE, longSeconds * RATE);
  const playing = await play(song, { onBlock: ramp.onBlock });
  await until(playing, longSeconds - 0.3);
  song.close();
  const { heard, wrong } = ramp.state;
  const clock = judgeClock(playing);
  const isComplete = heard / RATE > longSeconds - silent - 1;
  return {
    passed: clock.isRight && isComplete && !wrong,
    lines: [
      `Song of ${longSeconds} s as a whole file: ${clock.pause}`,
      clock.line,
      `  Samples: ${heard} heard, ${wrong} missing or misplaced`,
    ],
  };
}

/** Eight stereo files. At another rate of the device, all of them have the most common rate, and are converted. */
async function loadLongFiles() {
  const [opus, mp3] = await Promise.all([
    repeatOpus(await load("guitar.opus"), longSeconds),
    repeatMp3(await load("bass.mp3"), longSeconds),
  ]);
  const kinds = otherRate
    ? [{ ...mp3, slot: 3 }]
    : [
        { ...opus, slot: 1 },
        { ...mp3, slot: 3 },
      ];
  return { kinds, files: kinds.flatMap(({ file }) => new Array<Blob>(8 / kinds.length).fill(file)) };
}
type LongFiles = Awaited<ReturnType<typeof loadLongFiles>>;

/** Keeps three parts of the song. The player itself counts what is late or missing in all of it. */
function createParts() {
  const parts = [0, longSeconds / 2 - SPAN / 2, longSeconds - SPAN - 1].map((from) => {
    const start = Math.max(0, Math.round(from * RATE));
    return { start, heard: [0, 1].map(() => new Float32Array(SPAN * RATE)) };
  });
  return {
    keep(place: number, channels: Block["channels"]) {
      for (const { start, heard } of parts) {
        const inPart = place - start;
        if (inPart < 0 || inPart + 128 > SPAN * RATE) continue;
        for (const [channel, samples] of heard.entries()) samples.set(channels[channel] ?? [], inPart);
      }
    },
    /** How far each sound is from its place, in milliseconds. */
    errors(kinds: LongFiles["kinds"]) {
      return parts.flatMap(({ start, heard }) => {
        return kinds.flatMap(({ slot, every }) => {
          return heard.flatMap((samples, channel) => {
            const times = timesWithin(start / RATE, every, pulseTimes(slot, channel));
            return findPulses(samples, RATE, times, 8).map((off) => Math.abs((off ?? Infinity) / RATE) * 1000);
          });
        });
      });
    },
  };
}

/** The sounds of a file that repeats, in one part of the song. */
function timesWithin(start: number, every: number, once: readonly number[]) {
  const end = Math.min(start + SPAN, longSeconds - 0.5);
  const times: number[] = [];
  for (let turn = Math.floor(start / every); turn * every < end; turn++) {
    times.push(...once.map((time) => time + turn * every - start));
  }
  return times.filter((time) => time > 0.05 && time < end - start - 0.05);
}

async function checkFiles(ready: ReturnType<typeof loadLongFiles>): Promise<Result> {
  const { kinds, files } = await ready;
  const { song, silent } = openSong(files);
  const parts = createParts();
  const asked = performance.now();
  let readyMs = 0;
  const playing = await play(song, {
    onBlock: parts.keep,
    onOutput() {
      readyMs = performance.now() - asked;
    },
  });
  await until(playing, longSeconds - 0.3);
  const { late, missing } = song.gaps;
  song.close();
  const errors = parts.errors(kinds);
  const worst = Math.max(...errors);
  const clock = judgeClock(playing);
  const { wholeFiles, rate } = playing.ready;
  const isRight = worst <= LIMIT_MS && !late && !missing && !silent.length && !wholeFiles && rate === RATE;
  return {
    passed: clock.isRight && isRight,
    lines: [
      `Song of ${longSeconds} s, eight files in pieces at ${rate} Hz: ${clock.pause}`,
      `  Ready after ${readyMs.toFixed(0)} ms, ${wholeFiles} decoded as a whole, ${silent.length} silent`,
      clock.line,
      `  Late pieces: ${late}, missing samples: ${missing}, worst position ${worst.toFixed(3)} ms of ${errors.length} sounds`,
    ],
  };
}

export function checkLongSongs() {
  devices.device.rate = RATE;
  devices.prepare(2);
  const files = loadLongFiles();
  return Promise.all([checkFiles(files), checkSamples(files)]);
}
