// The screens of the game with a real folder (SPEC-008). All content is synthetic.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { chartWith, iniOf } from "../library/files";
import { openScreen } from "./screens";
import { test } from "./server";

/** The smallest PNG picture: one gray pixel. */
const PICTURE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNoAAAAggCBd81ytgAAAABJRU5ErkJggg==",
  "base64",
);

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
}) => {
  const folder = mkdtempSync(join(tmpdir(), "strumfall-setlist-"));
  try {
    for (const [i, name] of ["Alpha", "Beta", "Gamma"].entries()) {
      mkdirSync(join(folder, name));
      writeFileSync(join(folder, name, "notes.chart"), chartWith(i + 1));
      writeFileSync(join(folder, name, "song.ogg"), name);
      writeFileSync(join(folder, name, "song.ini"), iniOf({ name, artist: "Test Fixture", diff_guitar: "3" }));
      writeFileSync(join(folder, name, "album.png"), PICTURE);
    }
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
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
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
