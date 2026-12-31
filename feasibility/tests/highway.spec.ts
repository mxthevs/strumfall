// The highway in the real build: that it is drawn (AC-23), and its resolution (F-33).
import { readFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { chart } from "../../tests/formats/build-files";
import { installNoDrawing, isGraphicsAdvice } from "../../tests/smoke/graphics";
import { installOutput } from "../../tests/smoke/scripted-player";
import { serve } from "../scripts/serve.mjs";
import { writeFolders } from "./library/song-folders";

// The real sound output of a busy test computer can jump, and the song would pause while a test looks at the picture
test.beforeEach(({ page }) => page.addInitScript(installOutput, 1));

let server: Awaited<ReturnType<typeof serve>>;
let folder: string;
test.beforeAll(async () => {
  server = await serve();
  folder = writeFolders({
    // The last note comes after two minutes. A song that ends by itself takes its buttons away, and a computer that
    // draws slowly may only then click them
    "Song/notes.chart": new TextEncoder().encode(
      chart({ ExpertSingle: "0 = N 0 0\n192 = N 7 192\n384 = N 2 0\n46080 = N 0 0" }),
    ),
    "Song/song.ogg": new Uint8Array(readFileSync(new URL("../../tests/fixtures/audio/song.ogg", import.meta.url))),
  });
});
test.afterAll(() => {
  server?.close();
  if (folder) rmSync(dirname(folder), { recursive: true });
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const resolution = (page: Page) => page.getByRole("combobox", { name: /^Resolution/ });
async function open(page: Page) {
  await page.goto(server.url);
  await page.getByLabel("Song folder").setInputFiles(folder);
  await button(page, "Song").click();
  await button(page, "Lead guitar, Expert").click();
}
/** Starts the song, and ends it once its picture is there. */
async function playBriefly(page: Page, whilePlaying = async () => {}) {
  await button(page, "Play").click();
  await expect(page.getByRole("img", { name: "Notes that move down" })).toBeVisible({ timeout: 20_000 });
  await whilePlaying();
  await button(page, "End the song").click();
  await button(page, "Diagnostic report").click();
  const report = await page.getByRole("textbox", { name: "Diagnostic report" }).inputValue();
  await button(page, "Close").click();
  return report;
}

test("the highway is drawn, at the step that the player fixed and that is kept", async ({ page }) => {
  test.setTimeout(60_000);
  const written: string[] = [];
  page.on("console", (message) => {
    if (!isGraphicsAdvice(message.text())) written.push(message.text());
  });
  await open(page);
  await expect(resolution(page)).toHaveValue("automatic");
  await resolution(page).selectOption("540");
  await page.waitForTimeout(300); // The browser is still writing it, and says nothing on the page
  await open(page);
  await expect(resolution(page)).toHaveValue("540");
  const report = await playBriefly(page, async () => {
    // Behind the game's own frame, so what it drew is still there to read
    const brightest = await page.evaluate(() => {
      return new Promise<number>((done) => {
        requestAnimationFrame(() => {
          const gl = document.querySelector<HTMLCanvasElement>(".stage canvas")?.getContext("webgl2");
          if (!gl) throw new Error("No picture");
          const row = new Uint8Array(gl.drawingBufferWidth * 4);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          const y = Math.floor(gl.drawingBufferHeight * 0.17); // Across the frets
          gl.readPixels(0, y, gl.drawingBufferWidth, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
          done(row.reduce((most, value, i) => (i % 4 === 3 ? most : Math.max(most, value)), 0));
        });
      });
    });
    expect(brightest).toBeGreaterThan(100);
  });
  expect(report).toContain("Drawing: 960 x 540, resolution: 540");
  expect(report).toContain("Changes of resolution: 0");
  expect(report).toContain("Errors\n  None");
  expect(written).toEqual([]);
});

test("a measurement chooses a step that fits into the window, and the browser keeps it", async ({ page }) => {
  await page.addInitScript(installNoDrawing);
  await open(page);
  await button(page, "Play").click(); // Given up at once, so the next start must wait for its preparation
  await button(page, "End the song").click();
  // Which of the two depends on the computer. The choice itself is tested with made-up times
  const [, height] = /Drawing: (?:960|1280) x (540|720), resolution: automatic/.exec(await playBriefly(page)) ?? [];
  const saved = () => {
    return page.evaluate(() => {
      return new Promise((done) => {
        const opening = indexedDB.open("strumfall");
        opening.onsuccess = () => {
          const reading = opening.result.transaction("settings").objectStore("settings").get("resolution");
          reading.onsuccess = () => done(reading.result);
        };
      });
    });
  };
  await expect.poll(saved).toEqual({ level: "high", width: 1280, height: Number(height) });
});

test("a paused song stays in sight until it goes on", async ({ page }) => {
  await page.addInitScript(installNoDrawing);
  await open(page);
  await button(page, "Play").click();
  await expect(page.getByText("Starts in")).toBeVisible({ timeout: 20_000 });
  await button(page, "Pause").click();
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".stage canvas");
    const seen = { count: 0 };
    Object.assign(globalThis, { seen });
    new MutationObserver(() => {
      if (!canvas?.isConnected || canvas.hidden || !canvas.closest(".stage")) seen.count++;
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await button(page, "Continue").click();
  await expect(page.getByText("Starts in")).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => (globalThis as unknown as { seen: { count: number } }).seen.count)).toBe(0);
});

test("a picture that the browser takes away pauses the song, and the next start draws again", async ({ page }) => {
  await page.addInitScript(installNoDrawing);
  await open(page);
  await button(page, "Play").click();
  await expect(page.getByText("Starts in")).toBeVisible({ timeout: 20_000 });
  const lose = () => {
    return page.evaluate(() => {
      const gl = document.querySelector<HTMLCanvasElement>(".stage canvas")?.getContext("webgl2");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    });
  };
  await lose();
  await expect(page.locator(".play-text")).toContainText("Paused, because the browser stopped drawing.");
  await button(page, "Continue").click();
  await expect(page.getByText("Starts in")).toBeVisible({ timeout: 20_000 });
  const isLost = await page.evaluate(() => {
    return document.querySelector<HTMLCanvasElement>(".stage canvas")?.getContext("webgl2")?.isContextLost();
  });
  expect(isLost).toBe(false);
});

test("says so if the browser offers no WebGL 2", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await open(page);
  await button(page, "Play").click();
  await expect(page.locator(".play-text")).toContainText("This browser cannot draw the notes", { timeout: 10_000 });
  await expect(button(page, "Try again")).toBeVisible();
});
