// Measures index storage and worker costs in a Windows browser. Usage: node run.mjs edge|firefox [--songs N]
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { openBrowser } from "../shared/windows-browser.mjs";

const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { songs: { type: "string", default: "5000" } } });
const served = { "/": "index.html", "/work.mjs": "work.mjs", "/worker.mjs": "worker.mjs" };
const web = createServer((request, response) => {
  if (!served[request.url]) { response.writeHead(404).end(); return; }
  response.setHeader("content-type", request.url === "/" ? "text/html" : "text/javascript");
  response.end(readFileSync(new URL(served[request.url], import.meta.url)));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser(name, { timeoutMs: 55000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  for (const [key, value] of Object.entries(await browser.evaluate(`measureAll(${Number(values.songs)})`))) console.log(name, key, JSON.stringify(value));
} finally { await browser.close(); web.close(); }
