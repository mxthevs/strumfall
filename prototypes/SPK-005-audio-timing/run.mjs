// Measures audio clocks, scheduling, and decoding in a Windows browser.
// Usage: node run.mjs edge|firefox [--isolated] [--seconds N] [--decode <folder with songs>]
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { openBrowser } from "../shared/windows-browser.mjs";

const { values, positionals } = parseArgs({ allowPositionals: true, options: { isolated: { type: "boolean" }, seconds: { type: "string", default: "24" }, decode: { type: "string" } } });
const files = [];
if (values.decode) {
  // The first song of a typical size for each kind. Names never leave this process.
  const all = readdirSync(values.decode, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)).sort();
  for (const kind of ["ogg", "opus", "mp3"]) {
    const path = all.find((candidate) => new RegExp(`/song\\.${kind}$`).test(candidate));
    if (path) files.push({ kind, path });
  }
}
const web = createServer((request, response) => {
  const audio = request.url.match(/^\/audio\/(\d+)$/);
  if (audio && files[audio[1]]) { response.setHeader("x-kind", files[audio[1]].kind); response.end(readFileSync(files[audio[1]].path)); return; }
  response.setHeader("content-type", "text/html");
  if (values.isolated) { response.setHeader("cross-origin-opener-policy", "same-origin"); response.setHeader("cross-origin-embedder-policy", "require-corp"); }
  response.end(readFileSync(new URL("timing.html", import.meta.url)));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser(positionals[0], { timeoutMs: 58000 });
// Browsers only start audio after a user gesture, so the call is marked as one
async function withGesture(expression) {
  const wrapped = `(async () => JSON.stringify(await (${expression})))()`;
  if (browser.name === "edge") {
    const { result, exceptionDetails } = await browser.send("Runtime.evaluate", { expression: wrapped, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
    return JSON.parse(result.value);
  }
  const outcome = await browser.send("script.evaluate", { expression: wrapped, target: { context: browser.context }, awaitPromise: true, userActivation: true });
  if (outcome.type === "exception") throw new Error(outcome.exceptionDetails.text);
  return JSON.parse(outcome.result.value);
}
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  const report = { browser: browser.name, timing: await withGesture(`measure(${Number(values.seconds)})`) };
  if (files.length) report.decoding = await withGesture(`decode(${files.length})`);
  if (report.timing.visibility !== "visible") { console.error("The page was hidden, so the results are not valid"); process.exitCode = 1; }
  console.log(JSON.stringify(report, null, 1));
} finally {
  await browser.close();
  web.close();
}
