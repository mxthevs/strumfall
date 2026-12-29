// The sound of a song as the game uses it, with real decoders and a real output (SPEC-003).
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { Interruption, Playback } from "../../src/audio/playback";
import { findPulses } from "../../src/audio/pulses";
import { createSongSounds, type ReadySong, type SongSound } from "../../src/audio/song-sound";
import { pulseTimes } from "../fixtures/audio/files";
import { replaceOutputs } from "./test-output";
import { makeWav } from "./wav";

const addresses = import.meta.glob<string>("../fixtures/audio/*.{ogg,opus,mp3}", {
  query: "?url",
  import: "default",
  eager: true,
});
const load = async (name: string) => (await fetch(addresses[`../fixtures/audio/${name}`] ?? "")).blob();
const damaged = new Blob(["not a sound"]);

beforeAll(async () => {
  // The browser starts sound only after a click
  const button = document.createElement("button");
  document.body.append(button);
  await userEvent.click(button);
  button.remove();
});
const cleanUp: (() => void)[] = [];
afterEach(() => {
  for (const each of cleanUp.splice(0).reverse()) each();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function useTestOutputs() {
  const devices = replaceOutputs();
  cleanUp.push(devices.restore);
  return devices;
}
function open(files: readonly Blob[], sounds = createSongSounds()) {
  const silent: { file: number; code: string }[] = [];
  const onGaps = vi.fn();
  const song = sounds.open({ files, volume: 1, onSilentFile: (file, code) => silent.push({ file, code }), onGaps });
  cleanUp.push(song.close);
  return { song, silent, onGaps };
}
async function start(song: SongSound): Promise<ReadySong> {
  const ready = await song.start();
  if (!ready || typeof ready === "string") throw new Error(`The song did not start: ${ready}`);
  return ready;
}
async function play(ready: ReadySong, from = 0, silence = 0.1) {
  const interruptions: Interruption[] = [];
  const playback = await ready.play({ from, silence, onInterrupted: (each) => interruptions.push(each) });
  if (!playback || typeof playback === "string") throw new Error(`The song did not play: ${playback}`);
  const follow = () => {
    if (playback.update(performance.now()) !== null) requestAnimationFrame(follow);
  };
  follow();
  return { playback, interruptions };
}
const reach = (playback: Playback, seconds: number) => {
  return expect.poll(() => playback.update(performance.now()), { timeout: 10_000 }).toBeGreaterThan(seconds);
};
/** A file that can be read at first, and then no longer, as after it was moved. */
function goneAfter(file: Blob, bytes: number) {
  const slice = file.slice.bind(file);
  return Object.assign(file, {
    slice(from = 0, to = file.size) {
      const part = slice(from, to);
      if (to <= bytes) return part;
      return Object.assign(part, { arrayBuffer: () => Promise.reject(new DOMException("gone", "NotReadableError")) });
    },
  });
}

test("tells which files are silent, and plays the others (AC-3)", async () => {
  const unreadable = (await load("crowd.ogg")).slice(0, 200); // Its start is right, but it holds no sound
  const { song, silent } = open([damaged, await load("song.ogg"), new Blob(), unreadable]);
  const ready = await start(song);
  expect(silent.toSorted((a, b) => a.file - b.file)).toEqual([0, 2, 3].map((file) => ({ file, code: "file-silent" })));
  expect(ready.seconds).toBeCloseTo(3, 1);
  expect(ready.wholeFiles).toBe(0);
  song.stop();
  await start(song);
  expect(silent).toHaveLength(3); // Each is told once
});

test("does not start without any file that can be played (AC-3)", async () => {
  expect(await open([damaged, new Blob()]).song.start()).toBe("no-file-playable");
  expect(await open([]).song.start()).toBe("no-file-playable");
});

test("a file that can no longer be read is another problem than a damaged one (AC-4)", async () => {
  const { song, silent } = open([await load("song.ogg"), goneAfter(await load("guitar.opus"), 0), damaged]);
  expect(await song.start()).toBe("file-gone");
  expect(silent).toEqual([]);
});

test("an output that does not start is a problem within 3 seconds, and trying again works (AC-5)", async () => {
  const { resume } = AudioContext.prototype;
  const broken = vi.spyOn(AudioContext.prototype, "resume").mockImplementation(function (this: AudioContext) {
    void this.suspend();
    return new Promise(() => {});
  });
  const { song } = open([await load("song.ogg")]);
  const asked = performance.now();
  expect(await song.start()).toBe("output-did-not-start");
  expect(performance.now() - asked).toBeLessThan(3000);
  broken.mockImplementation(resume);
  expect((await start(song)).seconds).toBeCloseTo(3, 1);
});

test("a browser that offers no output at all is the same problem", async () => {
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        throw new DOMException("none", "NotSupportedError");
      }
    },
  );
  expect(await open([await load("song.ogg")]).song.start()).toBe("output-did-not-start");
});

test("a failed measurement of the decoders is repeated by the next try (F-3)", async () => {
  const files = [await load("song.ogg")];
  const { fetch } = globalThis;
  const failing = vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("no connection"));
  const { song } = open(files);
  expect(await song.start()).toBe("could-not-measure-decoders");
  failing.mockImplementation(fetch);
  expect((await start(song)).seconds).toBeCloseTo(3, 1);
});

test("says so if the part that plays the sound cannot be loaded, and loads the song again (F-20)", async () => {
  const { song } = open([await load("song.ogg")]);
  const { addModule } = AudioWorklet.prototype;
  const failing = vi.spyOn(AudioWorklet.prototype, "addModule").mockRejectedValue(new Error("not loaded"));
  expect(await song.start()).toBe("could-not-load-player");
  failing.mockImplementation(addModule);
  expect((await start(song)).seconds).toBeCloseTo(3, 1);
});

test("a stopped output and a changed device pause the song with their cause (AC-8)", async () => {
  const { outputs } = useTestOutputs();
  const { song } = open([await load("song.ogg")]);
  const first = await play(await start(song), 1);
  await reach(first.playback, 1.2);
  await outputs[0]?.context.suspend();
  await expect.poll(() => first.interruptions).toHaveLength(1);
  expect(first.interruptions[0]).toMatchObject({ code: "output-stopped", jumpMs: null });
  const { at = 0 } = first.interruptions[0] ?? {};
  expect(at).toBeGreaterThan(1.1);
  const second = await play(await start(song), at);
  await reach(second.playback, at + 0.1);
  navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
  expect(second.interruptions[0]).toMatchObject({ code: "devices-changed", jumpMs: null });
  expect(second.interruptions[0]?.at).toBeGreaterThan(at);
  expect(second.playback.pause()).toBeNull(); // It is paused already
  expect(outputs.map(({ context }) => context.state)).toEqual(["closed", "closed"]);
});

test("goes on in its place and at its pitch on a device with another rate (AC-9)", async () => {
  const { outputs, device } = useTestOutputs();
  const { song } = open([await load("song.ogg"), await load("guitar.opus")]);
  for (const [i, rate] of [44100, 48000].entries()) {
    device.rate = rate;
    const from = i; // Seconds
    const ready = await start(song);
    expect(ready.rate).toBe(rate);
    const output = outputs[i];
    if (!output) throw new Error("There is no output");
    await output.isListening;
    const heard = [0, 1].map(() => new Float32Array(3 * rate));
    const blocks: { at: number; channels: Float32Array[] }[] = [];
    output.onBlock = (block) => blocks.push(block);
    const { playback } = await play(ready, from);
    await reach(playback, 3.1);
    song.stop();
    for (const { at, channels } of blocks) {
      const place = at - playback.beginFrame;
      if (place < 0 || place + 128 > 3 * rate) continue;
      for (const [channel, samples] of heard.entries()) samples.set(channels[channel] ?? channels[0] ?? [], place);
    }
    for (const slot of [0, 1]) {
      for (const [channel, samples] of heard.entries()) {
        const times = pulseTimes(slot, channel).filter((time) => time > from);
        for (const late of findPulses(samples, rate, times, 8)) {
          expect(Math.abs(late ?? Infinity) / rate).toBeLessThan(0.001);
        }
      }
    }
  }
});

test("twenty songs leave no output and no worker behind (AC-10)", async () => {
  const { outputs } = useTestOutputs();
  const running = new Set<Worker>();
  const Original = Worker;
  vi.stubGlobal(
    "Worker",
    class extends Original {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        running.add(this);
      }
      override terminate() {
        super.terminate();
        running.delete(this);
      }
    },
  );
  const sounds = createSongSounds();
  const files = [await load("song.ogg"), await load("bass.mp3")];
  for (let i = 0; i < 20; i++) {
    const { song } = open(files, sounds);
    if (i % 4 === 3) {
      const starting = song.start();
      song.close(); // While it still loads
      expect(await starting).toBeNull();
      continue;
    }
    await play(await start(song), 0, 0);
    song.close();
    song.close(); // The second time does nothing
  }
  expect(outputs).toHaveLength(20);
  await expect.poll(() => outputs.filter(({ context }) => context.state !== "closed")).toHaveLength(0);
  await expect.poll(() => running.size).toBe(0);
});

test("plays WAV files beside the others, decoded as a whole (F-1)", async () => {
  const { song, silent } = open([makeWav(44100, [new Float32Array(4 * 44100)]), await load("song.ogg")]);
  const ready = await start(song);
  expect(silent).toEqual([]);
  expect(ready.wholeFiles).toBe(1);
  expect(ready.seconds).toBeCloseTo(4, 2);
});

test("the volume falls without a step, and to nothing (AC-11)", async () => {
  const { outputs, device } = useTestOutputs();
  device.rate = 48000;
  const { song } = open([makeWav(48000, [new Float32Array(3 * 48000).fill(0.5)])]);
  const ready = await start(song);
  const [output] = outputs;
  if (!output) throw new Error("There is no output");
  await output.isListening;
  const heard: number[] = [];
  output.onBlock = ({ channels: [samples] }) => heard.push(...(samples ?? []));
  const { playback } = await play(ready);
  await reach(playback, 0.5);
  song.setVolume(0);
  await reach(playback, 1.5);
  song.stop();
  const first = heard.findIndex((sample) => sample > 0.4);
  const steps = heard.slice(first + 1).map((sample, i) => Math.abs(sample - (heard[first + i] ?? 0)));
  expect(first).toBeGreaterThan(-1);
  expect(Math.max(...steps.slice(0, 48000))).toBeLessThan(0.001);
  expect(heard.at(-1)).toBeLessThan(0.0001);
});
