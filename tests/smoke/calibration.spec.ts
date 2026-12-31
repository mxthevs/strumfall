// The whole calibration with a made-up player, on the real clocks (tests/pages/calibration/; SPEC-010, AC-12). The
// installed browsers need scripts/windows/check-page.mjs.
import { expect } from "@playwright/test";
import { test } from "./server";

// As in audio.spec.ts: the virtual sound server of WSL2 jumps by more than what is judged here
test.skip(({ browserName }) => browserName === "firefox", "Judged in the installed Firefox");

for (const name of ["Slow display", "Quick display"]) {
  test(`finds the known delays within 5 ms: ${name} (AC-12)`, async ({ page, server }) => {
    test.setTimeout(110_000);
    await page.goto(`${server.url}/checks/calibration/`);
    await page.getByRole("button", { name }).click();
    await expect(page.getByRole("status")).toContainText("Finished", { timeout: 100_000 });
    const text = await page.locator("pre").innerText();
    expect(text).not.toContain("FAIL");
    expect(text).toContain("pass Picture");
  });
}
