// Compares decoding in pieces with decoding whole files, for some of the owner's samples. Prints no names.
// Usage: node run.mjs edge|firefox [--files N]
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { openBrowser, toWindows } from "../shared/windows-browser.mjs";

const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { files: { type: "string", default: "8" } } });
const root = fileURLToPath(new URL("../../local-content", import.meta.url));
const all = readdirSync(root, { recursive: true }).map((file) => join(root, file)).sort();
// One file of each channel and sample rate combination first, then an even spread over the rest
const vorbis = all.filter((file) => /\.ogg$/i.test(file)).map((file) => { const head = readFileSync(file).subarray(0, 300); const at = head.indexOf("\x01vorbis", 0, "latin1"); return at < 0 ? null : { file, kind: `${head[at + 11]}/${head.readUInt32LE(at + 12)}` }; }).filter(Boolean);
const chosen = new Set([...new Map(vorbis.map((entry) => [entry.kind, entry.file])).values()]);
for (let i = 0; chosen.size < Number(values.files); i += 1) chosen.add(vorbis[Math.floor((i * vorbis.length) / Number(values.files)) % vorbis.length].file);
const files = [...chosen, ...all.filter((file) => /\.mp3$/i.test(file))].map(toWindows);
const web = createServer((request, response) => {
  const file = { "/": "index.html", "/audio.mjs": "audio.mjs" }[request.url];
  if (!file) { response.writeHead(404).end(); return; }
  response.setHeader("content-type", file.endsWith("html") ? "text/html" : "text/javascript");
  response.end(readFileSync(new URL(file, import.meta.url)));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser(name, { timeoutMs: 58000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  if (name === "edge") {
    const { root: page } = await browser.send("DOM.getDocument");
    const { nodeId } = await browser.send("DOM.querySelector", { nodeId: page.nodeId, selector: "#file" });
    await browser.send("DOM.setFileInputFiles", { nodeId, files });
  } else {
    const { result } = await browser.send("script.evaluate", { expression: "document.getElementById('file')", target: { context: browser.context }, awaitPromise: false });
    await browser.send("input.setFiles", { context: browser.context, element: { sharedId: result.sharedId }, files });
  }
  for (const result of await browser.evaluate("compare()")) console.log(name, JSON.stringify(result));
} finally { await browser.close(); web.close(); }
