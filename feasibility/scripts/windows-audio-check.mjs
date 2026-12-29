// Presses the buttons of the game's audio check in the installed Edge and Firefox on Windows, from WSL2 (SPEC-003, AC-1,
// AC-6, AC-7, AC-12, and AC-13), and lets a made-up player calibrate (SPEC-001, AC-15). Playwright cannot control these.
// Needs both builds. Usage:
//   node scripts/windows-audio-check.mjs edge|firefox [seconds of the long song]   (0: only the calibration)
//   node scripts/windows-audio-check.mjs edge|firefox 60 96000                     (only the long song, at this rate)
import { serve as serveGame } from "../../scripts/serve.mjs";
import { serve } from "./serve.mjs";
import { openBrowser } from "./windows-browser.mjs";

const [name = "edge", seconds = "300", rate] = process.argv.slice(2);
const servers = { game: await serveGame(), feasibility: await serve() };
const browser = await openBrowser(name, { headless: true, timeoutMs: (Number(seconds) + 240) * 1000 });

async function check(address, buttons) {
  await browser.navigate(address);
  for (const label of buttons) {
    const press = `(async () => {
      const find = () => [...document.querySelectorAll("button")].find((each) => each.textContent.includes(${JSON.stringify(label)}));
      while (!find()) await new Promise((done) => setTimeout(done, 50));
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
  const page = `${servers.game.url}/checks/audio/?seconds=${seconds}`;
  if (rate) await check(`${page}&rate=${rate}`, ["Long song"]);
  else if (seconds !== "0") await check(page, ["Positions", "Interruptions", "Busy page", "Long song", "Problems"]);
  for (const index of rate ? [] : [0, 1]) {
    await check(`${servers.feasibility.url}/audio-check/calibration.html?case=${index}`, ["Calibrate"]);
  }
} finally {
  await browser.close();
  servers.game.close();
  servers.feasibility.close();
}
