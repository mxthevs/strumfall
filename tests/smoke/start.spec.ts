import { expect } from "@playwright/test";
import { test } from "./server";

test("starts without an error, isolated, and keeps to itself (AC-21)", async ({ page, server }) => {
  const outside: string[] = [];
  const written: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(server.url)) outside.push(request.url());
  });
  page.on("console", (message) => written.push(message.text()));
  page.on("pageerror", (error) => written.push(error.message));
  await page.goto(server.url);
  await expect(page.getByRole("status")).toContainText("The game is ready");
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  expect(written).toEqual([]);
  expect(outside).toEqual([]);
  expect([...server.arrived]).toEqual([]);
});

test("shows its own typefaces, whatever the computer has", async ({ page, server }) => {
  await page.goto(server.url);
  await expect(page.getByRole("status")).toContainText("The game is ready");
  const loaded = await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((font) => font.load())); // Rejects if the security policy blocks one
    return [...document.fonts].map(({ family, status }) => `${family.replaceAll('"', "")}: ${status}`);
  });
  expect(loaded).toEqual(["League Gothic: loaded", "Sofia Sans Condensed: loaded", "JetBrains Mono: loaded"]);
});

test("carries the licenses of its packages and typefaces (AC-3)", async ({ page, server }) => {
  const answer = await page.request.get(`${server.url}/licenses.txt`);
  const text = await answer.text();
  expect(text).toMatch(/^preact [\d.]+ \(MIT\)$/m);
  expect(text).toMatch(/^vite [\d.]+ \(MIT\)$/m);
  for (const font of ["league-gothic", "sofia-sans-condensed", "jetbrains-mono"]) {
    expect(text).toContain(`\n${font} (OFL-1.1)\n\nCopyright 20`);
  }
  expect((await page.request.get(`${server.url}/licenses.json`)).status()).toBe(404);
});
