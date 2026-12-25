// Opens a Windows browser from WSL2, controls it, and collects a probe result.
// Usage: node run.mjs edge|firefox [--headless]
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { openBrowser } from "../shared/windows-browser.mjs";

const name = process.argv[2];
const headless = process.argv.includes("--headless");
const web = createServer((request, response) => {
  response.setHeader("content-type", "text/html");
  response.end(readFileSync(new URL("probe.html", import.meta.url)));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser(name, { headless, timeoutMs: 25000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  const probe = await browser.evaluate("window.probe");
  const roundTrips = [];
  for (let i = 0; i < 20; i += 1) {
    const before = performance.now();
    await browser.evaluate("1");
    roundTrips.push(performance.now() - before);
  }
  roundTrips.sort((a, b) => a - b);
  if (!probe.frameIntervalMs.samples || probe.visibility !== "visible" || probe.visibilityAtEnd !== "visible") {
    console.error("The page was not visible, so the frame intervals are not valid");
    process.exitCode = 1;
  }
  console.log(JSON.stringify({ browser: name, headless, medianRoundTripMs: +roundTrips[10].toFixed(1), probe }, null, 2));
} finally {
  await browser.close();
  web.close();
}
