import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { serve } from "../../scripts/serve.mjs";

const everyWay = "beacon fetch form picture socket webrtc xhr";

test("starts, makes a report, and keeps to itself", async ({ page }) => {
  const server = await serve();
  try {
    const outside: string[] = [];
    const written: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith(server.url) && !request.url().startsWith("blob:")) outside.push(request.url());
    });
    page.on("console", (message) => written.push(message.text()));
    // Playwright's browsers differ in how they grant access to the clipboard, so the test reads what the page hands over
    await page.addInitScript(() => {
      navigator.clipboard.writeText = async (text) => {
        document.documentElement.dataset.copied = text;
      };
    });
    await page.goto(server.url);
    await expect(page.getByRole("status").first()).toContainText("Choose the folder");
    await page.getByRole("button", { name: "Diagnostic report" }).click();
    const text = await page.getByRole("textbox").inputValue();
    expect(text).toMatch(/Display: [\d.]+ Hz/);
    expect(text).toMatch(/Timer step: [\d.]+ ms/);
    expect(text).toContain("Isolated: yes");
    expect(text).toContain("Errors\n  None");

    await page.getByRole("button", { name: "Copy" }).click();
    await expect(page.getByText("Copied.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dataset.copied)).toBe(text);
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save to a file" }).click();
    expect(readFileSync(await (await download).path(), "utf8")).toBe(text);

    expect(written).toEqual([]);
    expect(outside).toEqual([]);
    expect([...server.arrived]).toEqual([]);
  } finally {
    server.close();
  }
});

test("counts errors without their message, and forgets them after a reload", async ({ page }) => {
  const server = await serve();
  try {
    const written: string[] = [];
    page.on("console", (message) => written.push(message.text()));
    page.on("pageerror", (error) => written.push(error.message));
    await page.goto(server.url);
    await expect(page.getByRole("status").first()).toContainText("Choose the folder");
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error("Private-Marker/song.ini");
      });
      setTimeout(() => void Promise.reject(new Error("Private-Marker/notes.chart")));
    });
    const readReport = async () => {
      await page.getByRole("button", { name: "Diagnostic report" }).click();
      const text = await page.getByRole("textbox").inputValue();
      await page.getByRole("button", { name: "Close" }).click();
      return text;
    };
    await expect(async () => {
      const text = await readReport();
      expect(text).toContain("page: unexpected error: 1");
      expect(text).toContain("page: forgotten failure: 1");
    }).toPass();
    expect(await readReport()).not.toContain("Private-Marker");
    expect(written.join()).not.toContain("Private-Marker");
    await page.reload();
    expect(await readReport()).toContain("Errors\n  None");
  } finally {
    server.close();
  }
});

// The first line shows that the test would notice, and the second why the headers are not enough
for (const { what, withHeaders, path, arrives } of [
  { what: "without the headers and the game, everything", withHeaders: false, path: "/bare", arrives: everyWay },
  { what: "with the headers alone, only WebRTC", withHeaders: true, path: "/bare", arrives: "webrtc" },
  { what: "with the whole game, nothing", withHeaders: true, path: "/check", arrives: "nothing" },
]) {
  test(`arrives outside: ${what}`, async ({ page }) => {
    const server = await serve({ withHeaders });
    try {
      await page.goto(`${server.url}${path}`);
      await expect(page.locator("#arrived")).toHaveText(arrives, { timeout: 15_000 });
      expect(await page.evaluate(() => document.hidden)).toBe(false); // Or the game would pause at once
    } finally {
      server.close();
    }
  });
}

test("a check does not show what an earlier page sent", async ({ page }) => {
  const server = await serve();
  try {
    await page.goto(`${server.url}/bare`);
    await expect(page.locator("#arrived")).toHaveText("webrtc", { timeout: 15_000 });
    await page.goto(`${server.url}/check`);
    await expect(page.locator("#arrived")).toHaveText("nothing", { timeout: 15_000 });
  } finally {
    server.close();
  }
});
