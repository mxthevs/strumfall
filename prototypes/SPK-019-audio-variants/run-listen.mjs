// Tests the listening page without a listener. Usage: node run-listen.mjs edge|firefox [--drop]
//   --drop removes 32 samples from the output now and then, which the noise figure must show.
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
const web = await serve();
const browser = await openBrowser(process.argv[2], { headless: true, timeoutMs: 100000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-019-audio-variants/listen.html?test${process.argv.includes("--drop") ? "&drop" : ""}`);
  const { sounds, deviceRate } = await browser.evaluate("listenAll({ volume: 0.0005, quick: true })", { gesture: true });
  console.log(process.argv[2], "device", deviceRate, "\n" + sounds.map((sound) => JSON.stringify(sound)).sort().join("\n"));
} finally { await browser.close(); web.close(); }
