// Whole songs in the real build, played by a script (SPEC-009, AC-10 to AC-12, and AC-16).
import { expect, type Page } from "@playwright/test";
import { chart } from "../formats/build-files";
import { isGraphicsAdvice, leaveOutDrawing } from "./graphics";
import { installPlayer, type PlayerWindow, type Script } from "./scripted-player";
import { addSongs, chooseUsualPart, test, writeSong } from "./songs";
import { imitateMissingSound } from "./sound";

imitateMissingSound();
leaveOutDrawing();

// At 120 BPM: strum, chord, open, HOPO, tap, and a sustain that ends after the audio
const CHART = chart({
  ExpertSingle: `192 = N 0 0
384 = N 0 0
384 = N 2 0
576 = N 7 0
960 = N 3 0
1008 = N 4 0
1104 = N 1 0
1104 = N 6 0
1344 = N 0 192`,
});
const NOTES = 7;
const SCRIPT: Script = [
  [0.5, "+KeyA", "ArrowDown"],
  [1, "+KeyJ", "ArrowUp"],
  [1.2, "-KeyA", "-KeyJ"],
  [1.5, "ArrowDown"],
  [2.5, "+KeyK", "ArrowDown"],
  [2.625, "+KeyL"],
  [2.75, "-KeyK", "-KeyL"],
  [2.875, "+KeyS"],
  [3.2, "-KeyS"],
  [3.5, "+KeyA", "ArrowDown"],
  [4.1, "-KeyA"],
];
const SECRET = "Zebrafink";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const songs = (page: Page) => page.getByRole("listbox", { name: "Songs" });
const result = (page: Page) => page.getByRole("region", { name: "Result" });

async function prepare(page: Page, url: string, folder: string) {
  writeSong({ folder, name: SECRET, number: 1, about: { artist: SECRET }, chart: CHART });
  await page.addInitScript(installPlayer);
  await addSongs(page, url, folder);
  await page.keyboard.press("Enter");
  await chooseUsualPart(page);
  await page.evaluate((script) => Object.assign(globalThis as unknown as PlayerWindow, { script }), SCRIPT);
}

/** Continues if the test computer's own sound output jumps, as that of WSL2 does. */
async function playToTheEnd(page: Page) {
  const goOn = button(page, "Continue");
  for (;;) {
    await expect(result(page).or(goOn)).toBeVisible({ timeout: 20_000 });
    if (await result(page).isVisible()) return;
    await goOn.click();
  }
}

test("from the main menu to the result, with every note hit and nothing told (AC-10, AC-16)", async ({
  page,
  server,
  folder,
}) => {
  test.setTimeout(60_000);
  const told: string[] = [];
  page.on("console", (message) => told.push(message.text()));
  page.on("pageerror", (error) => told.push(error.message));
  page.on("request", (request) => told.push(`${request.url()} ${request.postData() ?? ""}`));
  await prepare(page, server.url, folder);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("img", { name: "Notes that move down" })).toBeVisible();
  await playToTheEnd(page);
  await expect(result(page)).toContainText(`${NOTES} of ${NOTES} notes hit`);
  await expect(result(page)).toContainText(`Longest combo${NOTES}`);
  await expect(button(page, "Play again")).toBeFocused();
  told.push(page.url());
  await page.keyboard.press("Escape");
  await expect(songs(page)).toBeFocused();
  await expect(songs(page).getByRole("option", { selected: true })).toContainText(SECRET);
  expect(told.filter((text) => decodeURIComponent(text).includes(SECRET))).toEqual([]);
  const outside = told.filter(
    (text) => !text.includes(server.url) && !isGraphicsAdvice(text) && !text.startsWith("blob:"),
  );
  expect(outside).toEqual([]);
});

test("pauses with Escape, keeps the settings, and leaves nothing behind (AC-8, AC-11, AC-12)", async ({
  page,
  server,
  folder,
}) => {
  await prepare(page, server.url, folder);
  await page.keyboard.press("Enter");
  await expect(button(page, "Pause")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button(page, "Continue")).toBeFocused();
  await page.getByRole("spinbutton", { name: "Timing" }).fill("-35");
  await page.getByRole("checkbox", { name: /Optional Strumming/ }).uncheck();
  await button(page, "Continue").click();
  await expect(button(page, "Pause")).toBeVisible();
  await page.goBack();
  await expect(songs(page)).toBeFocused();
  await expect.poll(() => page.workers().length).toBe(0);
  await expect(page.locator(".picture")).toBeHidden();
  await page.keyboard.press("Enter");
  await chooseUsualPart(page);
  await page.waitForTimeout(600); // Settings are saved when they have rested for a moment
  await page.reload();
  // Not the song (F-8). The browser may no longer have its files, but the settings are there
  for (const name of ["Instrument", "Difficulty"]) {
    await expect(page.getByRole("listbox", { name })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("spinbutton", { name: "Timing" })).toHaveValue("-35");
  await expect(page.getByRole("checkbox", { name: /Optional Strumming/ })).not.toBeChecked();
});
