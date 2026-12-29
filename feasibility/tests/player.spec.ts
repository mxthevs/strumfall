// Playing the sound of a song in the real build: F-6, F-9 to F-16, AC-7 and AC-12.
import { readFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { serve } from "../../scripts/serve.mjs";
import { chart } from "./formats/build-files";
import { leaveOutDrawing } from "./graphics";
import { marker, writeFolders } from "./library/song-folders";
import { seePassingText } from "./passing-text";
import { skipWithoutSound } from "./sound";

skipWithoutSound();
leaveOutDrawing();

const sound = (name: string) => new Uint8Array(readFileSync(new URL(`fixtures/audio/${name}`, import.meta.url)));
const notes = new TextEncoder().encode(chart({ ExpertSingle: "0 = N 0 0" }));
const damaged = new TextEncoder().encode("not a sound");
let server: Awaited<ReturnType<typeof serve>>;
let folder: string;
test.beforeAll(async () => {
  server = await serve();
  folder = writeFolders({
    "Good/notes.chart": notes,
    "Good/song.ogg": sound("song.ogg"),
    "Good/guitar.opus": sound("guitar.opus"),
    "Good/bass.mp3": damaged,
    "Good/crowd.ogg": sound("crowd.ogg").slice(0, 200), // Its start is readable, but it cannot be decoded
    "Silent/notes.chart": notes,
    "Silent/song.ogg": damaged,
  });
});
test.afterAll(() => {
  server?.close(); // Not there if everything was skipped
  if (folder) rmSync(dirname(folder), { recursive: true });
});

async function open(page: Page, song = "Good") {
  await page.goto(server.url);
  await page.getByLabel("Song folder").setInputFiles(folder);
  await page.getByRole("button", { name: song, exact: true }).click();
  await page.getByRole("button", { name: "Lead guitar, Expert" }).click();
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const text = (page: Page) => page.locator(".play-text");
async function report(page: Page) {
  await button(page, "Diagnostic report").click();
  const shown = await page.getByRole("textbox").inputValue();
  await button(page, "Close").click();
  return shown;
}

/** Safari's rule, but stricter: an output works only if it is made and started while the click is still handled. */
function onlyInClicks() {
  let clicking = false;
  addEventListener("click", () => (clicking = true), { capture: true });
  addEventListener("click", () => (clicking = false));
  const Original = AudioContext;
  const allowed = new WeakSet();
  const { resume } = Original.prototype;
  globalThis.AudioContext = class extends Original {
    constructor(options?: AudioContextOptions) {
      super(options);
      if (clicking) allowed.add(this);
      else void super.suspend();
    }
  };
  Original.prototype.resume = function () {
    return clicking && allowed.has(this) ? resume.call(this) : new Promise(() => {});
  };
}

test("plays, pauses with Escape, continues, and ends, with Safari's rule for sound (AC-7)", async ({ page }) => {
  await page.addInitScript(onlyInClicks);
  await open(page);
  await expect(text(page)).toHaveText("Ready.");
  await button(page, "Play").click();
  await page.getByRole("button", { name: "Good", exact: true }).click(); // Already open, so nothing changes
  await expect(text(page)).toHaveText("Starts in 3... of 0:03. 2 damaged audio files are silent.");
  await seePassingText(page, "0:01 of 0:03.");
  await page.keyboard.press("Escape");
  await expect(text(page)).toHaveText("Paused. At 0:01.");
  await button(page, "Continue").click();
  await seePassingText(page, "Goes on in 1... of 0:03.");
  await seePassingText(page, "0:01 of 0:03.");
  await expect(text(page)).toHaveText("The song is over.");
  const shown = await report(page);
  expect(shown).toMatch(/Decoder delays: -?\d+ samples for MP3 without a tag, -?\d+ for Vorbis/);
  const rate = await page.evaluate(() => new AudioContext().sampleRate);
  expect(shown).toContain(`Sample rate: ${rate} Hz`);
  expect(shown).toContain("Files of the last song: 2 decoded in pieces, 0 as a whole");
  expect(shown).toContain("Damaged files of the last song: 2");
  expect(shown).toContain("Late pieces: 0, missing samples: 0");
  expect(shown).toMatch(/Time until the sound started: \d+ ms, longest \d+ ms/);
  expect(shown).toMatch(/Error: median [\d.]+ ms, 99% below [\d.]+ ms/);
  expect(shown).toMatch(/Pauses: 1\n {4}At 1\.\d s: the player\n/);
  expect(shown).not.toContain(marker);
  expect(shown).toContain("Errors\n  None");
});

type Device = { deviceRate: number; preparedAt: number[] };

/** Stands for the sound device, whose rate an output has if none is asked for. Notes the rates that sound is made at. */
function installDevice() {
  const device: Device = { deviceRate: 44100, preparedAt: [] };
  Object.assign(globalThis, device);
  const { postMessage } = Worker.prototype;
  Worker.prototype.postMessage = function (message: { kind?: string; rate?: number }, ...rest: []) {
    if (message.kind === "open" && message.rate) device.preparedAt.push(message.rate);
    postMessage.call(this, message, ...rest);
  };
  const Original = AudioContext;
  globalThis.AudioContext = class extends Original {
    constructor(options?: AudioContextOptions) {
      super({ sampleRate: (globalThis as unknown as Device).deviceRate, ...options });
    }
  };
}

test("plays at the rate of the sound device, also after another one is connected in a pause (F-11)", async ({
  page,
}) => {
  await page.addInitScript(installDevice);
  await open(page);
  await button(page, "Play").click();
  await seePassingText(page, "0:01 of 0:03. 2 damaged audio files are silent.");
  await page.keyboard.press("Escape");
  await expect(text(page)).toHaveText("Paused. At 0:01.");
  expect(await report(page)).toContain("Sample rate: 44100 Hz");
  await page.evaluate(() => Object.assign(globalThis, { deviceRate: 48000 }));
  await button(page, "Continue").click();
  await seePassingText(page, "0:01 of 0:03. 2 damaged audio files are silent.");
  await expect(text(page)).toHaveText("The song is over.");
  // Sound made for the first rate would play too fast
  expect(await page.evaluate(() => (globalThis as unknown as Device).preparedAt)).toEqual([44100, 48000]);
  const shown = await report(page);
  expect(shown).toContain("Sample rate: 48000 Hz");
  expect(shown).toContain("Files of the last song: 2 decoded in pieces, 0 as a whole");
  expect(shown).toContain("Late pieces: 0, missing samples: 0");
  expect(shown).toContain("Errors\n  None");
});

test("says within 3 seconds that the sound does not start, and tries again (AC-7)", async ({ page }) => {
  await page.addInitScript(() => {
    const { resume } = AudioContext.prototype;
    Object.assign(globalThis, { broken: true });
    AudioContext.prototype.resume = function () {
      if (!(globalThis as { broken?: boolean }).broken) return resume.call(this);
      void this.suspend();
      return new Promise(() => {});
    };
  });
  await open(page);
  await button(page, "Play").click();
  await expect(text(page)).toContainText("The browser did not start the sound.", { timeout: 3000 });
  await page.evaluate(() => Object.assign(globalThis, { broken: false }));
  await button(page, "Try again").click();
  await expect(text(page)).toContainText("Starts in");
  expect(await report(page)).toContain("Starts that failed: 1");
});

test("says so if the player of the sound cannot be loaded, and leaves no decoder behind", async ({ page }) => {
  // Playwright cannot hold back the file itself: Chromium does not ask it about worklets
  await page.addInitScript(() => {
    AudioWorklet.prototype.addModule = () => Promise.reject(new Error("not loaded"));
  });
  await open(page);
  await button(page, "Play").click();
  await expect(text(page)).toHaveText("The game could not load the part that plays the sound. Load the page again.");
  await expect.poll(() => page.workers().filter((worker) => worker.url().includes("pieces")).length).toBe(0);
});

test("goes back one second after a pause and plays again from there, but not further after another one (F-16)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const parts: { from: number; lead: number }[] = [];
    Object.assign(globalThis, { parts });
    const Original = AudioWorkletNode;
    globalThis.AudioWorkletNode = class extends Original {
      constructor(context: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) {
        super(context, name, options);
        const { from, start } = options?.processorOptions ?? {};
        parts.push({ from: from / context.sampleRate, lead: start / context.sampleRate - context.currentTime });
      }
    };
  });
  await open(page);
  await button(page, "Play").click();
  await seePassingText(page, "0:01 of 0:03.");
  await page.keyboard.press("Escape");
  await button(page, "Continue").click();
  await seePassingText(page, "Goes on in 1...");
  await page.keyboard.press("Escape");
  await expect(text(page)).toHaveText("Paused. At 0:01.");
  await button(page, "Continue").click();
  await expect(text(page)).toHaveText("The song is over.");
  const parts = await page.evaluate(() => (globalThis as unknown as { parts: { from: number; lead: number }[] }).parts);
  const written = await report(page);
  const places = [...written.matchAll(/At ([\d.]+) s: the player/g)].map(([, place]) => Number(place));
  expect(places).toHaveLength(2);
  expect(places[1]).toBe(places[0]);
  const [first, second, third] = parts;
  expect(first?.from).toBe(0);
  expect(first?.lead).toBeCloseTo(3, 1);
  expect(Math.abs((second?.from ?? 0) - ((places[0] ?? 0) - 1))).toBeLessThan(0.06); // The report has one digit
  expect(second?.lead).toBeCloseTo(0.5, 1);
  expect(third?.from).toBe(second?.from);
  expect(written).toContain("Late pieces: 0, missing samples: 0");
});

test("a hidden page pauses, and the song continues from its place (AC-12)", async ({ page }) => {
  await open(page);
  await button(page, "Play").click();
  await seePassingText(page, "0:01 of 0:03.");
  const setHidden = (hidden: boolean) => {
    return page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  };
  await setHidden(true);
  await expect(text(page)).toHaveText("Paused, because the page was hidden. At 0:01.");
  await setHidden(false);
  await expect(text(page)).toContainText("Paused");
  await button(page, "Continue").click();
  await seePassingText(page, "Goes on in");
  await page.evaluate(async () => {
    dispatchEvent(new Event("blur"));
    await new Promise((done) => setTimeout(done, 200));
  });
  await setHidden(true); // Before that place is reached, it stays the same
  await expect(text(page)).toHaveText("Paused, because the page was hidden. At 0:01.");
  const written = await report(page);
  expect(Number(written.match(/hidden, (\d+) ms after it lost the focus/)?.[1])).toBeGreaterThanOrEqual(199);
  expect(written).toMatch(/Time until the sound was closed: \d+ ms, longest \d+ ms/);
  const places = written.match(/At [\d.]+ s: the page was hidden/g) ?? [];
  expect(places).toHaveLength(2);
  expect(places[0]).toBe(places[1]);
});

test("a stopped output and a changed device pause the song", async ({ page }) => {
  await page.addInitScript(() => {
    const Original = AudioContext;
    globalThis.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        Object.assign(globalThis, { output: this });
      }
    };
  });
  await open(page);
  await button(page, "Play").click();
  await seePassingText(page, "0:00 of");
  await page.evaluate(() => (globalThis as unknown as { output: AudioContext }).output.suspend());
  await expect(text(page)).toContainText("because the browser stopped the sound");
  await button(page, "Continue").click();
  await expect(text(page)).toContainText(/ of 0:03/);
  await page.evaluate(() => navigator.mediaDevices.dispatchEvent(new Event("devicechange")));
  await expect(text(page)).toContainText("because a sound device was connected or removed");
  await button(page, "End the song").click();
  await expect(text(page)).toHaveText("Ready.");
});

test("a song whose audio is all damaged does not start and says why (F-6)", async ({ page }) => {
  await open(page, "Silent");
  await expect(text(page)).toContainText("None of this song's audio files can be played.");
  await expect(button(page, "Play")).toBeHidden();
});

test("another song stops the one that plays or loads", async ({ page }) => {
  await open(page);
  await button(page, "Play").click();
  await page.getByRole("button", { name: "Silent", exact: true }).click();
  await expect(text(page)).toBeHidden();
  await page.waitForTimeout(500);
  await expect(text(page)).toBeHidden();
});

test("does not play if the decoders cannot be measured", async ({ page }) => {
  await page.route("**/known-sound*.mp3", (route) => route.abort());
  await open(page);
  await button(page, "Play").click();
  await expect(text(page)).toContainText("could not measure how this browser decodes sound");
  expect(await report(page)).toContain("audio: could not measure the decoders: 1");
});
