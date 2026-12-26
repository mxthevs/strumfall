// Serves spike pages with the headers of ADR-0015, and saves their reports in results/ of each spike. Local only.
// Needs nothing but Node.js, so that it also runs on the owner's MacBook. Usage: node shared/serve.mjs [port]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".ogg": "audio/ogg", ".opus": "audio/ogg", ".mp3": "audio/mpeg", ".wav": "audio/wav" };
export const headers = {
  "content-security-policy": "default-src 'none'; manifest-src 'self'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' blob:; media-src blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-embedder-policy": "require-corp",
};

export function serve(port = 0, { withHeaders = true } = {}) {
  const server = createServer((request, response) => {
    const path = new URL(request.url, "http://localhost").pathname;
    const report = path.match(/^\/report\/(SPK-\d{3}[\w-]*)\/([\w-]{1,60})$/);
    if (request.method === "PUT" && report) {
      let body = "";
      request.setEncoding("utf8");
      request.on("data", (part) => { body += part; if (body.length > 2e7) request.destroy(); });
      request.on("end", () => {
        try {
          const text = JSON.stringify(JSON.parse(body), null, 1);
          const folder = join(root, report[1], "results");
          mkdirSync(folder, { recursive: true });
          writeFileSync(join(folder, `${report[2]}.json`), text);
          console.log(`Saved ${report[1]}/results/${report[2]}.json`);
          response.writeHead(204).end();
        } catch (error) { console.error(`Could not save the report: ${error.message}`); response.writeHead(400).end(); }
      });
      return;
    }
    const send = (status, html) => response.writeHead(status, { "content-type": types[".html"], "cache-control": "no-store", ...(withHeaders ? headers : {}) }).end(`<!doctype html><html lang="en"><title>Strumfall tests</title><link rel="stylesheet" href="/shared/check.css">${html}</html>`);
    if (request.method === "GET" && path === "/") {
      const pages = readdirSync(root).filter((name) => /^SPK-\d{3}[\w-]*$/.test(name) && existsSync(join(root, name, "index.html")));
      send(200, `<h1>Strumfall tests</h1><ul>${pages.map((name) => `<li><a href="/${name}/">${name}</a></li>`).join("")}</ul>`);
      return;
    }
    if (request.method === "GET" && /^\/SPK-\d{3}[\w-]*$/.test(path) && existsSync(join(root, path, "index.html"))) { response.writeHead(302, { location: `${path}/${new URL(request.url, "http://localhost").search}` }).end(); return; }
    const missing = () => send(404, '<h1>Page not found</h1><p><a href="/">Show the tests</a></p>');
    const file = normalize(join(root, path.endsWith("/") ? `${path}index.html` : path));
    const type = types[extname(file)];
    if (request.method !== "GET" || !file.startsWith(root) || !type) { missing(); return; }
    let content;
    try { content = readFileSync(file); } catch { missing(); return; }
    response.writeHead(200, { "content-type": type, "cache-control": "no-store", ...(withHeaders ? headers : {}) });
    response.end(content);
  });
  return new Promise((ready, failed) => server.once("error", failed).listen(port, "127.0.0.1", () => ready(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Not 4190: Safari blocks it and shows an empty page (WebKit 30370f3, Source/WTF/wtf/URL.cpp, portAllowed)
  const port = Number(process.argv[2] ?? 4280);
  await serve(port).catch((error) => { console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. The server may already be running.` : error.message); process.exit(1); });
  console.log(`Ready on http://localhost:${port}/ - press Ctrl+C to stop`);
}
