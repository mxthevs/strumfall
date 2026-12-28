// Plays a dense synthetic song on the highway in the installed Edge or Firefox on Windows, from WSL2, with a player that
// hits everything, and judges it by the limits of N-3 and N-5 (SPEC-001, AC-24 and AC-25). Needs a build.
// Usage: node scripts/windows-picture-check.mjs edge|firefox [seconds] [resolution] [busy] [visible]
//   busy: milliseconds of extra work in every frame, to miss frames on purpose
//   visible: opens a window, which must stay in front. Only then do the frame times count as a measurement
import { readFileSync } from "node:fs";
import { openBrowser } from "../../prototypes/shared/windows-browser.mjs";
import { chart } from "../tests/formats/build-files.ts";
import { installPlayer } from "../tests/scripted-player.ts";
import { serve } from "./serve.mjs";

const [name = "edge", length = "60", resolution = "automatic", busy = "0", window = "hidden"] = process.argv.slice(2);
const seconds = Number(length);
const stems = ["song", "guitar", "rhythm", "bass", "keys", "crowd", "vocals", "drums"];
const sound = readFileSync(new URL("../tests/fixtures/audio/bass.mp3", import.meta.url)).toString("base64");
const keys = ["KeyA", "KeyS", "KeyJ", "KeyK", "KeyL"];

// Eight notes in a second at 120 BPM: chords, open notes, and a sustain in every other bar. A third belong to star power
const lines = [];
const script = [];
let hits = 0;
for (let i = 0; i < (seconds - 4) * 8; i++) {
  const tick = (i + 1) * 48;
  const at = (i + 1) / 8;
  const place = i % 32;
  if (place === 0) lines.push(`${tick} = S 2 512`);
  if (place > 0 && place < 8) continue; // Below the sustain
  hits++;
  const held = place === 0 ? 0.85 : 0.06;
  if (i % 9 === 8) {
    lines.push(`${tick} = N 7 ${place === 0 ? 336 : 0}`);
    script.push([at, "ArrowDown"]);
    continue;
  }
  const low = (i * 3) % 4;
  for (const fret of [low, low + 1]) lines.push(`${tick} = N ${fret} ${place === 0 ? 336 : 0}`);
  const chord = [keys[low], keys[low + 1]];
  script.push([at, ...chord.map((key) => `+${key}`), "ArrowDown"], [at + held, ...chord.map((key) => `-${key}`)]);
}

const server = await serve();
const browser = await openBrowser(name, { headless: window !== "visible", timeoutMs: (seconds + 60) * 1000 });
try {
  await browser.navigate(server.url);
  await browser.evaluate(`(async () => {
    (${installPlayer})();
    script = ${JSON.stringify(script)};
    // A hidden window is small. The picture is drawn as large as on a full screen anyway
    if (${window !== "visible"}) Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 });
    const find = async (query, fits = () => true) => {
      for (;;) {
        const found = [...document.querySelectorAll(query)].find(fits);
        if (found) return found;
        await new Promise((done) => setTimeout(done, 20));
      }
    };
    const button = (name) => find("button", (each) => (each.ariaLabel ?? each.textContent) === name);
    const once = Uint8Array.from(atob("${sound}"), (each) => each.charCodeAt(0));
    const files = new DataTransfer();
    files.items.add(new File([${JSON.stringify(chart({ ExpertSingle: lines.join("\n") }))}], "notes.chart"));
    for (const stem of ${JSON.stringify(stems)}) {
      files.items.add(new File(new Array(${Math.ceil(seconds / 3)}).fill(once), stem + ".mp3"));
    }
    const input = await find("input[type=file]");
    input.files = files.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    (await button("Song without a name")).click();
    (await button("Lead guitar, Expert")).click();
    await button("Play");
    const choice = await find("select");
    choice.value = ${JSON.stringify(resolution)};
    choice.dispatchEvent(new Event("change", { bubbles: true }));
    const frame = () => {
      if (document.querySelector(".stage")) for (const end = performance.now() + ${Number(busy)}; performance.now() < end; );
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  })()`);
  await browser.evaluate(
    `[...document.querySelectorAll("button")].find((each) => each.textContent === "Play").click()`,
    { gesture: true },
  );
  const report = await browser.evaluate(`(async () => {
    const isOver = () => /over|Paused|did not|cannot/.test(document.querySelector(".play-text").textContent);
    while (!isOver()) await new Promise((done) => setTimeout(done, 100));
    [...document.querySelectorAll("button")].find((each) => each.textContent === "Diagnostic report").click();
    await new Promise((done) => setTimeout(done, 100));
    return document.querySelector("textarea").value;
  })()`);
  console.log(`${name}, ${seconds} s, ${window} window, ${busy} ms of extra work in every frame`);
  for (const topic of ["Song clock", "Pauses", "Picture"]) {
    console.log(report.match(new RegExp(`^${topic}\\n(  .*\\n)*`, "m"))?.[0].trimEnd());
  }
  console.log(report.match(/ {2}To the end:.*/)?.[0] ?? "  Not played to the end");
  const number = (text) => Number(report.match(new RegExp(text))?.[1] ?? Number.NaN);
  const limits = {
    "all notes hit": report.includes(`To the end: Hits: ${hits}, Misses: 0`),
    "no pause": report.includes("Pauses: 0"),
    "99% of clock errors within 2 ms (N-3)": number("Error: .*99% below ([\\d.]+)") <= 2,
  };
  // With frames missed on purpose, the limits of N-5 cannot hold
  if (!Number(busy)) {
    limits["60 frames per second"] = number("change of resolution: .* s, ([\\d.]+) frames") >= 59.5;
    limits["99% of frames below 25 ms"] = number("change of resolution: .*99% below ([\\d.]+)") < 25;
    limits["at most 6 late frames in a minute"] = number("Longer than 25 ms: \\d+, ([\\d.]+)") <= 6;
    limits["no gap above 50 ms at the start"] = number("after a start: ([\\d.]+)") <= 50;
  }
  for (const [limit, holds] of Object.entries(limits)) console.log(`${holds ? "ok  " : "FAIL"} ${limit}`);
  if (Object.values(limits).includes(false)) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
