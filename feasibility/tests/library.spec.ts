// Choosing a folder in the real build. The folder dialog itself needs a person in Firefox and Safari (AC-1).
import { readFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";
import { expected, marker, songFolders, writeFolders } from "./library/song-folders";

let server: Awaited<ReturnType<typeof serve>>;
let folder: string;
test.beforeAll(async () => {
  server = await serve();
  folder = writeFolders();
});
test.afterAll(() => {
  server.close();
  rmSync(dirname(folder), { recursive: true });
});

const status = (page: Page) => page.getByRole("status").first();
const choose = (page: Page, path: string) => page.getByLabel("Song folder").setInputFiles(path);
const rows = (page: Page) => page.getByRole("list", { name: "Songs" }).getByRole("listitem");
async function report(page: Page) {
  await page.getByRole("button", { name: "Diagnostic report" }).click();
  return page.getByRole("textbox").inputValue();
}

test("lists the songs of a folder, and opens one (AC-1)", async ({ page }) => {
  await page.goto(server.url);
  await choose(page, folder);
  await expect(status(page)).toHaveText("9 songs, 7 of them cannot be played.");
  await expect(rows(page)).toHaveCount(expected.length);
  for (const [i, [path, title, result]] of expected.entries()) {
    await expect(rows(page).nth(i)).toContainText(title);
    if (result.endsWith(".")) await expect(rows(page).nth(i)).toContainText(`${result} ${marker} songs/${path}`);
  }
  await page.getByRole("button", { name: `${marker} One` }).click();
  await expect(page.getByText("audio files with other names or formats")).toBeVisible();
  await page.getByRole("button", { name: "Lead guitar, Expert" }).click();
  await expect(
    page.getByText("Chosen: Lead guitar, Expert, 2 notes. The notes come with a later step, but the sound plays."),
  ).toBeVisible();

  await expect(page.getByRole("heading", { name: `${marker} One (${marker} Artist)`, exact: true })).toBeVisible();

  // The same folder again, which some browsers would not notice
  await choose(page, folder);
  await expect(page.getByText("Chosen:")).toBeHidden();
  await expect(rows(page)).toHaveCount(expected.length);
});

test("says that it is loading, and opens a song meanwhile (AC-2)", async ({ page }) => {
  await page.addInitScript(() => {
    // Requests to remember a folder that never get an answer, as in SPK-024
    const never = () => new Promise<never>(() => {});
    Object.defineProperty(navigator.storage, "persist", { value: never });
    Object.defineProperty(navigator.storage, "getDirectory", { value: never });
    Object.assign(globalThis, { showDirectoryPicker: never });
    if ("DataTransferItem" in globalThis) {
      Object.defineProperty(DataTransferItem.prototype, "getAsFileSystemHandle", { value: never });
    }
  });
  await page.route("**/import.worker*.js", async (route) => {
    const response = await route.fetch();
    const slow = `{
      const read = File.prototype.arrayBuffer;
      const arrived = new Promise((done) => new BroadcastChannel("files").addEventListener("message", done));
      File.prototype.arrayBuffer = async function () {
        if (/\\.mid$/i.test(this.name)) await arrived;
        return read.call(this);
      };
    }\n`;
    await route.fulfill({ response, body: slow + (await response.text()) });
  });
  await page.goto(server.url);
  await choose(page, folder);
  await expect(status(page)).toHaveText("Loading: 7 of 9 songs read...");
  await page.getByRole("button", { name: `${marker} One` }).click();
  await page.getByRole("button", { name: "Bass, Expert" }).click();
  await page.evaluate(() => new BroadcastChannel("files").postMessage("arrived"));
  await expect(status(page)).toHaveText("9 songs, 7 of them cannot be played.");
  await expect(page.getByText("Chosen: Bass, Expert, 1 notes.")).toBeVisible(); // Still open
});

test("tells nothing about the songs in the report or the console (AC-21)", async ({ page }) => {
  const written: string[] = [];
  page.on("console", (message) => written.push(message.text()));
  page.on("pageerror", (error) => written.push(error.message));
  await page.goto(server.url);
  await choose(page, folder);
  await expect(status(page)).toHaveText("9 songs, 7 of them cannot be played.");
  const shown = await report(page);
  for (const line of ["Result: done", "Songs found: 9", "Songs read: 9", "Songs with a problem: 7"]) {
    expect(shown).toContain(line);
  }
  expect(shown).toContain("The MIDI file is cut off. 1\n");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save" }).click();
  const saved = readFileSync(await (await download).path(), "utf8");
  await page.evaluate(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: async (text: string) => Object.assign(globalThis, { copied: text }),
    });
  });
  await page.getByRole("button", { name: "Copy" }).click();
  const copied = await page.evaluate(() => (globalThis as { copied?: string }).copied);
  expect(saved).toBe(shown);
  expect(copied).toBe(shown);
  for (const text of [shown, ...written]) {
    for (const secret of [marker, "Cut off", "Ordinary music"]) expect(text).not.toContain(secret);
  }
});

test("a folder without songs, and one that passes on no files", async ({ page }) => {
  const { "Pictures/cover.png": picture } = songFolders;
  if (!picture) throw new Error("The picture is missing");
  const other = writeFolders({ "cover.png": picture });
  await page.goto(server.url);
  await choose(page, other);
  await expect(status(page)).toContainText("This folder has no songs.");
  await choose(page, folder);
  await expect(rows(page)).toHaveCount(expected.length);
  await page.getByLabel("Song folder").evaluate((input) => input.dispatchEvent(new Event("change", { bubbles: true })));
  await expect(page.getByText("The browser passed on no files.")).toBeVisible();
  await expect(rows(page)).toHaveCount(expected.length);
  rmSync(dirname(other), { recursive: true });
});

test("a reader that cannot start is said and counted, instead of loading forever", async ({ page }) => {
  await page.route("**/import.worker*.js", (route) => route.abort());
  await page.goto(server.url);
  await choose(page, folder);
  await expect(status(page)).toHaveText("The game failed while it read this folder. Choose the folder again.");
  expect(await report(page)).toContain("import: could not read the folder: 1");
});

test("another folder replaces one that is still loading", async ({ page }) => {
  const { "One/notes.chart": notes, "One/song.ogg": song } = songFolders;
  if (!notes || !song) throw new Error("The song is missing");
  const many = Array.from({ length: 300 }, (_, i) => {
    return [
      [`${i}/notes.chart`, notes],
      [`${i}/song.ogg`, song],
    ];
  });
  const large = writeFolders(Object.fromEntries(many.flat()));
  await page.goto(server.url);
  await choose(page, large);
  await choose(page, folder);
  await expect(status(page)).toHaveText("9 songs, 7 of them cannot be played.");
  await expect(rows(page)).toHaveCount(expected.length);
  await choose(page, large); // In several groups of files
  await expect(status(page)).toHaveText("300 songs.");
  rmSync(dirname(large), { recursive: true });
});
