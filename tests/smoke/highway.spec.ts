// The highway in the real build, by its check page (tests/pages/highway/; SPEC-005, AC-14). How it looks is the owner's
// choice, so this only checks that all of it can be built. A shader that cannot be is an error of the page, also
// without drawing.
import { expect } from "@playwright/test";
import { leaveOutDrawing } from "./graphics";
import { test } from "./server";
import { watchViolations } from "./violations";

leaveOutDrawing();

for (const choices of [
  "content=notes",
  "content=stars&level=medium",
  "content=open&level=low",
  "content=song&calm&mirrored&vision=protan",
]) {
  test(`the highway can be built: ${choices} (AC-14)`, async ({ page, server }) => {
    test.setTimeout(60_000);
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(String(error)));
    const violations = await watchViolations(page);
    await page.goto(`${server.url}/checks/highway/?${choices}&at=7.6`);
    await expect(page.getByRole("status")).toHaveText(/^(Ready|Failed)/, { timeout: 50_000 });
    // Two frames later, whatever could fail while drawing has failed
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(page.getByRole("status")).toHaveText("Ready");
    expect(problems).toEqual([]);
    expect(violations).toEqual([]);
  });
}
