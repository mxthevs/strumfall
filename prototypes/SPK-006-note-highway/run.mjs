// Measures the same note highway in several renderers in a visible Windows browser.
// Usage: node run.mjs edge|firefox [--seconds N] [--reverse] [--only raw|three|babylon|empty] [--shots <folder>]
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { openBrowser } from "../shared/windows-browser.mjs";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { seconds: { type: "string", default: "4" }, reverse: { type: "boolean" }, only: { type: "string" }, shots: { type: "string" } } });
const served = /^\/(?:(?:scene|measure|raw|three|babylon|empty)\.mjs|node_modules\/(?:three|babylonjs)\/[\w./-]+\.js)$/;
const web = createServer((request, response) => {
  if (request.url === "/") { response.setHeader("content-type", "text/html"); response.end(readFileSync(new URL("index.html", import.meta.url))); return; }
  if (!served.test(request.url) || request.url.includes("..")) { response.writeHead(404).end(); return; }
  response.setHeader("content-type", "text/javascript");
  response.end(readFileSync(new URL(`.${request.url}`, import.meta.url)));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser(positionals[0], { timeoutMs: 58000 });
try {
  const order = values.only ? Array(3).fill(values.only) : ["raw", "three", "babylon"];
  if (values.reverse) order.reverse();
  let focused = false;
  for (const load of [1, 10]) {
    for (const renderer of order) {
      await browser.navigate(`http://localhost:${web.address().port}/`); // Drops the previous scene
      if (!focused) { await browser.focus(); focused = true; }
      const result = await browser.evaluate(`measure("${renderer}", ${load}, ${Number(values.seconds)})`);
      if (result.visibility !== "visible") { console.error("The page was hidden, so this result is not valid"); process.exitCode = 1; }
      console.log(JSON.stringify(result));
      if (values.shots && browser.name === "edge") {
        const { data } = await browser.send("Page.captureScreenshot", { format: "png" });
        writeFileSync(`${values.shots}/${renderer}-${load}.png`, Buffer.from(data, "base64"));
      }
    }
  }
  if (!browser.isInFront()) { console.error("The window was no longer in front at the end, so these results are not valid"); process.exitCode = 1; }
} finally {
  await browser.close();
  web.close();
}
