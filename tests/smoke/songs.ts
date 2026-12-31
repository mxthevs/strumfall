// Real song folders and the way through the menus to a song, for smoke tests. All content is synthetic.
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";
import { chartWith, iniOf } from "../library/files";
import { goBack, openScreen } from "./screens";
import { test as base } from "./server";

const SOUND = fileURLToPath(new URL("../fixtures/audio/song.ogg", import.meta.url));

/** The smallest PNG picture: one gray pixel. */
const PICTURE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==",
  "base64",
);

/** With an empty folder on the disk, which is gone afterwards. */
export const test = base.extend<{ folder: string }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright demands a pattern as the first parameter
  folder: async ({}, use) => {
    const folder = mkdtempSync(join(tmpdir(), "strumfall-setlist-"));
    await use(folder);
    rmSync(folder, { recursive: true, force: true });
  },
});

type Written = { folder: string; name: string; number: number; about?: Record<string, string>; chart?: string };
/** A song with a chart, a picture, and a sound that can be played. */
export function writeSong({ folder, name, number, about = {}, chart = chartWith(number) }: Written) {
  const place = join(folder, `${number}`);
  mkdirSync(place);
  writeFileSync(join(place, "notes.chart"), chart);
  copyFileSync(SOUND, join(place, "song.ogg"));
  const facts = { name, artist: "Test Fixture", diff_guitar: "3", ...about };
  writeFileSync(join(place, "song.ini"), iniOf(facts));
  writeFileSync(join(place, "album.png"), PICTURE);
}
/** From the library to the list, with the songs of the folder. */
export async function addSongs(page: Page, url: string, folder: string) {
  await page.goto(`${url}/library`);
  await page.locator("input[type=file]").first().setInputFiles(folder);
  await expect(page.getByText(/^Done\./)).toBeVisible();
  await goBack(page);
  await openScreen(page, "Songs");
  await expect(page.getByRole("listbox", { name: "Songs" })).toBeFocused();
}

/** From the song to the last step, with what is offered first. */
export async function chooseUsualPart(page: Page) {
  for (const name of ["Instrument", "Difficulty"]) {
    await expect(page.getByRole("listbox", { name })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeFocused();
  await expect(page.getByText("Ready, 1 file")).toBeVisible();
}
