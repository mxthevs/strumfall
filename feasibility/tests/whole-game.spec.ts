// The measurement page (AC-26) in Playwright's browsers, which have no graphics chip. So this shows that the page works
// and judges, and measures nothing.
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { installNoDrawing } from "../../tests/smoke/graphics";
import { installOutput } from "../../tests/smoke/scripted-player";
import { serve } from "../scripts/serve.mjs";

// The host of the copy serves it without our headers, and may put names of WebRTC there that cannot be removed. The game
// itself must refuse to start then, so the copy leaves that protection out
const kinds = [
  { kind: "on our server", isHosted: false },
  { kind: "as a hosted copy", isHosted: true },
];
for (const { kind, isHosted } of kinds) {
  test(`plays a whole song by itself, judges the report, and saves it, ${kind} (AC-26)`, async ({ page }) => {
    test.setTimeout(60_000);
    const folder = fileURLToPath(new URL("../dist-hosted", import.meta.url));
    const server = await serve(isHosted ? { withHeaders: false, folder } : {});
    try {
      if (isHosted) await page.addInitScript(keepDirectConnections);
      await playByItself(page, `${server.url}${isHosted ? "" : "/audio-check"}/whole-game.html?seconds=12`);
    } finally {
      server.close();
    }
  });
}

test("plays files at 48 kHz, and records the audio clock at two rates (N-3)", async ({ page }) => {
  test.setTimeout(60_000);
  const server = await serve();
  try {
    await prepare(page, `${server.url}/audio-check/whole-game.html?seconds=6&part=2000`);
    await page.getByLabel("Files at").selectOption("48000");
    await expect(page.locator("#state")).toHaveText("Ready.");
    await page.getByRole("button", { name: "2. Start" }).click();
    await expect(page.locator("#state")).toContainText("Finished.", { timeout: 30_000 });
    await page.reload();
    await expect(page.locator("#state")).toHaveText("Ready.");
    await page.getByRole("button", { name: "Record the audio clock" }).click();
    await expect(page.locator("#state")).toContainText("Recorded. The result was saved.", { timeout: 20_000 });
    const saved = await savedBy(page);
    expect(saved.length).toBeGreaterThan(1); // A host refuses long ones
    for (const [i, [place]] of saved.entries()) expect(place).toMatch(new RegExp(`^clocks/\\d+-${i}$`));
    const text = saved.map(([, part]) => part.text).join("");
    const { ownRate, runs } = JSON.parse(text);
    expect(runs.map((run: { rate: number }) => run.rate)).toEqual([44100, ownRate]);
    for (const { readings } of runs) expect(readings.length).toBeGreaterThan(20);
  } finally {
    server.close();
  }
});

test("plays what was chosen last, also if an earlier choice is prepared later", async ({ page }) => {
  const server = await serve();
  try {
    await page.addInitScript(() => {
      const names: string[] = [];
      Object.assign(globalThis, { names });
      const { postMessage } = Worker.prototype;
      Worker.prototype.postMessage = function (message: { kind?: string; files?: { file: File }[] }, ...rest: []) {
        if (message.kind === "open") for (const { file } of message.files ?? []) names.push(file.name);
        postMessage.call(this, message, ...rest);
      };
    });
    await prepare(page, `${server.url}/audio-check/whole-game.html?seconds=6`);
    const state = page.locator("#state");
    await expect(state).toHaveText("Ready.");
    let arrived = () => {};
    const late = new Promise<void>((done) => {
      arrived = done;
    });
    await page.route(/bass.*\.mp3/, async (route) => {
      await late;
      await route.continue();
    });
    await page.getByLabel("Length").selectOption("300"); // Asks for the MP3 file, which comes late
    await page.getByLabel("Files at").selectOption("48000");
    await expect(state).toHaveText("Ready.");
    const answered = page.waitForResponse(/bass.*\.mp3/);
    arrived();
    await (await answered).finished();
    await page.getByRole("button", { name: "2. Start" }).click();
    await expect(state).toContainText("Finished.", { timeout: 20_000 });
    const names = await page.evaluate(() => (globalThis as unknown as { names: string[] }).names);
    expect(names).toHaveLength(8);
    for (const name of names) expect(name).toMatch(/\.opus$/);
  } finally {
    server.close();
  }
});

test("ends with a message if the sound does not start, or if no file can be decoded", async ({ page }) => {
  const server = await serve();
  try {
    await prepare(page, `${server.url}/audio-check/whole-game.html?seconds=6`);
    const state = page.locator("#state");
    await expect(state).toHaveText("Ready.");
    await page.evaluate(() => {
      AudioContext.prototype.resume = () => new Promise(() => {});
      Object.defineProperty(AudioContext.prototype, "state", { get: () => "suspended" });
    });
    await page.getByRole("button", { name: "Record the audio clock" }).click();
    await expect(state).toContainText("The browser did not start the sound");
    await page.addInitScript(() => {
      const { decodeAudioData } = OfflineAudioContext.prototype;
      let decoded = 0;
      OfflineAudioContext.prototype.decodeAudioData = function (...sound) {
        // The first two measure the decoders, and those of the song fail
        if (decoded++ < 2) return decodeAudioData.apply(this, sound);
        return Promise.reject(new DOMException("No", "EncodingError"));
      };
      const { postMessage } = Worker.prototype;
      Worker.prototype.postMessage = function (message: { kind?: string }, ...rest: []) {
        if (message.kind !== "open") {
          postMessage.call(this, message, ...rest);
          return;
        }
        const data = { kind: "opened", seconds: [null] }; // No file can be read in pieces
        this.dispatchEvent(new MessageEvent("message", { data }));
      };
    });
    await page.reload();
    await expect(state).toHaveText("Ready.");
    await page.getByRole("button", { name: "2. Start" }).click();
    await expect(state).toContainText("Finished. Not every limit holds.", { timeout: 15_000 });
    await expect(page.locator("#app .play-text")).toContainText("None of this song's audio files can be played.");
  } finally {
    server.close();
  }
});

test("says what went wrong instead of preparing forever", async ({ page }) => {
  const server = await serve();
  try {
    await page.addInitScript(keepDirectConnections);
    await page.goto(`${server.url}/audio-check/whole-game.html`);
    await expect(page.locator("#state")).toHaveText("The game did not start: This browser keeps direct connections");
  } finally {
    server.close();
  }
});

/** Passed to the page, so it may use nothing from outside. */
function keepDirectConnections() {
  const name = "RTCPeerConnection";
  Reflect.deleteProperty(window, name);
  Object.defineProperty(window, name, { value: undefined, configurable: false });
}

const savedBy = (page: Page) => {
  return page.evaluate(() => (globalThis as unknown as { saved: [string, { text: string }][] }).saved);
};

async function prepare(page: Page, address: string) {
  await page.addInitScript(installOutput, 1);
  await page.addInitScript(installNoDrawing);
  await page.addInitScript(() => {
    const saved: unknown[] = [];
    const db = { doc: (path: string) => ({ set: async (value: object) => saved.push([path, value]) }) };
    Object.assign(globalThis, { saved, claude: { use: async () => db } });
  });
  await page.goto(address);
}

async function playByItself(page: Page, address: string) {
  await prepare(page, address);
  const state = page.locator("#state");
  await expect(state).toHaveText("Ready.");
  await page.getByRole("button", { name: "2. Start" }).click();
  await expect(state).toContainText("Finished.", { timeout: 40_000 });
  await expect(state).toContainText("The result was saved.");
  const result = await page.locator("#result").innerText();
  expect(result).toContain("ok   all notes hit");
  expect(result).toContain("ok   no pause");
  expect(result).toContain("Files of the last song: 8 decoded in pieces, 0 as a whole");
  const saved = await savedBy(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]?.[0]).toMatch(/^runs\/\d+-0$/);
  expect(saved[0]?.[1].text).toContain("Strumfall diagnostic report");
}
