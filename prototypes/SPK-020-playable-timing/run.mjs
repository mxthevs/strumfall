// Runs the check with a made-up player. Usage: node run.mjs edge|firefox ["query"], for example "sound=70&display=25&input=12&fault=none&unplug"
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
const web = await serve();
const browser = await openBrowser(process.argv[2], { headless: true, timeoutMs: 170000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-020-playable-timing/simulate.html?${process.argv[3] ?? ""}`);
  for (let i = 0; i < 50 && !(await browser.evaluate("globalThis.ready === true")); i += 1) await new Promise((done) => setTimeout(done, 100));
  const result = await browser.evaluate("startCheck()", { gesture: true });
  if (result.following) console.log(process.argv[2], JSON.stringify({ following: result.following, order: result.tests.map(({ drawnEarlierMs }) => drawnEarlierMs), headphones: result.headphones }));
  const { calibration, soundSpread, pictureSpread, checks, unplugging, tests, error, deviceDelayMs } = result;
  if (!result.following) console.log(process.argv[2], process.argv[3] ?? "", JSON.stringify({ calibration, soundSpread, pictureSpread, checks, unplugging, error, deviceDelayMs, invalid: tests.filter(({ valid }) => !valid).length, jumps: tests.map(({ jumps }) => jumps).join("") }));
} finally { await browser.close(); web.close(); }
