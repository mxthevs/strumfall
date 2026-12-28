// Plays many songs in one session of the real build, in the installed Edge or Firefox on Windows, from WSL2, and reads
// the memory of all processes of the browser (SPEC-001, N-6). Every song pauses and continues once. Needs a build.
// Usage: node scripts/windows-memory-check.mjs edge|firefox [songs] [seconds of each]
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { openBrowser } from "../../prototypes/shared/windows-browser.mjs";
import { chart } from "../tests/formats/build-files.ts";
import { serve } from "./serve.mjs";

const [name = "edge", songs = "20", seconds = "75"] = process.argv.slice(2);
const stems = ["song", "guitar", "rhythm", "bass", "keys", "crowd", "vocals", "drums"];
const sound = readFileSync(new URL("../tests/fixtures/audio/bass.mp3", import.meta.url)).toString("base64");
const notes = Array.from({ length: Number(seconds) * 2 - 4 }, (_, i) => `${(i + 1) * 192} = N ${i % 5} 0`).join("\n");

const server = await serve();
const limit = Number(songs) * (Number(seconds) + 30) + 120;
const browser = await openBrowser(name, { headless: true, timeoutMs: limit * 1000 });
const text = () => browser.evaluate(`document.querySelector(".play-text")?.textContent ?? ""`);
const press = (label) => {
  return browser.evaluate(
    `(async () => {
      for (;;) {
        const found = [...document.querySelectorAll("button")].find((each) => (each.ariaLabel ?? each.textContent) === ${JSON.stringify(label)});
        if (found) { found.click(); return; }
        await new Promise((done) => setTimeout(done, 50));
      }
    })()`,
    { gesture: true },
  );
};
async function until(pattern) {
  for (;;) {
    const shown = await text();
    if (pattern.test(shown)) return;
    if (/did not|could not|because/.test(shown)) throw new Error(`Unexpected: ${shown}`);
    await wait(500);
  }
}
try {
  await browser.navigate(server.url);
  await browser.evaluate(`(async () => {
    while (!document.querySelector("input[type=file]")) await new Promise((done) => setTimeout(done, 50));
    const once = Uint8Array.from(atob("${sound}"), (each) => each.charCodeAt(0));
    const files = new DataTransfer();
    files.items.add(new File([${JSON.stringify(chart({ ExpertSingle: notes }))}], "notes.chart"));
    for (const stem of ${JSON.stringify(stems)}) {
      files.items.add(new File(new Array(${Math.ceil(Number(seconds) / 3)}).fill(once), stem + ".mp3"));
    }
    const input = document.querySelector("input[type=file]");
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  await press("Song without a name");
  await press("Lead guitar, Expert");
  for (let song = 1; song <= Number(songs); song++) {
    await press("Play");
    await wait((Number(seconds) / 2) * 1000);
    await press("Pause");
    await press("Continue");
    await wait((Number(seconds) / 2 - 12) * 1000);
    const { memoryMB, kinds } = browser.processTotals();
    console.log(`${name}, song ${song}: ${memoryMB} MB ${JSON.stringify(kinds)}`);
    await until(/over/);
  }
  await wait(20_000);
  console.log(`${name}, 20 s after the last song: ${browser.processTotals().memoryMB} MB`);
  await press("Diagnostic report");
  await wait(300);
  const report = await browser.evaluate(`document.querySelector("textarea").value`);
  console.log(report.match(/Audio\n[\s\S]*?Picture/)?.[0]);
} finally {
  await browser.close();
  server.close();
}
