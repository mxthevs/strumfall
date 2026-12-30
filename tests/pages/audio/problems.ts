// Makes every problem of the audio happen with files that hold a secret, and shows what the log says (AC-13).

import { createLog, type Numbers } from "../../../src/app/log";
import type { AudioCode } from "../../../src/audio/audio-codes";
import { AUDIO_CODES } from "../../../src/audio/audio-codes";
import type { SongSound } from "../../../src/audio/song-sound";
import { createSongSounds } from "../../../src/audio/song-sound";
import type { Result } from "../check-page";
import { devices, hideStops, load, wait } from "./song";

/** tests/smoke/audio.spec.ts looks for it. */
const SECRET = "secret-marker";

const log = createLog({ now: () => performance.now(), build: "check", browser: "check" });
const found = new Set<AudioCode>();
const add = (code: AudioCode, numbers: Numbers = {}) => {
  found.add(code);
  log.add("audio", code, numbers);
};

/** A tag with the secret in front of the sound, as in a file with a title. */
function withSecret(sound: Blob, name = SECRET) {
  const text = new TextEncoder().encode(SECRET);
  const head = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, text.length]);
  return new File([head, text, sound], `${name}.mp3`);
}
function open(files: readonly Blob[], sounds = createSongSounds()) {
  return sounds.open({
    files,
    volume: 1,
    onSilentFile: (_, code) => add(code),
    onGaps: (gaps) => add("sound-had-gaps", gaps),
  });
}
async function start(song: SongSound) {
  const ready = await song.start();
  if (typeof ready === "string") add(ready);
  else return ready;
  return null;
}
/** Plays for a moment, does this, and waits for what follows. */
async function playAnd(
  song: SongSound,
  disturb: (context: AudioContext) => Promise<unknown> | unknown,
  prepare: (context: AudioContext) => void = () => {},
) {
  const starting = start(song);
  const context = devices.current?.context;
  const ready = await starting;
  if (!ready || !context) return;
  prepare(context);
  const playback = await ready.play({
    from: 0,
    silence: 0,
    onInterrupted: ({ code, jumpMs }) => add(code, jumpMs === null ? {} : { jumpMs }),
  });
  if (!playback || typeof playback === "string") return;
  const frame = () => playback.update(performance.now()) !== null && requestAnimationFrame(frame);
  frame();
  await wait(1300); // A jump is only judged after a second
  await disturb(context);
  await wait(700);
}
/** Replaces one function until the work is done. */
async function without<T extends object, K extends keyof T>(
  target: T,
  name: K,
  instead: T[K],
  work: () => Promise<unknown>,
) {
  const original = target[name];
  target[name] = instead;
  try {
    await work();
  } finally {
    target[name] = original;
  }
}

async function makeProblems(sound: Blob) {
  const damaged = new File([SECRET], `${SECRET}.ogg`);
  const gone = Object.assign(withSecret(sound), {
    slice() {
      const fail = () => Promise.reject(new DOMException(SECRET, "NotFoundError"));
      return Object.assign(new Blob(), { arrayBuffer: fail });
    },
  });
  const good = withSecret(sound);
  const fail = () => Promise.reject(new Error(SECRET));

  await start(open([damaged]));
  await start(open([good, gone]));
  await without(globalThis, "fetch", fail, () => start(open([good])));
  await without(AudioWorklet.prototype, "addModule", fail, () => start(open([good])));
  const never = () => new Promise<void>(() => {});
  const neverRuns = function (this: AudioContext) {
    void this.suspend();
    return never();
  };
  await without(AudioContext.prototype, "resume", neverRuns, () => start(open([good])));
  const song = open([good, damaged]);
  await playAnd(song, (context) => context.suspend());
  await playAnd(song, () => navigator.mediaDevices.dispatchEvent(new Event("devicechange")));
  const loseTime = async (context: AudioContext) => {
    await context.suspend();
    await wait(100);
    await context.resume();
  };
  await playAnd(song, loseTime, hideStops);
  song.close();
  // The song begins, but its pieces come later
  const { postMessage } = Worker.prototype;
  const late = function (this: Worker, ...message: Parameters<typeof postMessage>) {
    const [{ kind }] = message as [{ kind: string }];
    if (kind === "play") setTimeout(() => postMessage.apply(this, message), 300);
    else postMessage.apply(this, message);
  };
  const slow = open([good]);
  await without(Worker.prototype, "postMessage", late as typeof postMessage, () => playAnd(slow, () => {}));
  slow.close();
}

export async function checkProblems(): Promise<Result[]> {
  devices.device.rate = null;
  devices.prepare(10);
  await makeProblems(await load("bass.mp3"));
  const missing = AUDIO_CODES.filter((code) => !found.has(code));
  const text = log.text();
  return [
    {
      passed: !missing.length && !text.includes(SECRET),
      lines: [`Problems: ${missing.length ? `never happened: ${missing.join(", ")}` : "each happened"}`, text],
    },
  ];
}
