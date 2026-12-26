// Serves a build with the headers of ADR-0015, and listens for data that should not arrive. Node.js only, so it also runs on the MacBook.
// Usage: node serve.mjs   (port 4290 with the headers, 4291 without them as a control)
import { createSocket } from "node:dgram";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
const here = fileURLToPath(new URL(".", import.meta.url));
export const headers = JSON.parse(readFileSync(join(here, "headers.json"), "utf8"));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json" };
// Windows browsers reach UDP in WSL only at its own address, not at localhost
const address = Object.values(networkInterfaces()).flat().find((net) => net.family === "IPv4" && !net.internal)?.address ?? "127.0.0.1";
const listen = (server, port) => new Promise((ready, failed) => server.once("error", failed).listen(port, "127.0.0.1", () => ready(server.address().port)));

export async function serve({ udpAddress = null, port = 0, folder = "dist", extra = {}, withHeaders = true, next = null } = {}) {
  const arrived = [];
  const other = createServer((request, response) => { if (request.url !== "/favicon.ico") arrived.push(request.url.split("?")[0].slice(1)); response.end(); });
  other.on("upgrade", (request, socket) => { arrived.push(request.url.slice(1)); socket.destroy(); });
  const otherPort = await listen(other, 0);
  const udp = createSocket("udp4", () => { if (!arrived.includes("webrtc")) arrived.push("webrtc"); });
  await new Promise((ready) => udp.bind(0, "0.0.0.0", ready));
  const state = { folder, up: true };
  const sent = withHeaders ? { ...headers, ...extra } : {};
  const web = createServer((request, response) => {
    const path = new URL(request.url, "http://localhost").pathname;
    const answer = (value) => response.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(value));
    if (path === "/check.json") { answer({ other: `http://localhost:${otherPort}`, udp: udpAddress ?? `${address}:${udp.address().port}`, headers: withHeaders ? "strict" : "control", next }); return; }
    if (path === "/arrived") { answer([...new Set(arrived)].sort()); return; }
    // Kept out of the build. The bare page tries everything without the game, to show what the headers alone do
    if (path === "/attempts.mjs") { response.writeHead(200, { "content-type": "text/javascript", ...sent }).end(readFileSync(join(here, "attempts.mjs"))); return; }
    if (path === "/bare.mjs") { response.writeHead(200, { "content-type": "text/javascript", ...sent }).end('import { check } from "/attempts.mjs"; const problems = []; document.addEventListener("securitypolicyviolation", (event) => problems.push(`policy: ${event.effectiveDirective}`)); await check({ bare: true }, problems);'); return; }
    if (path === "/bare") { response.writeHead(200, { "content-type": types[".html"], "cache-control": "no-store", ...sent }).end('<!doctype html><title>Without the game</title><p id="state">Trying...</p><script type="module" src="/bare.mjs"></script>'); return; }
    const report = path.match(/^\/report\/([\w-]{1,40})$/);
    if (request.method === "PUT" && report) {
      let body = "";
      request.on("data", (part) => { body += part; });
      request.on("end", () => { mkdirSync(join(here, "results"), { recursive: true }); writeFileSync(join(here, "results", `${report[1]}.json`), JSON.stringify(JSON.parse(body), null, 1)); console.log(`Saved results/${report[1]}.json`); response.writeHead(204).end(); });
      return;
    }
    const root = join(here, state.folder), file = normalize(join(root, path === "/" ? "index.html" : path));
    let content;
    try { if (!file.startsWith(root)) throw new Error(); content = readFileSync(file); } catch { response.writeHead(404).end(); return; }
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream", "cache-control": "no-cache", ...sent }).end(content);
  });
  const used = await listen(web, port);
  return { url: `http://localhost:${used}`, port: used, arrived, state, other: `http://localhost:${otherPort}`,
    stop: () => { web.closeAllConnections(); return new Promise((done) => web.close(done)); }, again: () => listen(web, used), close: () => { for (const s of [web, other]) { s.closeAllConnections(); s.close(); } udp.close(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const control = await serve({ port: 4291, withHeaders: false });
  const { url } = await serve({ port: 4290, next: `${control.url}/bare` });
  console.log(`Ready on ${url}/ for the song list, and ${url}/?check for the check - press Ctrl+C to stop`);
}
