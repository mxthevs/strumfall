// The measurement page (AC-26) in Playwright's browsers, which have no graphics chip. So this shows that the page works
// and judges, and measures nothing. The page of the private hosted copy is the same.
import { expect, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";
import { installNoDrawing } from "./graphics";
import { installOutput } from "./scripted-player";

let server: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => {
  server = await serve();
});
test.afterAll(() => server.close());

test("plays a whole song by itself, judges the report, and saves it beside a hosted page (AC-26)", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(installOutput, 1);
  await page.addInitScript(installNoDrawing);
  await page.addInitScript(() => {
    const saved: unknown[] = [];
    const db = { doc: (path: string) => ({ set: async (value: object) => saved.push([path, value]) }) };
    Object.assign(globalThis, { saved, claude: { use: async () => db } });
  });
  await page.goto(`${server.url}/audio-check/whole-game.html?seconds=12`);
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
  const saved = await page.evaluate(() => (globalThis as unknown as { saved: [string, { text: string }][] }).saved);
  expect(saved).toHaveLength(1);
  expect(saved[0]?.[0]).toMatch(/^runs\/\d+$/);
  expect(saved[0]?.[1].text).toContain("Strumfall diagnostic report");
});
