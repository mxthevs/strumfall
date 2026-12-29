// Tries all seven ways of sending data out (AC-19). scripts/protections.mjs proves that this test notices a missing
// protection.
import { expect } from "@playwright/test";
import { serve } from "../../scripts/serve.mjs";
import { test } from "./server";

const EVERY_WAY = "beacon fetch form picture socket webrtc xhr";

// The first line shows that the test would notice, and the second why the headers are not enough
for (const { what, withHeaders, path, arrives } of [
  { what: "without the headers and the game, everything", withHeaders: false, path: "/bare", arrives: EVERY_WAY },
  { what: "with the headers alone, only WebRTC", withHeaders: true, path: "/bare", arrives: "webrtc" },
  { what: "with the whole game, nothing", withHeaders: true, path: "/check", arrives: "nothing" },
]) {
  test(`arrives outside: ${what}`, async ({ page }) => {
    const server = await serve({ withHeaders });
    try {
      await page.goto(`${server.url}${path}`);
      await expect(page.locator("#arrived")).toHaveText(arrives, { timeout: 15_000 });
    } finally {
      server.close();
    }
  });
}

test("a check does not show what an earlier page sent", async ({ page, server }) => {
  await page.goto(`${server.url}/bare`);
  await expect(page.locator("#arrived")).toHaveText("webrtc", { timeout: 15_000 });
  await page.goto(`${server.url}/check`);
  await expect(page.locator("#arrived")).toHaveText("nothing", { timeout: 15_000 });
});
