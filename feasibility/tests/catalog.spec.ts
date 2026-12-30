// The catalog of notes for development (checks/catalog/). How the notes look is the owner's choice, so this only checks
// that every version is drawn.
import { expect, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

for (const content of ["notes", "stars", "open", "song"]) {
  test(`every version draws: ${content}`, async ({ page }) => {
    test.setTimeout(60_000);
    const server = await serve();
    try {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(String(error)));
      await page.goto(`${server.url}/audio-check/catalog/index.html?content=${content}&at=7.6`);
      await expect(page.getByRole("status")).toHaveText("Ready", { timeout: 50_000 });
      await expect(page.locator("canvas")).toHaveCount(4);
      // Two frames later, whatever could fail while drawing has failed
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      expect(problems).toEqual([]);
      await expect(page.getByRole("status")).toHaveText("Ready");
    } finally {
      server.close();
    }
  });
}
