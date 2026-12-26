// Runs the check page in a Windows browser, to test the page itself. Usage: node run-check.mjs edge|firefox [--no-headers]
import { copyFileSync } from "node:fs";
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";

const name = process.argv[2];
copyFileSync(new URL("../SPK-019-audio-variants/stems.mjs", import.meta.url), new URL("check/stems.mjs", import.meta.url));
const web = await serve(0, { withHeaders: !process.argv.includes("--no-headers") });
const browser = await openBrowser(name, { headless: true, timeoutMs: 58000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-018-minimum-pc/check/`);
  const report = await browser.evaluate(`(async () => { document.getElementById("start").click(); while (!globalThis.finished) await new Promise((done) => setTimeout(done, 100)); return finished; })()`, { gesture: true });
  console.log(name, JSON.stringify(report));
  console.log(name, await browser.evaluate(`document.getElementById("status").textContent`));
} finally { await browser.close(); web.close(); }
