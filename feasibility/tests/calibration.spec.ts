// Calibration in the real build: F-26 to F-29 and AC-17. checks/calibration.ts covers a whole calibration.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { installPlayer, type PlayerWindow } from "../../tests/smoke/scripted-player";
import { skipWithoutSound } from "../../tests/smoke/sound";
import { serve } from "../scripts/serve.mjs";

let server: Awaited<ReturnType<typeof serve>>;
test.beforeAll(async () => {
  server = await serve();
});
test.afterAll(() => server?.close()); // Not there if everything was skipped

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const sound = (page: Page) => page.getByLabel("Sound, in milliseconds");
const picture = (page: Page) => page.getByLabel("Picture, in milliseconds");
const section = (page: Page) => page.getByRole("region", { name: "Calibration" });
async function report(page: Page) {
  await button(page, "Diagnostic report").click();
  const shown = await page.getByRole("textbox", { name: "Diagnostic report" }).inputValue();
  await button(page, "Close").click();
  return shown;
}

test("values set by hand survive a restart of the browser, and can be deleted (AC-17)", async ({
  browserName,
  playwright,
}) => {
  const profile = mkdtempSync(join(tmpdir(), "strumfall-profile-"));
  const open = async () => {
    const context = await playwright[browserName].launchPersistentContext(profile);
    const page = await context.newPage();
    await page.goto(server.url);
    return { context, page };
  };
  try {
    const first = await open();
    await expect(sound(first.page)).toHaveValue("0");
    await sound(first.page).fill("-40.5");
    await sound(first.page).press("ArrowUp"); // Belongs to the field here, and is no strum
    await expect(sound(first.page)).not.toHaveValue("-40.5");
    await sound(first.page).fill("-40.5");
    await picture(first.page).fill("-7"); // Only calibration never makes it negative
    await picture(first.page).press("Tab");
    await expect(first.page.getByText("Saved in this browser.")).toBeVisible();
    await picture(first.page).pressSequentially("5"); // Something else on the page changes while the player types
    await first.page.evaluate(() => dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA" })));
    await expect(picture(first.page)).toHaveValue("-75");
    await picture(first.page).press("Tab");
    await expect(first.page.getByText("Saved in this browser.")).toBeVisible(); // Or closing may come first
    await sound(first.page).fill("");
    await sound(first.page).press("Tab");
    await expect(sound(first.page)).toHaveValue("-40.5");
    await expect(first.page.getByText("Last strum or pause: none")).toBeVisible();
    await first.context.close();

    const second = await open();
    await expect(sound(second.page)).toHaveValue("-40.5");
    await expect(picture(second.page)).toHaveValue("-75");
    expect(await report(second.page)).toContain("In use: sound -40.5 ms, picture -75 ms");
    await button(second.page, "Delete the values").click();
    await expect(second.page.getByText("Deleted. Both values are zero.")).toBeVisible();
    await second.context.close();

    const third = await open();
    await expect(button(third.page, "Calibrate")).toBeVisible();
    await third.page.waitForTimeout(300);
    await expect(sound(third.page)).toHaveValue("0");
    await expect(picture(third.page)).toHaveValue("0");
    await third.context.close();
  } finally {
    rmSync(profile, { recursive: true });
  }
});

test("works with zeros if the browser saves nothing (F-29)", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("no", "SecurityError");
    };
  });
  await page.goto(server.url);
  await expect(sound(page)).toHaveValue("0");
  await sound(page).fill("12");
  await sound(page).press("Tab");
  await expect(page.getByText("This browser did not save the change.")).toBeVisible();
  await expect(sound(page)).toHaveValue("12");
  expect(await report(page)).toContain("storage: could not keep the settings: 4"); // Three readings and one change
});

test.describe("songs", () => {
  skipWithoutSound();

  test("a song without enough strums is repeated, and Escape starts it again (F-27)", async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(installPlayer);
    await page.goto(server.url);
    await page.evaluate(() => {
      // By the clock of the sound, because an output can need a while to start. The first four beats do not count
      const script = [4, 5, 6].map((beat) => [0.53 + beat * 0.6, "ArrowDown"]);
      Object.assign(globalThis, { script, again: true });
    });
    await button(page, "Calibrate").click();
    await expect(section(page)).toContainText("Song 1 of 10");
    await expect(section(page)).toContainText("Sound only");
    await expect(button(page, "Finish with the songs so far")).toBeHidden();
    await button(page, "Start this song").click();
    await expect(button(page, "Start this song")).toBeHidden();
    // Nothing can be paused before the output runs, which can take a while
    await page.waitForFunction(() => (globalThis as unknown as PlayerWindow).songs === 1);
    await page.keyboard.press("Escape");
    await expect(section(page)).toContainText("Paused. This song begins again.");
    await button(page, "Start this song").click();
    await expect(section(page)).toContainText("Only 3 of 24 beats had a strum, so this song is repeated.", {
      timeout: 25_000,
    });
    await expect(section(page)).toContainText("Song 1 of 10");
    expect(await report(page)).toMatch(
      /sound only: paused at 0\.0 s, the player\n +sound only: median -?[\d.]+ ms, scatter [\d.]+ ms, 3 of 24 beats, repeated/,
    );
    await button(page, "Cancel the calibration").click();
    await expect(button(page, "Calibrate")).toBeVisible();
    await expect(sound(page)).toHaveValue("0");
  });
});
