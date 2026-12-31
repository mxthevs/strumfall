import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { messages, openScreen } from "./screens";
import { test } from "./server";

const MARKER = "Private-Marker";

const openLog = async (page: Page) => {
  await openScreen(page, "About");
  await page.getByRole("button", { name: "Open the log" }).click();
  return page.getByRole("textbox").inputValue();
};

/** Every kind of problem that nobody expected, three times, each with the marker in its text. */
async function causeProblems(page: Page) {
  await page.evaluate((marker) => {
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        throw new Error(`${marker}/song.ini`);
      });
      setTimeout(() => void Promise.reject(new Error(`${marker}/notes.chart`)));
      const picture = new Image();
      picture.src = `http://localhost:9/${marker}-${i}.png`; // Refused by the policy, so nothing is requested
    }
  }, MARKER);
  await expect(messages(page)).toHaveCount(3);
  for (const item of await messages(page).all()) await expect(item).toContainText("(3 times)");
}

test("counts what nobody expected, with one message for each kind (AC-5)", async ({ page, server }) => {
  await page.goto(server.url);
  await causeProblems(page);
  const text = await openLog(page);
  expect(text).toContain("page: unexpected-error: 3");
  expect(text).toContain("page: forgotten-failure: 3");
  expect(text).toContain("page: blocked-by-policy: 3");
});

test("the log and the console hold no text of an error (AC-7)", async ({ page, server }) => {
  const written: string[] = [];
  page.on("console", (message) => written.push(message.text()));
  page.on("pageerror", (error) => written.push(error.message));
  // Playwright's browsers differ in how they grant access to the clipboard, so the test reads what the page hands over
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => {
      document.documentElement.dataset.copied = text;
    };
  });
  await page.goto(server.url);
  await causeProblems(page);
  const shown = await openLog(page);
  await page.getByRole("button", { name: "Copy" }).click();
  await expect(page.getByText("Copied.")).toBeVisible();
  const copied = await page.evaluate(() => document.documentElement.dataset.copied);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save to a file" }).click();
  const saved = readFileSync(await (await download).path(), "utf8");
  expect(copied).toBe(shown);
  expect(saved).toBe(shown);
  expect(shown).not.toContain(MARKER);
  // The browser itself reports what its policy refused. The game cannot stop that, and never asks for such an address
  const byTheGame = written.filter((text) => !/content.security.policy/i.test(text));
  expect(byTheGame.join("\n")).not.toContain(MARKER);
});

test("the log is empty after a reload (AC-8)", async ({ page, server }) => {
  await page.goto(server.url);
  await causeProblems(page);
  await page.reload();
  expect(await openLog(page)).not.toContain("page: ");
  await expect(messages(page)).toHaveCount(0);
});

test("the page says that the game did not start (AC-6)", async ({ page, server }) => {
  await page.route("**/*.js", (route) => route.abort());
  await page.goto(server.url);
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("The game did not start");
});

test("the page says so too if the game cannot draw itself (AC-6)", async ({ page, server }) => {
  await page.addInitScript(() => {
    // Only the title of the page, so that the game itself gets as far as drawing
    for (const name of ["createElement", "createElementNS"] as const) {
      const create = document[name] as (...values: unknown[]) => Element;
      Object.assign(document, {
        [name]: (...values: unknown[]) => {
          if (values.includes("h1")) throw new Error("Synthetic");
          return create.apply(document, values);
        },
      });
    }
  });
  await page.goto(server.url);
  await expect(page.getByRole("alert")).toBeVisible();
});

test("a game that starts does not say that it did not", async ({ page, server }) => {
  await page.goto(server.url);
  await expect(page.getByRole("status")).toContainText("The game is ready");
  await expect(page.getByText("did not start")).toHaveCount(0);
});
