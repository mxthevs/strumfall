// The measurement page (tests/pages/playing/) in browsers without a graphics chip, with an imitated sound output. So this
// shows that the page plays, notices, and judges, and measures nothing.
import { expect, type Page } from "@playwright/test";
import { leaveOutDrawing } from "./graphics";
import { installOutput } from "./scripted-player";
import { test } from "./server";

leaveOutDrawing();
test.beforeEach(({ page }) => page.addInitScript(installOutput, 1));

async function measure(page: Page, url: string, options: string) {
  test.setTimeout(60_000);
  await page.goto(`${url}/checks/playing/?${options}`);
  await page.getByRole("button", { name: /songs? of/ }).click();
  await expect(page.getByText(/^Finished/)).toBeVisible({ timeout: 50_000 });
  return page.locator("pre").innerText();
}

test("plays a whole song by itself, and can play it again", async ({ page, server }) => {
  const report = await measure(page, server.url, "seconds=8");
  expect(report).toContain("pass Notes: 25 of 25 hit, 0 wrong strums");
  expect(report).toContain("pass Sound: 0 late pieces, 0 missing samples");
  expect(report).toMatch(/Song clock: 99% within/);
  expect(report).toMatch(/[\d.]+ frames per second/);
  await page.getByRole("button", { name: /songs? of/ }).click();
  await expect(page.locator("pre")).toHaveText(/(pass Notes: 25 of 25.*){2}/s, { timeout: 30_000 });
});

test("notices missed frames", async ({ page, server }) => {
  expect(await measure(page, server.url, "seconds=6&busy=60")).toMatch(/FAIL [\d.]+ s with [\d.]+ frames per second/);
});

test("plays songs in a row, each with a pause, also if an output closes late", async ({ page, server }) => {
  await page.addInitScript(() => {
    // As Firefox does now and then. The made-up player must not play to it any more, or it misses notes
    const { close } = AudioContext.prototype;
    AudioContext.prototype.close = async function () {
      await new Promise((done) => setTimeout(done, 100));
      return close.call(this);
    };
  });
  const report = await measure(page, server.url, "seconds=8&songs=2");
  for (const n of [1, 2]) expect(report).toContain(`pass Song ${n}: 25 of 25 notes hit`);
});

test("says so if the sound does not start", async ({ page, server }) => {
  await page.addInitScript(() => {
    Object.defineProperty(AudioContext.prototype, "state", { get: () => "suspended" });
  });
  expect(await measure(page, server.url, "seconds=6")).toContain("FAIL The song did not reach its end");
});
