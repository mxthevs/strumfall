// Presses the buttons of a check page (tests/pages/) in the installed Edge or Firefox on Windows, from WSL2, and fails
// if anything there does. Needs a build. Usage:
//   node scripts/windows/check-page.mjs edge|firefox audio|calibration|picture|playing [options]
//   --options seconds=20   for the page, which lists its own in its main.ts
//   --only "Long song"     presses only this button. Without it, all but those that need a person
//   --visible              opens a window that must stay in front. Only then do frame times count as a measurement
//   --memory               reads the memory of the browser every half minute, and 20 s after the end
//   --hosted               the copy of `pnpm run build:hosted`, served without our headers, as its host does
//   --minutes 30           the longest time that this may take. 10 if it is not given
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";
import { serve } from "../serve.mjs";
import { openBrowser } from "./browser.mjs";
import { memoryOf, windowOf } from "./processes.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    options: { type: "string", default: "" },
    only: { type: "string", default: "" },
    visible: { type: "boolean", default: false },
    memory: { type: "boolean", default: false },
    hosted: { type: "boolean", default: false },
    minutes: { type: "string", default: "10" },
  },
});
const [name, page] = positionals;
if (!name || !page) throw new Error("Name a browser and a page");

const NEEDS_A_PERSON = "Change the device";
const HOSTED = join(resolve(import.meta.dirname, "../.."), "dist-hosted");

/** Runs in the page. A hidden window is small, but the picture is to be drawn as large as on a full screen. */
function pretendFullScreen() {
  Object.defineProperties(screen, { width: { value: 1920 }, height: { value: 1080 } });
  Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080 });
}
/** Runs in the page, and gives its report. */
async function pressButtons(only, needsAPerson) {
  const rest = (ms) => new Promise((done) => setTimeout(done, ms));
  const buttons = () => [...document.querySelectorAll("#buttons button")];
  while (!buttons().length) await rest(50);
  const isWanted = ({ textContent }) => (only ? textContent.includes(only) : !textContent.includes(needsAPerson));
  for (const button of buttons().filter(isWanted)) {
    button.click();
    while (button.disabled) await rest(100);
  }
  return document.querySelector("pre").textContent;
}

/** Gives a function that ends it and reads once more. */
function watchMemory(profileName) {
  const started = Date.now();
  const read = () => {
    const { total, kinds } = memoryOf(profileName);
    console.log(`After ${Math.round((Date.now() - started) / 1000)} s: ${total} MB ${JSON.stringify(kinds)}`);
  };
  const timer = setInterval(read, 30_000);
  return async () => {
    clearInterval(timer);
    await wait(20_000);
    read();
  };
}

const server = await serve(values.hosted ? { withHeaders: false, folder: HOSTED } : {});
const browser = await openBrowser(name, { isHidden: !values.visible, limitMs: Number(values.minutes) * 60_000 });
try {
  const address = values.hosted ? "/" : `/checks/${page}/`;
  await browser.navigate(`${server.url}${address}?${values.options}`);
  const own = windowOf(browser.profileName);
  if (values.visible) await own.bringToFront();
  else await browser.evaluate(`(${pretendFullScreen})()`);
  const endMemory = values.memory ? watchMemory(browser.profileName) : null;
  const wanted = `${JSON.stringify(values.only)}, "${NEEDS_A_PERSON}"`;
  const report = await browser.evaluate(`(${pressButtons})(${wanted})`, { gesture: true });
  await endMemory?.();
  console.log(`${name}, ${values.visible ? "visible" : "hidden"} window\n${report}`);
  if (values.visible && !own.isInFront()) {
    console.log("FAIL Another window came to the front, so the frame times do not count");
    process.exitCode = 1;
  }
  if (report.includes("FAIL") || !report.includes("pass")) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
