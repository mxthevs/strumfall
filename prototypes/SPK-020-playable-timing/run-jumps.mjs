// Usage: node run-jumps.mjs edge|firefox. Records, then judges both detectors with several limits
import { mkdirSync, writeFileSync } from "node:fs";
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
import { judge } from "./detect.mjs";
const name = process.argv[2];
const web = await serve();
const browser = await openBrowser(name, { headless: true, timeoutMs: 110000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-020-playable-timing/jumps.html`);
  for (let i = 0; i < 50 && !(await browser.evaluate("typeof run === 'function'")); i += 1) await new Promise((done) => setTimeout(done, 100));
  const result = await browser.evaluate("run()", { gesture: true });
  mkdirSync(new URL("results", import.meta.url), { recursive: true });
  writeFileSync(new URL(`results/jumps-${name}.json`, import.meta.url), JSON.stringify(result));
  judge(name, result);
} finally { await browser.close(); web.close(); }
