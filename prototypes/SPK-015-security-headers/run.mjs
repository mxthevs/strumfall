// Checks what works and what is blocked under strict headers. Usage: node run.mjs edge|firefox
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { openBrowser } from "../shared/windows-browser.mjs";

const policy = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src 'self' blob:; media-src blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
let strict = true;
const types = { html: "text/html", mjs: "text/javascript", js: "text/javascript" };
const web = createServer((request, response) => {
  const file = request.url === "/" ? "index.html" : /^\/(page|worker|worklet)\.mjs$|^\/sw\.js$/.test(request.url) ? request.url.slice(1) : null;
  if (!file) { response.writeHead(404).end(); return; }
  if (strict) {
    response.setHeader("content-security-policy", policy);
    response.setHeader("cross-origin-opener-policy", "same-origin");
    response.setHeader("cross-origin-embedder-policy", "require-corp");
  }
  response.setHeader("content-type", types[file.split(".").at(-1)]);
  response.end(readFileSync(new URL(file, import.meta.url)));
});
const reached = [];
const other = createServer((request, response) => { if (request.url !== "/favicon.ico") reached.push(request.url.split("?")[0]); response.end(); });
other.on("upgrade", (request, socket) => { reached.push(request.url); socket.destroy(); });
for (const server of [web, other]) await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const [address, elsewhere] = [web, other].map((server) => `http://localhost:${server.address().port}`);
const name = process.argv[2];
const browser = await openBrowser(name, { headless: false, timeoutMs: 58000 });
const report = async (label, expression) => console.log(name, label, JSON.stringify(await browser.evaluate(expression)));
try {
  await browser.navigate(`${address}/`);
  await report("strict, needs:", "needs()");
  await report("strict, leaks:", `leak("${elsewhere}")`);
  console.log(name, "strict, requests that arrived:", JSON.stringify(reached.splice(0)));
  await browser.evaluate(`leave("${elsewhere}")`).catch(() => {});
  await new Promise((done) => setTimeout(done, 1500));
  console.log(name, "strict, leaving the page arrived:", JSON.stringify(reached.splice(0)));
  strict = false;
  await browser.navigate(`${address}/?plain`.replace("/?plain", "/"));
  await report("no headers, isolated:", "crossOriginIsolated");
  await report("no headers, leaks (control):", `leak("${elsewhere}")`);
  console.log(name, "no headers, requests that arrived (control):", JSON.stringify(reached.splice(0)));
  await browser.evaluate("addWorker()");
  await browser.navigate(`${address}/`);
  await report("service worker, needs:", "needs()");
} finally {
  await browser.close();
  web.close();
  other.close();
}
