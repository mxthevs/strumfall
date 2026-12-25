// Serves the check pages and saves their reports in results/. Local only: nothing leaves this PC.
// Usage: node serve.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";

const port = 4180; // Fixed: browsers tie remembered folders to the exact address
const pages = { "/": "index.html", "/folder.html": "folder.html", "/input.html": "input.html", "/guitar.html": "guitar.html" };
const results = new URL("results/", import.meta.url);

createServer((request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  const report = path.match(/^\/report\/((?:folder|input|guitar)-[a-z0-9-]{1,40})$/);
  if (request.method === "PUT" && report) {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (part) => { body += part; if (body.length > 1e6) request.destroy(); });
    request.on("end", () => {
      try {
        const text = JSON.stringify(JSON.parse(body), null, 2);
        mkdirSync(results, { recursive: true });
        writeFileSync(new URL(`${report[1]}.json`, results), text);
        console.log(`Saved ${report[1]}.json`);
        response.writeHead(204).end();
      } catch (error) {
        console.error(`Could not save the report: ${error.message}`);
        response.writeHead(400).end();
      }
    });
    return;
  }
  if (request.method !== "GET" || !pages[path]) { response.writeHead(404).end(); return; }
  response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
  response.end(readFileSync(new URL(pages[path], import.meta.url)));
}).on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. The checks may already be running.` : error.message);
  process.exitCode = 1;
}).listen(port, "127.0.0.1", () => console.log(`Open http://localhost:${port}/ in the browser to check. Press Ctrl+C to stop.`));
