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

test("carries the licenses of its packages (AC-3)", async ({ page, server }) => {
  const answer = await page.request.get(`${server.url}/licenses.txt`);
  const text = await answer.text();
  expect(text).toMatch(/^preact [\d.]+ \(MIT\)$/m);
  expect(text).toMatch(/^vite [\d.]+ \(MIT\)$/m);
  expect((await page.request.get(`${server.url}/licenses.json`)).status()).toBe(404);
});
