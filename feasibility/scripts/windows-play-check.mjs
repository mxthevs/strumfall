// Plays a whole synthetic song in the installed Edge and Firefox on Windows, with their real sound output, from WSL2
// (SPEC-001, AC-18 in the browsers that Playwright cannot control). Needs a build.
// Usage: node scripts/windows-play-check.mjs edge|firefox
import { readFileSync } from "node:fs";
import { openBrowser } from "../../prototypes/shared/windows-browser.mjs";
import { chart } from "../tests/formats/build-files.ts";
import { installPlayer } from "../tests/scripted-player.ts";
import { serve } from "./serve.mjs";

const beats = 24; // At 120 BPM, on green and red in turns
const notes = Array.from({ length: beats }, (_, i) => `${(i + 1) * 192} = N ${i % 2} 0`).join("\n");
const script = Array.from({ length: beats }, (_, i) => {
  const fret = i % 2 ? "KeyS" : "KeyA";
  return [(i + 1) / 2, `+${fret}`, "ArrowDown", `-${fret}`];
});
const sound = readFileSync(new URL("../tests/fixtures/audio/song.ogg", import.meta.url)).toString("base64");

const server = await serve();
const browser = await openBrowser(process.argv[2] ?? "edge", { headless: true, timeoutMs: 60_000 });
try {
  await browser.navigate(server.url);
  await browser.evaluate(`(async () => {
    (${installPlayer})();
    script = ${JSON.stringify(script)};
    const button = async (name) => {
      for (;;) {
        const found = [...document.querySelectorAll("button")].find((each) => (each.ariaLabel ?? each.textContent) === name);
        if (found) return found;
        await new Promise((done) => setTimeout(done, 20));
      }
    };
    const files = new DataTransfer();
    files.items.add(new File([${JSON.stringify(chart({ ExpertSingle: notes }))}], "notes.chart"));
    files.items.add(new File([Uint8Array.from(atob("${sound}"), (each) => each.charCodeAt(0))], "song.ogg"));
    const find = () => document.querySelector("input[type=file]");
    while (!find()) await new Promise((done) => setTimeout(done, 20));
    const input = find();
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    (await button("Song without a name")).click();
    (await button("Lead guitar, Expert")).click();
    await button("Play");
  })()`);
  await browser.evaluate(
    `[...document.querySelectorAll("button")].find((each) => each.textContent === "Play").click()`,
    {
      gesture: true,
    },
  );
  const report = await browser.evaluate(`(async () => {
    const isOver = () => /over|Paused|did not/.test(document.querySelector(".play-text").textContent);
    while (!isOver()) await new Promise((done) => setTimeout(done, 100));
    [...document.querySelectorAll("button")].find((each) => each.textContent === "Diagnostic report").click();
    await new Promise((done) => setTimeout(done, 100));
    return document.querySelector("textarea").value;
  })()`);
  console.log(report);
  const passed =
    report.includes(`To the end: Hits: ${beats}, Misses: 0, Wrong strums: 0`) && report.includes("Pauses: 0");
  console.log(passed ? "pass" : "FAIL");
  if (!passed) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
