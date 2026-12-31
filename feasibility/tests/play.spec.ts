// Whole songs in the real build, played by a script: AC-17, AC-18, and AC-28.
import { readFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { marker as change, chart, midi, note, track } from "../../tests/formats/build-files";
import { isGraphicsAdvice, leaveOutDrawing } from "../../tests/smoke/graphics";
import { installOutput, installPlayer, type PlayerWindow, type Script } from "../../tests/smoke/scripted-player";
import { imitateMissingSound, skipThisWithoutSound } from "../../tests/smoke/sound";
import { serve } from "../scripts/serve.mjs";
import { marker, writeFolders } from "./library/song-folders";
import { seePassingText } from "./passing-text";

imitateMissingSound();
leaveOutDrawing();

const sound = new Uint8Array(readFileSync(new URL("../../tests/fixtures/audio/song.ogg", import.meta.url)));
const text = (value: string) => new TextEncoder().encode(value);
// The same notes in both formats at 120 BPM: strum, chord, open, strum, strum, HOPO, tap, and a sustain after the audio
const asChart = `192 = N 0 0
384 = N 0 0
384 = N 2 0
576 = N 7 0
672 = N 1 0
960 = N 3 0
1008 = N 4 0
1104 = N 1 0
1104 = N 6 0
1344 = N 0 192`;
const asMidi = [
  note(480, 96),
  note(960, 96),
  note(960, 98),
  change(1440, 3, 1, true),
  note(1440, 96),
  change(1441, 3, 1, false),
  note(1680, 97),
  note(2400, 99),
  note(2520, 100),
  change(2760, 3, 4, true),
  note(2760, 97),
  change(2761, 3, 4, false),
  note(3360, 96, 480),
];
// Written by hand: everything is hit but the note at 1.75 s, and the strum at 2.1 s is wrong
const script: Script = [
  [0.5, "+KeyA", "ArrowDown"],
  [1, "+KeyJ", "ArrowUp"],
  [1.2, "-KeyA", "-KeyJ"],
  [1.5, "ArrowDown"],
  [2.1, "ArrowDown"],
  [2.5, "+KeyK", "ArrowDown"],
  [2.625, "+KeyL"],
  [2.75, "-KeyK", "-KeyL"],
  [2.875, "+KeyS"],
  [3.2, "-KeyS"],
  [3.5, "+KeyA", "ArrowDown"],
  [3.9, "-KeyA"],
];
const results = ["Hits: 7", "Misses: 1", "Wrong strums: 1"];

let server: Awaited<ReturnType<typeof serve>>;
let folder: string;
test.beforeAll(async () => {
  server = await serve();
  const title = (name: string, delay = 0) => text(`[song]\nname = ${name}\nartist = ${marker}\ndelay = ${delay}\n`);
  folder = writeFolders({
    "Text/notes.chart": text(chart({ ExpertSingle: asChart })),
    "Text/song.ogg": sound,
    "Midi/notes.mid": midi([track("PART GUITAR", ...asMidi)]),
    "Midi/song.ogg": sound,
    "Early/notes.chart": text(chart({ ExpertSingle: asChart })),
    "Early/song.ini": title("Early", -1000),
    "Early/song.ogg": sound,
    "Damaged/notes.mid": midi([track("PART GUITAR", ...asMidi)]).slice(0, -6),
    "Damaged/song.ogg": sound,
  });
});
test.afterAll(() => {
  server?.close(); // Not there if everything was skipped
  if (folder) rmSync(dirname(folder), { recursive: true });
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const picture = (page: Page) => page.getByRole("img", { name: "Notes that move down" });
const shown = (page: Page) => page.getByRole("list", { name: "Results" }).getByRole("listitem");
async function choose(page: Page, song: string | RegExp) {
  await page.getByLabel("Song folder").setInputFiles(folder);
  await page.getByRole("button", typeof song === "string" ? { name: song, exact: true } : { name: song }).click();
  await button(page, "Lead guitar, Expert").click();
}
const setScript = (page: Page, next: Script, again = false) => {
  return page.evaluate((value) => Object.assign(globalThis as unknown as PlayerWindow, value), { script: next, again });
};
const later = (seconds: number) => script.map(([at, ...keys]) => [at + seconds, ...keys] as const) as Script;

/** Continues if the test computer's own sound output jumps, as that of WSL2 does. */
async function playToTheEnd(page: Page) {
  await button(page, "Play").click();
  const over = page.getByText("The song is over.");
  const goOn = button(page, "Continue");
  for (;;) {
    await expect(over.or(goOn)).toBeVisible({ timeout: 20_000 });
    if (await over.isVisible()) return;
    await goOn.click();
  }
}

for (const song of ["Text", "Midi"]) {
  test(`imports a song and plays it to the end: ${song} (AC-18)`, async ({ page }) => {
    test.setTimeout(60_000);
    const written: string[] = [];
    page.on("console", (message) => {
      if (!isGraphicsAdvice(message.text())) written.push(message.text());
    });
    page.on("pageerror", (error) => written.push(error.message));
    await page.addInitScript(installPlayer);
    await page.goto(server.url);
    await choose(page, song);
    await expect(picture(page)).toBeHidden();
    await setScript(page, script);
    await page.evaluate(() => {
      const scores: string[] = [];
      Object.assign(globalThis, { scores });
      const look = () => {
        const now = document.querySelector(".score")?.textContent;
        if (now && now !== scores.at(-1)) scores.push(now);
      };
      new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true });
    });
    const decoders = () => page.workers().filter((worker) => worker.url().includes("pieces")).length;
    const played = playToTheEnd(page);
    await expect(picture(page)).toBeInViewport();
    expect(decoders()).toBe(1);
    await played;
    await expect.poll(decoders).toBe(0); // A finished song leaves nothing in memory (SPK-018)
    // The miss at 1.75 s is known before the wrong strum
    expect(await page.evaluate(() => (globalThis as unknown as { scores: string[] }).scores)).toEqual([
      "Combo 0. Hits 0, misses 0.",
      "Combo 1. Hits 1, misses 0.",
      "Combo 2. Hits 2, misses 0.",
      "Combo 3. Hits 3, misses 0.",
      "Combo 0. Hits 3, misses 1.",
      "Combo 1. Hits 4, misses 1.",
      "Combo 2. Hits 5, misses 1.",
      "Combo 3. Hits 6, misses 1.",
      "Combo 4. Hits 7, misses 1.",
    ]);
    await expect(shown(page)).toHaveText([...results, /^Timing: \d+\.\d ms (late|early) on average, scatter/]);
    await expect(picture(page)).toBeHidden();
    await button(page, "Diagnostic report").click();
    const report = await page.getByRole("textbox", { name: "Diagnostic report" }).inputValue();
    expect(report).toContain("To the end: Hits: 7, Misses: 1, Wrong strums: 1");
    expect(report).toMatch(/Frames: \d+, [\d.]+ per second/);
    expect(report).toContain("Errors\n  None");
    expect(written).toEqual([]);
    expect([...server.arrived]).toEqual([]);
  });
}

test("saved calibration values are used for presses (AC-17)", async ({ page }) => {
  await page.addInitScript(installPlayer);
  await page.goto(server.url);
  await page.getByLabel("Sound, in milliseconds").fill("150");
  await page.getByLabel("Sound, in milliseconds").press("Tab");
  await expect(page.getByText("Saved in this browser.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Sound, in milliseconds")).toHaveValue("150");
  await choose(page, "Text");
  await setScript(page, later(0.15)); // Without the values, every press would be 80 ms too late
  await playToTheEnd(page);
  await expect(shown(page).first()).toHaveText("Hits: 7");
});

for (const { how, isOn, hits } of [
  { how: "a fret alone hits", isOn: true, hits: "Hits: 6" }, // All but the open note and the one without a press
  { how: "only the tap needs no strum", isOn: false, hits: "Hits: 1" },
]) {
  test(`Optional Strumming ${isOn ? "on" : "off"}: ${how}, and the choice is kept (F-39)`, async ({ page }) => {
    await page.addInitScript(installPlayer);
    await page.goto(server.url);
    const box = page.getByRole("checkbox", { name: /^Optional Strumming/ });
    await expect(box).toBeChecked();
    await box.setChecked(isOn);
    await page.waitForTimeout(300); // The browser is still writing it, and says nothing on the page
    await page.reload();
    await expect(box).toBeChecked({ checked: isOn });
    await choose(page, "Text");
    await setScript(
      page,
      script.map(([at, ...keys]) => [at, ...keys.filter((key) => !key.startsWith("Arrow"))]),
    );
    await playToTheEnd(page);
    await expect(shown(page).first()).toHaveText(hits);
  });
}

test("the volume changes the song while it plays, and is kept (F-40)", async ({ page, browserName }) => {
  skipThisWithoutSound(browserName); // An imitated output changes no volume
  await page.addInitScript(installPlayer);
  await page.addInitScript(() => {
    const { connect } = AudioNode.prototype;
    AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
      if (this instanceof GainNode) Object.assign(globalThis, { volume: this });
      return Reflect.apply(connect, this, to);
    } as typeof connect;
  });
  const gain = () => page.evaluate(() => (globalThis as unknown as { volume: GainNode }).volume.gain.value);
  await page.goto(server.url);
  await choose(page, "Text");
  const slider = page.getByRole("slider", { name: "Volume" });
  await expect(slider).toHaveValue("100");
  await slider.fill("50");
  await button(page, "Play").click();
  await expect(page.getByText("Starts in")).toBeVisible();
  expect(await gain()).toBeCloseTo(0.25);
  await slider.fill("0");
  await expect.poll(gain).toBeLessThan(0.001);
  await button(page, "End the song").click();
  await page.reload();
  await choose(page, "Text");
  await expect(slider).toHaveValue("0");
});

test("a song whose notes come before its audio begins earlier", async ({ page }) => {
  await page.addInitScript(installPlayer);
  await page.goto(server.url);
  await choose(page, /^Early/);
  await setScript(page, later(-1));
  await playToTheEnd(page);
  await expect(shown(page).first()).toHaveText("Hits: 7");
});

test("ending a song early shows what was played, and a new start begins from zero", async ({ page }) => {
  await page.addInitScript(installPlayer);
  await page.goto(server.url);
  await choose(page, "Text");
  await setScript(page, [[0.5, "+KeyA", "ArrowDown", "-KeyA"]]); // Only the first note, so that the hits stay at 1
  await button(page, "Play").click();
  await expect(page.getByText("Hits 1, misses")).toBeVisible({ timeout: 10_000 });
  await button(page, "End the song").click();
  await expect(shown(page).first()).toHaveText("Hits: 1");
  await button(page, "Play").click();
  await expect(page.getByText("Combo 0. Hits 0, misses 0.")).toBeVisible();
  await expect(shown(page)).toHaveCount(0);
});

test("a guitar that is unplugged during a song pauses it", async ({ page }) => {
  await page.addInitScript(installPlayer);
  await page.goto(server.url);
  await choose(page, "Text");
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { index: 0, connected: true, buttons };
    const pads: (typeof pad | null)[] = [pad];
    Object.assign(globalThis, { pads });
    Object.defineProperty(navigator, "getGamepads", { value: () => pads });
    dispatchEvent(Object.assign(new Event("gamepadconnected"), { gamepad: pad }));
  });
  await button(page, "Play").click();
  await seePassingText(page, "Starts in 1...");
  await page.evaluate(() => {
    (globalThis as unknown as { pads: null[] }).pads[0] = null;
  });
  await expect(page.getByText("Paused, because the guitar was disconnected. At 0:00.")).toBeVisible();
  await expect(picture(page)).toBeVisible();
});

test("the report of a whole session is complete, and the same as shown, copied, and saved (AC-28)", async ({
  page,
}) => {
  test.setTimeout(100_000);
  const outside: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(server.url) && !request.url().startsWith("blob:")) outside.push(request.url());
  });
  await page.addInitScript(installOutput, 8);
  await page.addInitScript(installPlayer);
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (copied) => {
      document.documentElement.dataset.copied = copied;
    };
  });
  await page.goto(server.url);
  await choose(page, "Text");

  // Late by 30 ms with sound and with pictures
  const beats = Array.from({ length: 28 }, (_, i) => [0.53 + i * 0.6, "ArrowDown"] as const);
  await setScript(page, beats as unknown as Script, true);
  await button(page, "Calibrate").click();
  for (let song = 1; song <= 6; song++) {
    await expect(page.getByText(`Song ${song} of 10`)).toBeVisible({ timeout: 15_000 });
    await button(page, "Start this song").click();
  }
  await button(page, "Finish with the songs so far").click({ timeout: 15_000 });
  await expect(page.getByLabel("Sound, in milliseconds")).toHaveValue("30");

  await setScript(page, later(0.03));
  await page.evaluate(() => (globalThis as unknown as { setSpeed: (speed: number) => void }).setSpeed(1));
  await button(page, "Play").click();
  await expect(page.getByText(/Hits [1-9]/)).toBeVisible({ timeout: 10_000 });
  await page.evaluate(() => (globalThis as unknown as { jumpBy: (ms: number) => void }).jumpBy(-30));
  await expect(page.getByText("Paused, because the sound was interrupted.")).toBeVisible();
  await button(page, "Continue").click();
  await expect(page.getByText("The song is over.")).toBeVisible({ timeout: 20_000 });
  await page.evaluate((secret) => {
    setTimeout(() => {
      throw new Error(secret);
    });
  }, marker);
  await page.waitForTimeout(100);

  await button(page, "Diagnostic report").click();
  const report = await page.getByRole("textbox", { name: "Diagnostic report" }).inputValue();
  for (const expected of [
    /^Environment\n {2}Build: /m,
    /^Audio\n {2}Sample rate: \d+ Hz/m,
    /^Song clock\n {2}Error: median [\d.]+ ms/m,
    /^Pauses\n {2}Pauses: 1\n {4}At \d+\.\d s: clock-jumped by -(29|30)\.\d ms/m,
    /^Picture\n {2}Drawing: \d+ x \d+, resolution: automatic\n {2}Frames: \d+/m,
    /^Hits\n {2}To the end: Hits: \d, Misses: \d/m,
    /^Input\n {2}Reader: none/m,
    /^Preferences\n {2}Volume: 100%\n {2}Optional Strumming: on\n {2}Resolution: automatic/m,
    /^Calibration\n {2}In use: sound 30 ms, picture 0 ms\n {2}Calibration 1: sound only: 30 ms, and the 3 songs/m,
    /^Import\n {2}Result: done\n(.*\n)*? {2}Songs with a problem: 1\n {4}The chart file is cut off. 1/m,
    /^Errors\n {2}page: unexpected error: 1/m,
  ]) {
    expect(report).toMatch(expected);
  }
  expect(report).not.toContain(marker);
  await button(page, "Copy").click();
  expect(await page.evaluate(() => document.documentElement.dataset.copied)).toBe(report);
  const download = page.waitForEvent("download");
  await button(page, "Save to a file").click();
  expect(readFileSync(await (await download).path(), "utf8")).toBe(report);
  expect(outside).toEqual([]);
  expect([...server.arrived]).toEqual([]);

  await page.reload();
  await button(page, "Diagnostic report").click();
  const empty = await page.getByRole("textbox", { name: "Diagnostic report" }).inputValue();
  for (const line of [
    "Pauses: 0",
    "Nothing drawn in a song yet",
    "Nothing played yet",
    "No folder chosen",
    "Errors\n  None",
  ]) {
    expect(empty).toContain(line);
  }
  expect(empty).not.toContain("Calibration 1");
});
