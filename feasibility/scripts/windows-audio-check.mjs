// Presses the buttons of the audio check in the installed Edge and Firefox on Windows, from WSL2 (SPEC-001, AC-8 to
// AC-10). Playwright cannot control these. Usage: node scripts/windows-audio-check.mjs edge|firefox [seconds of the long song]
import { openBrowser } from "../../prototypes/shared/windows-browser.mjs";
import { serve } from "./serve.mjs";

const [name = "edge", seconds = "300"] = process.argv.slice(2);
const server = await serve();
const browser = await openBrowser(name, { headless: true, timeoutMs: (Number(seconds) + 120) * 1000 });
try {
  await browser.navigate(`${server.url}/audio-check/?seconds=${seconds}`);
  for (let i = 0; i < 4; i++) {
    const press = `(async () => {
      while (document.querySelectorAll("button").length < 4) await new Promise((done) => setTimeout(done, 50));
      const button = document.querySelectorAll("button")[${i}];
      button.click();
      while (button.disabled) await new Promise((done) => setTimeout(done, 100));
    })()`;
    await browser.evaluate(press, { gesture: true });
  }
  const report = await browser.evaluate(`document.querySelector("pre").textContent`);
  console.log(report);
  if (report.includes("FAIL")) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
