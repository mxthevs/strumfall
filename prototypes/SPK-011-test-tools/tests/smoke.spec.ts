import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, expect, test as base, type Page } from "@playwright/test";
// @ts-expect-error The shared runner has no types
import { openBrowser } from "../../shared/windows-browser.mjs";

const test = base.extend<{ game: Page }>({
  game: async ({ page, viewport }, use, info) => {
    if (info.project.name !== "edge") { await use(page); return; }
    const windows = await openBrowser("edge", { timeoutMs: 48000 });
    try {
      const browser = await chromium.connectOverCDP(await windows.cdpAddress());
      const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport });
      await use(await context.newPage());
      await context.close();
    } finally { await windows.close(); }
  },
});
test("starts, draws, and asks nothing of other servers", async ({ game }, info) => {
  const problems: string[] = [];
  const outside: string[] = [];
  game.on("console", (message) => { if (message.type() === "error") problems.push(message.text()); });
  game.on("pageerror", (error) => problems.push(error.message));
  game.on("request", (request) => { if (!/^(http:\/\/localhost:4181|data:|blob:)/.test(request.url())) outside.push(new URL(request.url()).origin); });
  await game.goto("/");
  await expect(game.locator("#state")).toHaveText("Ready");
  expect(problems).toEqual([]);
  expect(outside).toEqual([]);
  const shots: string[] = [];
  for (let i = 0; i < 5; i += 1) { await game.evaluate((time) => (window as any).drawAt(time), i * 3); shots.push(await game.evaluate(() => (window as any).drawAt(2))); }
  await game.reload();
  await expect(game.locator("#state")).toHaveText("Ready");
  shots.push(await game.evaluate(() => (window as any).drawAt(2)));
  const runs = [];
  for (let i = 0; i < 5; i += 1) runs.push(await game.evaluate((frames) => (window as any).measure(frames), info.project.name === "edge" ? 300 : 8));
  console.log(info.project.name, await game.evaluate(() => (window as any).card), "different pictures:", new Set(shots).size, "ms:", runs.map((run: any) => run.ms.toFixed(2)).join(" "), "calls:", [...new Set(runs.map((run: any) => run.calls))].join(" "));
  mkdirSync(new URL("../out/", import.meta.url), { recursive: true });
  writeFileSync(new URL(`../out/${info.project.name}.png`, import.meta.url), Buffer.from(shots[0].split(",")[1], "base64"));
});
