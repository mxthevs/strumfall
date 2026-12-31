// The screens of the game with a real folder (SPEC-008). All content is synthetic.
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";
import { chartWith, iniOf } from "../library/files";
import { goBack, openScreen } from "./screens";
import { test as base } from "./server";

const SOUND = fileURLToPath(new URL("../fixtures/audio/song.ogg", import.meta.url));

const test = base.extend<{ folder: string }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright demands a pattern as the first parameter
  folder: async ({}, use) => {
    const folder = mkdtempSync(join(tmpdir(), "strumfall-setlist-"));
    await use(folder);
    rmSync(folder, { recursive: true, force: true });
  },
});

type Written = { folder: string; name: string; number: number; about?: Record<string, string> };
/** A song with a chart, a picture, and a sound that can be played. */
function writeSong({ folder, name, number, about = {} }: Written) {
  const place = join(folder, `${number}`);
  mkdirSync(place);
  writeFileSync(join(place, "notes.chart"), chartWith(number));
  copyFileSync(SOUND, join(place, "song.ogg"));
  const facts = { name, artist: "Test Fixture", diff_guitar: "3", ...about };
  writeFileSync(join(place, "song.ini"), iniOf(facts));
  writeFileSync(join(place, "album.png"), PICTURE);
}
/** From the library to the list, with the songs of the folder. */
async function addSongs(page: Page, url: string, folder: string) {
  await page.goto(`${url}/library`);
  await page.locator("input[type=file]").first().setInputFiles(folder);
  await expect(page.getByText(/^Done\./)).toBeVisible();
  await goBack(page);
  await openScreen(page, "Songs");
  await expect(page.getByRole("listbox", { name: "Songs" })).toBeFocused();
}

/** The smallest PNG picture: one gray pixel. */
const PICTURE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==",
  "base64",
);

/** From the song to the last step, with what is offered first. */
async function chooseUsualPart(page: Page) {
  for (const name of ["Instrument", "Difficulty"]) {
    await expect(page.getByRole("listbox", { name })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page.getByText("Ready, 1 file")).toBeVisible();
}

/** What the game has saved about the last song, as text. Empty if there is nothing yet. */
const savedChoice = (page: Page) => {
  return page.evaluate(async () => {
    const [{ name = "" } = {}] = await indexedDB.databases();
    const database = await new Promise<IDBDatabase>((done, fail) => {
      const request = indexedDB.open(name);
      request.onsuccess = () => done(request.result);
      request.onerror = () => fail(request.error);
    });
    let found = "";
    for (const store of database.objectStoreNames) {
      const value = await new Promise<unknown>((done) => {
        const request = database.transaction(store).objectStore(store).get("setlist-choice");
        request.onsuccess = () => done(request.result);
      });
      if (value) found = JSON.stringify(value);
    }
    database.close();
    return found;
  });
};

test("from an empty game to a chosen song, which is chosen again after a reload (AC-1, AC-7, AC-19)", async ({
  page,
  server,
  folder,
}) => {
  for (const [i, name] of ["Alpha", "Beta", "Gamma"].entries()) writeSong({ folder, name, number: i + 1 });
  await page.goto(server.url);
  await openScreen(page, "Songs");
  await page.getByRole("button", { name: "Open the library" }).click();
  await page.locator("input[type=file]").first().setInputFiles(folder);
  await expect(page.getByText(/^Done\./)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("listbox")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const chosen = page.getByRole("listbox").getByRole("option", { selected: true });
  await expect(chosen).toContainText("Beta");
  await expect(page.getByRole("img", { name: "Intensity 3 of 6" })).toBeVisible();
  await expect(page.locator("img.cover")).toBeVisible();
  expect(await page.locator("img.cover").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1);
  await expect.poll(() => savedChoice(page)).not.toBe(""); // Saved when the list has rested for a moment
  await page.reload();
  await expect(chosen).toContainText("Beta");
  await expect(page.getByRole("listbox")).toBeVisible(); // The same screen, by its address (AC-23)
});

test("every address of a screen is served with the headers, and a missing file is not (AC-23)", async ({
  page,
  server,
}) => {
  for (const [address, title] of [
    ["/songs", "Songs"],
    ["/library", "Library"],
    ["/about", "About"],
  ] as const) {
    const response = await page.goto(server.url + address);
    expect(response?.headers()["content-security-policy"]).toContain("default-src");
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(address);
  }
  expect((await page.request.get(`${server.url}/assets/nothing.js`)).status()).toBe(404);
});

test("from the list to the last step, which has checked the files (AC-9, AC-10)", async ({ page, server, folder }) => {
  writeSong({ folder, name: "Alpha", number: 1 });
  await addSongs(page, server.url, folder);
  await page.keyboard.press("Enter");
  await chooseUsualPart(page);
  await page.goBack();
  await expect(page.getByRole("listbox", { name: "Songs" })).toBeFocused();
});

/** Three songs, and the main menu with its player. */
async function showPlayer(page: Page, url: string, folder: string) {
  for (const [i, name] of ["Alpha", "Beta", "Gamma"].entries()) writeSong({ folder, name, number: i + 1 });
  await addSongs(page, url, folder);
  await goBack(page);
  const player = page.getByRole("region", { name: "Music" }); // Only one: strict locators refuse several
  await expect(player).toBeVisible();
  return player;
}

test("the main menu leads to the song of its player (AC-33)", async ({ page, server, folder }) => {
  const player = await showPlayer(page, server.url, folder);
  const text = await player.getByRole("button", { name: "Show in the song list" }).innerText();
  const [name] = text.match(/Alpha|Beta|Gamma/i) ?? [];
  if (!name) throw new Error("The player names no song");
  await page.keyboard.press("s");
  const chosen = page.getByRole("listbox", { name: "Songs" }).getByRole("option", { selected: true });
  await expect(chosen).toContainText(new RegExp(name, "i"));
});

test("the main menu plays, and remembers a pause (AC-31, AC-32)", async ({ page, server, folder, browserName }) => {
  test.skip(browserName !== "chromium", "Playwright's Firefox may have no sound output, and then nothing can play");
  const player = await showPlayer(page, server.url, folder);
  await expect(player.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.keyboard.press("p");
  await expect(player.getByRole("button", { name: "Play" })).toBeVisible();
  await openScreen(page, "Songs");
  await goBack(page);
  await expect(player.getByRole("button", { name: "Play" })).toBeVisible();
  await page.keyboard.press("n");
  await expect(player.getByRole("button", { name: "Pause" })).toBeVisible();
});

test("the preview stays off after a reload (AC-21)", async ({ page, server, folder }) => {
  writeSong({ folder, name: "Alpha", number: 1 });
  await addSongs(page, server.url, folder);
  const preview = page.getByRole("checkbox", { name: "Play a preview of the chosen song" });
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(preview).toBeChecked();
  await preview.click();
  await expect.poll(() => savedChoice(page)).toContain('"hasPreview":false');
  await page.reload();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await expect(preview).not.toBeChecked();
});

test("nothing of a song or a search is told, and markup is only text (AC-14)", async ({ page, server, folder }) => {
  const secret = "Zebrafink";
  const about = { artist: secret, album: secret, genre: secret, charter: secret, year: secret };
  writeSong({ folder, name: `<img src=${secret}>`, number: 1, about });
  const told: string[] = [];
  page.on("console", (message) => told.push(message.text()));
  page.on("request", (request) => told.push(`${request.url()} ${request.postData() ?? ""}`));
  await addSongs(page, server.url, folder);
  await page.getByRole("searchbox").fill(secret);
  await expect(page.getByRole("option", { selected: true })).toContainText(`<img src=${secret}>`);
  await page.getByRole("option", { selected: true }).click();
  await expect(page.getByRole("heading", { name: `<img src=${secret}>` })).toBeVisible();
  await chooseUsualPart(page);
  told.push(page.url(), await page.title());
  await page.goto(`${server.url}/about`);
  await page.getByRole("button", { name: "Open the log" }).click();
  told.push(await page.getByRole("textbox", { name: "Log" }).inputValue());
  for (const text of told) expect(decodeURIComponent(text)).not.toContain(secret);
});

/** What cannot be reached or lies on something else. In a small window, the page may scroll down, but not sideways. */
const findMisplaced = (page: Page) => {
  return page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push("the page is too wide");
    const seen = (element: Element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    for (const control of document.querySelectorAll("button, input, [role=combobox], h1, h2, .hints li")) {
      if (!seen(control)) continue;
      control.scrollIntoView({ block: "nearest" });
      // The bars of the main menu begin outside on purpose, so what they say counts
      const words = document.createRange();
      words.selectNodeContents(control);
      const { left, right, top, bottom } = (control.closest("nav") ? words : control).getBoundingClientRect();
      const name = control.getAttribute("aria-label") ?? control.textContent;
      if (left < -1 || right > innerWidth + 1 || top < -1 || bottom > innerHeight + 1) found.push(`outside: ${name}`);
      const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
      if (!hit || !(control.contains(hit) || hit.contains(control))) found.push(`covered: ${name}`);
    }
    return found;
  });
};

for (const [width, height] of [
  [1280, 720],
  [1920, 1080],
  [2560, 1440],
  [1000, 700],
  [640, 360], // Like 1280×720 with everything enlarged to 200%
] as const) {
  test(`every control can be reached at ${width}×${height} (AC-16)`, async ({ page, server, folder }) => {
    await page.setViewportSize({ width, height });
    const long = "A Very Long Title That Goes On and On Without Ever Coming to Its End, Part ";
    for (const number of [1, 2, 3]) writeSong({ folder, name: `${long}${number}`, number, about: { artist: long } });
    await page.goto(server.url);
    const misplaced: Record<string, string[]> = { menu: await findMisplaced(page) };
    await addSongs(page, server.url, folder);
    misplaced.songs = await findMisplaced(page);
    await page.getByRole("button", { name: "Filters", exact: true }).click();
    const filters = page.getByRole("group", { name: "Show only songs with" });
    await filters.getByRole("checkbox").last().scrollIntoViewIfNeeded();
    await expect(filters.getByRole("checkbox").last()).toBeInViewport();
    await page.getByRole("button", { name: "Close the filters" }).click();
    await page.getByRole("option", { selected: true }).click();
    for (const step of ["instrument", "difficulty", "check"]) {
      misplaced[step] = await findMisplaced(page);
      if (step !== "check") await page.keyboard.press("Enter");
    }
    await page.goto(`${server.url}/library`);
    misplaced.library = await findMisplaced(page);
    await page.goto(`${server.url}/about`);
    misplaced.about = await findMisplaced(page);
    expect(Object.entries(misplaced).filter(([, found]) => found.length)).toEqual([]);
  });
}

test("with reduced motion, nothing on the screens moves (AC-13)", async ({ page, server, folder }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const number of [1, 2, 3]) writeSong({ folder, name: `Song ${number}`, number });
  const moving = () => page.evaluate(() => document.getAnimations().length);
  await page.goto(server.url);
  expect(await moving()).toBe(0);
  await addSongs(page, server.url, folder);
  await page.keyboard.press("End");
  await expect(page.getByRole("status")).toContainText("Song 3 of 3");
  const place = () => page.locator(".moving-rows").evaluate((rows) => rows.getBoundingClientRect().top);
  const before = await place();
  expect(await moving()).toBe(0);
  await page.waitForTimeout(200); // A list that glides would still be on its way
  expect(await place()).toBe(before);
});
