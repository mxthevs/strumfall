// The audio check page in Playwright's browsers (AC-8 to AC-10). The installed browsers need
// scripts/windows-audio-check.mjs, and Safari needs a person.
import { expect, type Page, test } from "@playwright/test";
import { serve } from "../../scripts/serve.mjs";

// Firefox on Linux needs a sound server. The virtual one of WSL2 really jumps by 12 ms or more, and Firefox can lock up
// in its own audio code when several outputs open. Chromium runs without one
test.skip(
  ({ browserName }) => browserName === "firefox",
  "Judged in the installed Firefox, by windows-audio-check.mjs",
);

let server: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => {
  server = await serve();
});
test.afterAll(() => server?.close()); // Not there if everything was skipped

async function press(page: Page, options: string, button: string) {
  await page.goto(`${server.url}/audio-check/?${options}`);
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByRole("status")).toContainText("Finished", { timeout: 60_000 });
  return page.locator("pre").innerText();
}

for (const { what, options, good } of [
  { what: "every sound is within 1 ms of its place", options: "", good: true },
  { what: "the same with Safari's decoding imitated", options: "imitate", good: true },
  { what: "assumed delays are noticed with Safari's decoding", options: "imitate&assume", good: false },
]) {
  test(what, async ({ page }) => {
    const text = await press(page, options, "Positions");
    if (good) expect(text).not.toContain("FAIL");
    else expect(text).toMatch(/FAIL Positions at 44100[\s\S]*FAIL Positions at 48000/);
  });
}
test("an interrupted output pauses the song at its place", async ({ page }) => {
  expect(await press(page, "", "Interruptions")).not.toContain("FAIL");
});
test("busy frames do not pause the song", async ({ page }) => {
  test.setTimeout(60_000);
  expect(await press(page, "", "Busy page")).not.toContain("FAIL");
});
test("the song clock follows the sound, and no sample is missing", async ({ page }) => {
  expect(await press(page, "seconds=12", "Long song")).not.toContain("FAIL");
});
for (const index of [0, 1]) {
  test(`a made-up player calibrates within 5 ms of the known delays, case ${index} (AC-15)`, async ({ page }) => {
    test.setTimeout(110_000);
    await page.goto(`${server.url}/audio-check/calibration.html?case=${index}`);
    await page.getByRole("button", { name: "Calibrate" }).click();
    await expect(page.getByRole("status")).toHaveText("Finished", { timeout: 100_000 });
    expect(await page.locator("pre").innerText()).toContain("\npass sound");
  });
}
