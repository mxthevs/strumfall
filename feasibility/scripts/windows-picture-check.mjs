// Plays a dense synthetic song on the highway in the installed Edge or Firefox on Windows, from WSL2, with the page
// checks/whole-game.html, which judges it by the limits of N-3 to N-5 (SPEC-001, AC-24 to AC-26). Needs a build.
// Usage: node scripts/windows-picture-check.mjs edge|firefox [seconds] [resolution] [busy] [visible|hidden] [hosted]
//   busy: milliseconds of extra work in every frame, to miss frames on purpose, or "once" for four seconds of it
//   visible: opens a window, which must stay in front. Only then do the frame times count as a measurement
//   hosted: the copy of `pnpm run build:hosted`, served as its host does, without our headers
import { join, resolve } from "node:path";
import { openBrowser } from "../../prototypes/shared/windows-browser.mjs";
import { serve } from "./serve.mjs";

const [name = "edge", length = "60", resolution = "automatic", busy = "0", window = "hidden", copy] =
  process.argv.slice(2);
const seconds = Number(length);
const isHosted = copy === "hosted";
const folder = join(resolve(import.meta.dirname, ".."), "dist-hosted");
const server = await serve(isHosted ? { withHeaders: false, folder } : {});
const browser = await openBrowser(name, { headless: window !== "visible", timeoutMs: (seconds + 60) * 1000 });
try {
  const page = `${isHosted ? "" : "/audio-check"}/whole-game.html?seconds=${seconds}&busy=${Number(busy) || 0}`;
  await browser.navigate(`${server.url}${page}`);
  await browser.evaluate(`(async () => {
    // A hidden window is small. The picture is drawn as large as on a full screen anyway
    if (${window !== "visible"}) Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 });
    while (document.getElementById("state").textContent !== "Ready.") await new Promise((done) => setTimeout(done, 50));
    document.getElementById("disturb").checked = ${busy === "once"};
    const choice = document.getElementById("resolution");
    choice.value = ${JSON.stringify(resolution)};
    choice.dispatchEvent(new Event("change"));
  })()`);
  await browser.evaluate(`document.getElementById("start").click()`, { gesture: true });
  const { state, result } = await browser.evaluate(`(async () => {
    const text = (id) => document.getElementById(id).textContent;
    while (!text("state").startsWith("Finished")) await new Promise((done) => setTimeout(done, 100));
    return { state: text("state"), result: text("result") };
  })()`);
  console.log(`${name}, ${seconds} s, ${window} window, extra work: ${busy}\n${state}\n${result}`);
  if (!state.includes("Every limit holds.")) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
