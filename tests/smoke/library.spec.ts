// The library in the real game, with folders on the disk and nothing replaced (SPEC-007). All content is synthetic.
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { bytesOf, type Files, sng } from "../formats/build-files";
import { chartWith, iniOf } from "../library/files";
import { goBack, openScreen } from "./screens";
import { test as base } from "./server";

/** In every name, path, and value of these songs. It must not leave the page (AC-14). */
const SECRET = "Zebrafink";
const FILES: Files = {
  [`${SECRET} One/notes.chart`]: chartWith(1),
  [`${SECRET} One/song.ogg`]: "one",
  [`${SECRET} One/song.ini`]: iniOf({ name: `${SECRET} First`, artist: "<b>Some</b>one", charter: SECRET }),
  [`Deep/er/${SECRET} Two/notes.chart`]: chartWith(2),
  [`Deep/er/${SECRET} Two/song.ogg`]: "two",
  [`${SECRET} Boxed.sng`]: sng({ name: `${SECRET} Boxed` }, [
    ["notes.chart", chartWith(3)],
    ["song.ogg", "in the box"],
  ]),
  [`${SECRET} Silent/notes.chart`]: chartWith(4),
  [`${SECRET} Broken/notes.chart`]: `${SECRET} is not a chart`,
  [`${SECRET} Broken/song.ogg`]: "x",
  [`${SECRET} Holiday/tune.mp3`]: "ordinary music",
  [`${SECRET} One/.DS_Store`]: "x",
  "desktop.ini": "x",
};

function write(folder: string, files: Files) {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), bytesOf(content));
  }
}

/** Everything about the files on the disk that the game could have changed. */
const stateOf = (folder: string) => {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .sort()
    .map((path) => {
      const file = join(folder, path);
      const about = statSync(file);
      return about.isDirectory() ? path : `${path} ${about.mtimeMs} ${readFileSync(file, "latin1")}`;
    });
};

const test = base.extend<{ folder: string }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright demands a pattern as the first parameter
  folder: async ({}, use) => {
    const parent = mkdtempSync(join(tmpdir(), "strumfall-songs-"));
    const folder = join(parent, `${SECRET} songs`);
    write(folder, FILES);
    await use(folder);
    rmSync(parent, { recursive: true, force: true });
  },
});

const addFolder = (page: Page, folder: string) => page.locator("input[type=file]").first().setInputFiles(folder);
/** Songs in the table of the library. Its header and the lines of sections have no cells with a name. */
const songs = (page: Page) => page.locator(".library-songs td.name");
const show = (page: Page, view: RegExp) => page.locator(".views").getByRole("button", { name: view }).click();
const done = (page: Page) => page.getByText(/^Done\./);

async function expectAll(page: Page) {
  await expect(done(page)).toHaveText("Done. 5 songs: 5 new, 2 that cannot be played.");
  await expect(songs(page)).toHaveCount(3);
  await expect(songs(page)).toHaveText([`${SECRET} Boxed`, `${SECRET} First`, `${SECRET} Two`]);
  await show(page, /^Cannot be played/);
  await expect(page.getByRole("region", { name: /^Cannot be played/ }).getByRole("listitem")).toHaveCount(2);
  await show(page, /^Songs/);
}

test("adds a folder with the form, keeps it, and changes no file (AC-1, AC-9, AC-10)", async ({
  page,
  server,
  folder,
}) => {
  const before = stateOf(folder);
  await page.goto(server.url);
  await openScreen(page, "Library");
  await addFolder(page, folder);
  await expectAll(page);
  await page.getByRole("button", { name: `Remove: ${SECRET} Two` }).click();
  await expect(songs(page)).toHaveCount(2);
  await page.reload();
  await expect(songs(page)).toHaveCount(2);
  await show(page, /^Removed/);
  await expect(songs(page)).toHaveText([`${SECRET} Two`]);
  await expect(page.getByRole("region", { name: "Folders" })).toContainText("Add it again to open its songs");
  // The same folder again, in another place
  const moved = join(dirname(folder), "Elsewhere");
  renameSync(folder, moved);
  await addFolder(page, moved);
  await expect(done(page)).toBeVisible();
  expect(stateOf(moved)).toEqual(before);
});

test("a real drop is read, and the next page remembers the folder (AC-1, AC-6)", async ({
  page,
  server,
  folder,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium can be told to drop a folder from the disk");
  await page.goto(server.url);
  await openScreen(page, "Library");
  await expect(page.getByText("You have not added any songs yet.")).toBeVisible();
  const browser = await page.context().newCDPSession(page);
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"] as const) {
    await browser.send("Input.dispatchDragEvent", { type, x: 200, y: 200, data });
  }
  await expectAll(page);
  write(folder, { "New/notes.chart": chartWith(9), "New/song.ogg": "x" });
  await page.reload();
  await expect(done(page)).toHaveText("Done. 6 songs: 1 new, 2 that cannot be played.");
  await expect(songs(page)).toHaveCount(4);
});

test("a page that closes during an import leaves the library as it was (AC-4)", async ({
  context,
  page,
  server,
  folder,
}) => {
  await page.goto(server.url);
  await openScreen(page, "Library");
  await addFolder(page, folder);
  await expectAll(page);
  const many = join(dirname(folder), "Many");
  for (let i = 0; i < 400; i += 1) write(many, { [`${i}/notes.chart`]: chartWith(i + 10), [`${i}/song.ogg`]: "x" });
  await addFolder(page, many);
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.close();
  const next = await context.newPage();
  await next.goto(server.url);
  await openScreen(next, "Library");
  await expect(songs(next)).toHaveCount(3);
  await expect(next.getByRole("region", { name: "Folders" }).getByRole("listitem")).toHaveCount(1);
});

test("nothing of a song is in the log or leaves the page (AC-14)", async ({ page, server, folder }) => {
  const sent: string[] = [];
  const said: string[] = [];
  page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
  page.on("console", (message) => said.push(message.text()));
  await page.goto(server.url);
  await openScreen(page, "Library");
  await addFolder(page, folder);
  await expectAll(page);
  await goBack(page);
  await openScreen(page, "About");
  await page.getByRole("button", { name: "Open the log" }).click();
  const log = await page.getByRole("textbox", { name: "Log" }).inputValue();
  expect(log).toContain("library: no-audio songs=1");
  expect(log).toContain("formats: not-a-chart-file songs=1");
  for (const text of [log, ...sent, ...said]) expect(decodeURIComponent(text)).not.toContain(SECRET);
  expect(sent.every((request) => request.startsWith(server.url) || request.startsWith("blob:"))).toBe(true);
});

test("deleting everything also deletes the library (AC-11)", async ({ page, server, folder }) => {
  await page.goto(server.url);
  await openScreen(page, "Library");
  await addFolder(page, folder);
  await expectAll(page);
  await goBack(page);
  await openScreen(page, "About");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await page.getByRole("button", { name: "Yes, delete everything" }).click();
  await goBack(page);
  await openScreen(page, "Library");
  await expect(page.getByText("You have not added any songs yet.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("You have not added any songs yet.")).toBeVisible();
});
