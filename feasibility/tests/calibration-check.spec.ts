// The calibration with a made-up player and real sound (AC-15). The installed browsers need
// scripts/windows-audio-check.mjs.
import { expect, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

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

for (const index of [0, 1]) {
  test(`a made-up player calibrates within 5 ms of the known delays, case ${index} (AC-15)`, async ({ page }) => {
    test.setTimeout(110_000);
    await page.goto(`${server.url}/audio-check/calibration.html?case=${index}`);
    await page.getByRole("button", { name: "Calibrate" }).click();
    await expect(page.getByRole("status")).toHaveText("Finished", { timeout: 100_000 });
    expect(await page.locator("pre").innerText()).toContain("\npass sound");
  });
}
