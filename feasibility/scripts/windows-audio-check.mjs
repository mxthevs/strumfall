// Presses the buttons of the audio check in the installed Edge and Firefox on Windows, from WSL2 (SPEC-001, AC-8 to
// AC-10), and lets a made-up player calibrate (AC-15).
// Playwright cannot control these. Usage: node scripts/windows-audio-check.mjs edge|firefox [seconds of the long song]
// With 0 seconds, only the calibration runs.
import { openBrowser } from "../../prototypes/shared/windows-browser.mjs";
import { serve } from "./serve.mjs";

const [name = "edge", seconds = "300"] = process.argv.slice(2);
const server = await serve();
const browser = await openBrowser(name, { headless: true, timeoutMs: (Number(seconds) + 120) * 1000 });
async function check(page, buttons) {
  await browser.navigate(`${server.url}/audio-check/${page}`);
  for (let i = 0; i < buttons; i++) {
    const press = `(async () => {
      const find = () => document.querySelectorAll("button")[${i}];
      while (document.querySelectorAll("button").length < ${buttons}) await new Promise((done) => setTimeout(done, 50));
      find().click();
      while (find().disabled) await new Promise((done) => setTimeout(done, 100));
    })()`;
    await browser.evaluate(press, { gesture: true });
  }
  const report = await browser.evaluate(`document.querySelector("pre").textContent`);
  console.log(report);
  if (report.includes("FAIL") || !report.includes("pass")) process.exitCode = 1;
}
try {
  if (seconds !== "0") await check(`?seconds=${seconds}`, 4);
  for (const index of [0, 1]) await check(`calibration.html?case=${index}`, 1);
} finally {
  await browser.close();
  server.close();
}
