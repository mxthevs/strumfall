// The picture of the game in the real build, by its check page (tests/pages/picture/; SPEC-004). Its speed is judged
// only in installed browsers, because computers for tests have no graphics chip.
import { expect } from "@playwright/test";
import { test } from "./server";

test("a lost picture comes back, every problem reaches the log, and nothing leaves the page (AC-9, AC-12, AC-13)", async ({
  page,
  server,
}) => {
  test.setTimeout(90_000);
  const violations: string[] = [];
  await page.exposeFunction("noteViolation", (what: string) => violations.push(what));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", ({ violatedDirective }) => {
      (globalThis as unknown as { noteViolation: (what: string) => void }).noteViolation(violatedDirective);
    });
  });
  const printed: string[] = [];
  page.on("console", (message) => printed.push(message.text()));
  page.on("pageerror", (error) => printed.push(String(error)));
  await page.goto(`${server.url}/checks/picture/`);
  for (const name of ["Lost picture", "Problems"]) {
    await page.getByRole("button", { name }).click();
    await expect(page.getByRole("status")).toHaveText(new RegExp(`Finished: .*${name}`), { timeout: 40_000 });
  }
  const text = await page.locator("pre").innerText();
  expect(text).toMatch(/^pass Lost picture/m);
  expect(text).toMatch(/^pass Problems/m);
  expect(text).toMatch(/rendering: resolution-lowered fromLines=720 toLines=540$/m);
  expect(text.match(/^ +0\.000 s {2}rendering: [a-z-]+( fromLines=720 toLines=540)?$/gm)).toHaveLength(4);
  expect(printed.filter((line) => line.includes("THREE"))).toEqual([]);
  expect(violations).toEqual([]);
  expect([...server.arrived]).toEqual([]);
});
