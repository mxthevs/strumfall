// Counts empty frames for each way of changing the resolution, headless. Usage: node run-seamless.mjs edge|firefox
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
const web = await serve(Number(process.argv[3]) || undefined);
const browser = await openBrowser(process.argv[2], { headless: true, timeoutMs: 150000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-022-adaptive-resolution/?short&seamless&width=2560`);
  for (let i = 0; i < 50 && !(await browser.evaluate("typeof seamless === 'function'")); i += 1) await new Promise((done) => setTimeout(done, 100));
  const { rounds, choice } = await browser.evaluate("seamless({ check: true })", { gesture: true });
  console.log(process.argv[2], choice.size.join("x"));
  for (const { way, emptyFrames, smallestMs, changes } of rounds) console.log(way.padEnd(7), `empty ${emptyFrames} of ${changes.length}, longest gap ${Math.max(...changes.map((c) => c.longestGapMs))} ms, smallest size ${smallestMs} ms`);
} finally { await browser.close(); web.close(); }
