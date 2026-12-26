// Runs every check in a Windows browser. Usage: node run.mjs edge|firefox [--keep-delay] [--one-by-one]
//   --keep-delay leaves the decoder delay in, to prove that the checks notice it.
//   Songs play at the same time to save time, unless --one-by-one is given.
import { mkdirSync, writeFileSync } from "node:fs";
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";

const name = process.argv[2];
const cut = !process.argv.includes("--keep-delay");
const web = await serve();
const browser = await openBrowser(name, { headless: true, timeoutMs: 120000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-019-audio-variants/`);
  const report = await browser.evaluate(`runAll({ cut: ${cut}, cutFallback: ${cut}, together: ${!process.argv.includes("--one-by-one")} })`, { gesture: true });
  console.log(name, "measured delays:", JSON.stringify(report.delays));
  console.log(name, "sound long after the click:", report.laterSound);
  for (const file of report.files) console.log(name, JSON.stringify(file));
  for (const { stems, ...song } of report.songs) { console.log(name, JSON.stringify(song)); for (const stem of stems ?? []) console.log(name, "   ", JSON.stringify(stem)); }
  const folder = new URL("results/", import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL(`${name}${cut ? "" : "-keep-delay"}.json`, folder), JSON.stringify(report, null, 1));
} finally { await browser.close(); web.close(); }
