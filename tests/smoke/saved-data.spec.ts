import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { messages, openScreen } from "./screens";
import { test } from "./server";

// The game has no setting yet, so a page with the same code saves for it (tests/pages/saved-data.ts)
const openCheck = async (page: Page, url: string, value: string) => {
  await page.goto(url);
  await expect(page.locator("#value")).toHaveText(value);
};
const save = async (page: Page, result: string) => {
  await page.getByRole("button", { name: "Save a new value" }).click();
  await expect(page.locator("#result")).toHaveText(result);
};
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();

/** Everything that this site has saved in this browser. */
const leftovers = (page: Page) => {
  return page.evaluate(async () => {
    const files: string[] = [];
    // Playwright's Firefox refuses this in a private window, and then there is nothing in it either
    const folder = await navigator.storage.getDirectory().catch(() => null);
    if (folder) for await (const name of folder.keys()) files.push(name);
    const databases: string[] = [];
    for (const { name = "" } of await indexedDB.databases()) {
      const database = await new Promise<IDBDatabase>((done, fail) => {
        const request = indexedDB.open(name);
        request.onsuccess = () => done(request.result);
        request.onerror = () => fail(request.error);
      });
      for (const store of database.objectStoreNames) {
        const keys = await new Promise<IDBValidKey[]>((done) => {
          const request = database.transaction(store).objectStore(store).getAllKeys();
          request.onsuccess = () => done(request.result);
        });
        databases.push(...keys.map((key) => `${name}/${store}/${key}`));
      }
      database.close();
    }
    return {
      databases,
      files,
      caches: await caches.keys(),
      cookies: document.cookie,
      local: localStorage.length,
      session: sessionStorage.length,
    };
  });
};
const NOTHING = { databases: [], files: [], caches: [], cookies: "", local: 0, session: 0 };

test("a saved setting is there after a restart of the browser (AC-10)", async ({ playwright, browserName, server }) => {
  const profile = mkdtempSync(join(tmpdir(), "strumfall-profile-"));
  try {
    for (const [before, result] of [
      ["none", "1"],
      ["1", "2"],
    ] as const) {
      const context = await playwright[browserName].launchPersistentContext(profile);
      const page = await context.newPage();
      await openCheck(page, `${server.url}/checks/`, before);
      await save(page, "saved");
      await expect(page.locator("#value")).toHaveText(result);
      await context.close();
    }
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
});

test("an old page lets go of the data for a newer game (AC-14)", async ({ context, page, server }) => {
  await openCheck(page, `${server.url}/checks/`, "none");
  await save(page, "saved");
  const old = await context.newPage();
  await old.goto(server.url);
  await expect(old.getByRole("status")).toContainText("The game is ready");
  const newer = await context.newPage();
  await openCheck(newer, `${server.url}/checks/?newer`, "1");
  await expect(messages(old)).toContainText("A newer version of the game");
  await expect(old.getByRole("button", { name: "Reload the page" })).toBeVisible();
  await old.reload(); // Still the old version, which now finds newer data (AC-13)
  await expect(messages(old)).toContainText("belongs to a newer version");
  await save(newer, "saved");
});

test("newer data that a reload does not solve can be given up for this version (AC-13)", async ({
  context,
  page,
  server,
}) => {
  const newer = await context.newPage();
  await openCheck(newer, `${server.url}/checks/?newer`, "none");
  await save(newer, "saved");
  await newer.close();

  const problem = messages(page);
  await page.goto(server.url);
  await expect(problem).toContainText("belongs to a newer version");
  await page.reload(); // The server still offers only this version
  await expect(problem).toContainText("If this message comes back");
  await expect(problem).toContainText('"Delete everything"');

  await openScreen(page, "About");
  await press(page, "Delete everything");
  await press(page, "Yes, delete everything");
  await expect(page.getByText("Everything that the game had saved in this browser is deleted.")).toBeVisible();
  await expect(problem).toHaveCount(0);
  await openCheck(page, `${server.url}/checks/`, "none");
  await save(page, "saved");
});

test("a page that does not let go is reported, and closing it is enough (AC-14)", async ({ context, page, server }) => {
  await openCheck(page, `${server.url}/checks/`, "none");
  await save(page, "saved");
  await press(page, "Hold the data and do not let go");
  await expect(page.locator("#result")).toHaveText("holding");
  const newer = await context.newPage();
  await newer.goto(`${server.url}/checks/?newer`);
  await expect(newer.locator("#problems")).toHaveText("busy-in-another-page", { timeout: 3000 });
  await expect(newer.locator("#value")).toHaveText("not read yet");
  await page.close();
  await expect(newer.locator("#value")).toHaveText("1");
  await expect(newer.locator("#problems")).toHaveText("busy-in-another-page (solved)");
});

test("deletes everything, also with a second page that tries to save (AC-17)", async ({ context, page, server }) => {
  const other = await context.newPage();
  await openCheck(other, `${server.url}/checks/`, "none");
  await save(other, "saved");
  await page.goto(server.url);
  await openScreen(page, "About");
  await press(page, "Delete everything");
  await press(page, "Cancel");
  await expect(page.getByText("cannot be undone")).toHaveCount(0);
  await other.reload();
  await expect(other.locator("#value")).toHaveText("1");

  await press(page, "Delete everything");
  await press(page, "Yes, delete everything");
  await expect(page.getByText("is deleted")).toBeVisible();
  await expect(other.locator("#problems")).toHaveText("deleted-in-another-page");
  await save(other, "not saved");
  expect(await leftovers(page)).toEqual(NOTHING);
  await expect(messages(page)).toHaveCount(0);
});

test("starts in a browser that refuses to open a database (AC-18)", async ({ page, server }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("refused", "SecurityError");
    };
  });
  await page.goto(server.url);
  await expect(page.getByRole("status")).toContainText("The game is ready");
  await expect(messages(page)).toContainText("does not let the game save");
});
