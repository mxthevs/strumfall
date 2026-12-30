// Presses the buttons of the game's picture check in the installed Edge and Firefox on Windows, from WSL2 (SPEC-004).
// Needs the build of the game. Usage: node scripts/windows-picture-page.mjs edge|firefox [seconds] [visible]
//   visible: opens a window, which must stay in front. Only then do the frame times count as a measurement
import { serve } from "../../scripts/serve.mjs";
import { openBrowser } from "./windows-browser.mjs";

const [name = "edge", seconds = "20", window = "hidden"] = process.argv.slice(2);
const server = await serve();
const browser = await openBrowser(name, { headless: window !== "visible", timeoutMs: (Number(seconds) + 90) * 1000 });
try {
  await browser.navigate(`${server.url}/checks/picture/?seconds=${seconds}`);
  const report = await browser.evaluate(
    `(async () => {
      // A hidden window has a small screen. The picture is drawn as large as on a full one anyway
      if (${window !== "visible"}) {
        Object.defineProperties(screen, { width: { value: 1920 }, height: { value: 1080 } });
      }
      const buttons = () => [...document.querySelectorAll("button")];
      while (buttons().length < 4) await new Promise((done) => setTimeout(done, 50));
      for (const button of buttons()) {
        button.click();
        while (button.disabled) await new Promise((done) => setTimeout(done, 100));
      }
      return document.querySelector("pre").textContent;
    })()`,
    { gesture: true },
  );
  console.log(`${name}, ${window} window\n${report}`);
  if (report.includes("FAIL") || !report.includes("pass")) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
