// The measurement page (AC-26) in Playwright's browsers, which have no graphics chip. So this shows that the page works
// and judges, and measures nothing.
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";
import { installNoDrawing } from "./graphics";
import { installOutput } from "./scripted-player";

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

test("plays the song at 48 kHz, and records the audio clock at two rates (N-3)", async ({ page }) => {
  test.setTimeout(60_000);
  const server = await serve();
  try {
    await prepare(page, `${server.url}/audio-check/whole-game.html?seconds=6&part=2000`);
    await page.getByLabel("Most files at").selectOption("48000");
    await expect(page.locator("#state")).toHaveText("Ready.");
    await page.getByRole("button", { name: "2. Start" }).click();
    await expect(page.locator("#state")).toContainText("Finished.", { timeout: 30_000 });
    expect(await page.locator("#result").innerText()).toContain("Sample rate: 48000 Hz");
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
  expect(result).toContain("Sample rate: 44100 Hz");
  const saved = await savedBy(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]?.[0]).toMatch(/^runs\/\d+-0$/);
  expect(saved[0]?.[1].text).toContain("Strumfall diagnostic report");
}
