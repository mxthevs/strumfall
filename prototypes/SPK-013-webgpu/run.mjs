// Compares the highway on WebGPU and WebGL 2 in a visible Windows browser. Usage: node run.mjs edge|firefox [--shots <folder>] [--paced]
//   --paced draws only at the display's rate and never at full speed
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { openBrowser } from "../shared/windows-browser.mjs";

const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { shots: { type: "string" }, paced: { type: "boolean" } } });
const old = new URL("../SPK-006-note-highway/", import.meta.url);
const web = createServer((request, response) => {
  const file = request.url === "/" ? new URL("index.html", import.meta.url)
    : request.url === "/highway.mjs" ? new URL("highway.mjs", import.meta.url)
    : /^\/(three|scene)\.mjs$/.test(request.url) ? new URL(`.${request.url}`, old)
    : /^\/three\/[\w./-]+\.js$/.test(request.url) && !request.url.includes("..") ? new URL(`node_modules${request.url}`, old) : null;
  if (!file) { response.writeHead(404).end(); return; }
  response.setHeader("content-type", request.url === "/" ? "text/html" : "text/javascript");
  response.end(readFileSync(file));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const address = `http://localhost:${web.address().port}/`;
const browser = await openBrowser(name, { timeoutMs: 85000 });
try {
  await browser.navigate(address);
  await browser.focus();
  console.log(name, JSON.stringify(await browser.evaluate("probe()")));
  console.log(name, "existing GLSL:", JSON.stringify(await browser.evaluate("reuse()")));
  for (const load of [1, 10]) for (const kind of ["webgl", "webgpu", "webgpu-fallback"]) {
    await browser.navigate(address);
    try { console.log(name, JSON.stringify(await browser.evaluate(`measure("${kind}", ${load}, ${Boolean(values.paced)})`))); } catch (error) { console.log(name, kind, load, "FAILED", error.message.slice(0, 300)); }
    if (values.shots && name === "edge") writeFileSync(`${values.shots}/${kind}-${load}.png`, Buffer.from((await browser.send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  }
  if (!browser.isInFront()) { console.error("The window was no longer in front at the end, so these results are not valid"); process.exitCode = 1; }
} finally {
  await browser.close();
  web.close();
}
