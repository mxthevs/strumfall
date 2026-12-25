// Measures the built pages in a Windows browser window, which is brought to the front. Run "npm run build" first.
// Usage: node run.mjs edge|firefox [--seconds N] [--only plain|preact|svelte|react]
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { openBrowser } from "../shared/windows-browser.mjs";

const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { seconds: { type: "string", default: "3" }, only: { type: "string" } } });
const types = { html: "text/html", js: "text/javascript", css: "text/css" };
const web = createServer((request, response) => {
  if (!/^\/[\w./-]+$/.test(request.url) || request.url.includes("..")) { response.writeHead(404).end(); return; }
  // Isolation gives finer timers, as in SPK-005
  response.setHeader("cross-origin-opener-policy", "same-origin"); response.setHeader("cross-origin-embedder-policy", "require-corp");
  try { const body = readFileSync(new URL(`dist/pages${request.url}`, import.meta.url)); response.setHeader("content-type", types[request.url.split(".").at(-1)] ?? "text/plain"); response.end(body); } catch { response.writeHead(404).end(); }
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser(name, { timeoutMs: 55000 });
try {
  let focused = false;
  for (const option of values.only ? [values.only] : ["plain", "preact", "svelte", "react"]) {
    await browser.navigate(`http://localhost:${web.address().port}/${option}.html`);
    if (!focused) { await browser.focus(); focused = true; }
    console.log(name, option, "all rows", JSON.stringify(await browser.evaluate("lists(true)")));
    console.log(name, option, "visible rows", JSON.stringify(await browser.evaluate("lists(false)")));
    console.log(name, option, "playing", JSON.stringify(await browser.evaluate(`play(${Number(values.seconds)}, true)`)));
  }
  if (!browser.isInFront()) { console.error("The window was no longer in front, so frame rates are not valid"); process.exitCode = 1; }
} finally { await browser.close(); web.close(); }
