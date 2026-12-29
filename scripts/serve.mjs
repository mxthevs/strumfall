// Serves the build with the headers of ADR-0015, and listens for data that should not arrive. It is not part of the
// game, and uses only Node.js, so that it also runs on the MacBook.
//   /        the game
//   /check   the game, then every way of sending data out, tried by attempts.mjs
//   /bare    the same attempts without the game
//   /audio-check/   judges the sound and the song clock in this browser (checks/audio.ts)
// Usage: node scripts/serve.mjs   (port 4300)
import { createSocket } from "node:dgram";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(import.meta.dirname, "../feasibility");
const headers = JSON.parse(readFileSync(join(root, "../headers.json"), "utf8"));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };
const script = '<script type="module" src="/check.mjs"></script>';
// Browsers on Windows reach UDP in WSL only at its own address, not at localhost
const ownAddress =
  Object.values(networkInterfaces())
    .flat()
    .find((net) => net?.family === "IPv4" && !net.internal)?.address ?? "127.0.0.1";

const listen = (server, port) => {
  return new Promise((ready, failed) => {
    server.once("error", failed).listen(port, "127.0.0.1", () => ready(server.address().port));
  });
};

export async function serve({ port = 0, withHeaders = true, folder = join(root, "dist") } = {}) {
  const arrived = new Set();
  const other = createServer((request, response) => {
    const name = request.url.split("?")[0].slice(1);
    if (name !== "favicon.ico") arrived.add(name);
    response.end();
  });
  other.on("upgrade", (request, socket) => {
    arrived.add(request.url.slice(1));
    socket.destroy();
  });
  const udp = createSocket("udp4", () => arrived.add("webrtc"));
  const otherPort = await listen(other, 0);
  await new Promise((ready) => udp.bind(0, "0.0.0.0", ready));

  const pages = {
    "/check.mjs": [".js", () => readFileSync(join(import.meta.dirname, "attempts.mjs"))],
    "/bare": [".html", () => `<!doctype html><title>Without the game</title><p>Trying...</p>${script}`],
    "/check": [
      ".html",
      () => readFileSync(join(folder, "index.html"), "utf8").replace("</body>", () => `${script}</body>`),
    ],
    "/targets": [
      ".json",
      () => {
        arrived.clear(); // A new check begins, and must not show what an earlier page sent
        return JSON.stringify({ web: `http://localhost:${otherPort}`, udp: `${ownAddress}:${udp.address().port}` });
      },
    ],
    "/arrived": [".json", () => JSON.stringify([...arrived].sort())],
  };
  const web = createServer((request, response) => {
    const path = new URL(request.url, "http://localhost").pathname;
    const send = (extension, content) => {
      return response
        .writeHead(200, {
          "content-type": types[extension] ?? "application/octet-stream",
          "cache-control": "no-store",
          ...(withHeaders ? headers : {}),
        })
        .end(content);
    };
    const page = pages[path];
    if (page) {
      send(page[0], page[1]());
      return;
    }
    const isCheck = path.startsWith("/audio-check/");
    const from = isCheck ? join(root, "dist-checks") : folder;
    const inside = isCheck ? path.slice("/audio-check/".length) || "audio.html" : path.slice(1) || "index.html";
    const file = join(from, inside);
    let content;
    try {
      if (!file.startsWith(from + sep)) throw new Error("Outside of the build");
      content = readFileSync(file);
    } catch {
      response.writeHead(404).end();
      return;
    }
    send(extname(file), content);
  });
  const used = await listen(web, port);
  return {
    url: `http://localhost:${used}`,
    arrived,
    close() {
      for (const server of [web, other]) {
        server.closeAllConnections();
        server.close();
      }
      udp.close();
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve({ port: 4300 });
  console.log(
    `The game: ${url}/\nThe privacy check: ${url}/check\nThe audio check: ${url}/audio-check/\nPress Ctrl+C to stop`,
  );
}
