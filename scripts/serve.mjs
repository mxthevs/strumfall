// Serves a build with the headers of ADR-0015, and listens for data that should not arrive. It is not part of the game,
// and uses only Node.js, so that it also runs on a computer without the packages.
//   /        the game
//   /check   the game, then every way of sending data out, tried by attempts.mjs
//   /bare    the same attempts without the game
//   /checks/ a page that saves synthetic values with the code of the game (tests/pages/saved-data.ts)
//   /checks/audio/  a page that judges the audio of the game (tests/pages/audio/)
//   /checks/calibration/  a made-up player that calibrates the game (tests/pages/calibration/)
//   /checks/picture/  the same for its picture (tests/pages/picture/)
//   /checks/playing/  a made-up player that plays dense songs, to measure the whole game (tests/pages/playing/)
//   /checks/highway/  a page that shows every kind of note (tests/pages/highway/)
// Usage: node scripts/serve.mjs   (port 4300)
import { createSocket } from "node:dgram";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(import.meta.dirname, "..");
const checks = { address: "/checks/", folder: join(root, "dist-checks"), start: "index.html" };
const headers = JSON.parse(readFileSync(join(root, "headers.json"), "utf8"));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
};
const attempts = '<script type="module" src="/check.mjs"></script>';

const listen = (server, port) => {
  return new Promise((ready, failed) => {
    server.once("error", failed).listen(port, "127.0.0.1", () => ready(server.address().port));
  });
};

// Browsers on Windows reach UDP in WSL only at its own address, not at localhost
const ownAddress = () => {
  const addresses = Object.values(networkInterfaces()).flat();
  return addresses.find((net) => net?.family === "IPv4" && !net.internal)?.address ?? "127.0.0.1";
};

/** A second server and a UDP port, which stand for the rest of the internet. */
async function listenOutside() {
  const arrived = new Set();
  const web = createServer((request, response) => {
    const name = request.url.split("?")[0].slice(1);
    if (name !== "favicon.ico") arrived.add(name);
    response.end();
  });
  web.on("upgrade", (request, socket) => {
    arrived.add(request.url.slice(1));
    socket.destroy();
  });
  const udp = createSocket("udp4", () => arrived.add("webrtc"));
  await new Promise((ready, failed) => udp.once("error", failed).bind(0, "0.0.0.0", ready));
  const port = await listen(web, 0);
  return {
    arrived,
    targets: { web: `http://localhost:${port}`, udp: `${ownAddress()}:${udp.address().port}` },
    close() {
      web.closeAllConnections();
      web.close();
      udp.close();
    },
  };
}

/** The pages and answers that are not files of a build. */
function specialPages(folder, outside) {
  return {
    "/check.mjs": [".js", () => readFileSync(join(import.meta.dirname, "attempts.mjs"))],
    "/bare": [".html", () => `<!doctype html><title>Without the game</title><p>Trying...</p>${attempts}`],
    "/check": [
      ".html",
      () => readFileSync(join(folder, "index.html"), "utf8").replace("</body>", () => `${attempts}</body>`),
    ],
    "/targets": [
      ".json",
      () => {
        outside.arrived.clear(); // A new check begins, and must not show what an earlier page sent
        return JSON.stringify(outside.targets);
      },
    ],
    "/arrived": [".json", () => JSON.stringify([...outside.arrived].sort())],
  };
}

/** Undefined if there is no such file inside of the folder. */
function readInside(folder, name) {
  const file = join(folder, name);
  if (!file.startsWith(folder + sep)) return undefined;
  try {
    return readFileSync(file);
  } catch {
    return undefined;
  }
}

/** More builds can be offered, each below its own address: { address: "/checks/", folder, start: "index.html" }. */
export async function serve({ port = 0, withHeaders = true, folder = join(root, "dist"), more = [checks] } = {}) {
  const outside = await listenOutside();
  const pages = specialPages(folder, outside);
  const builds = [...more, { address: "/", folder, start: "index.html" }];
  const find = (path) => {
    const page = pages[path];
    if (page) return { extension: page[0], content: page[1]() };
    const build = builds.find(({ address }) => path.startsWith(address));
    const within = path.slice(build.address.length);
    // Screens of the game have their own addresses, such as /songs. The page itself knows them, so all of them get it
    const isScreen = build.address === "/" && !within.includes("/") && extname(within) === "";
    const isFolder = within === "" || within.endsWith("/");
    const name = isFolder ? within + build.start : (isScreen && build.start) || within;
    return { extension: extname(name), content: readInside(build.folder, name) };
  };
  const web = createServer((request, response) => {
    const { extension, content } = find(new URL(request.url, "http://localhost").pathname);
    if (content === undefined) {
      response.writeHead(404).end();
      return;
    }
    const about = { "content-type": types[extension] ?? "application/octet-stream", "cache-control": "no-store" };
    response.writeHead(200, { ...about, ...(withHeaders ? headers : {}) }).end(content);
  });
  const used = await listen(web, port);
  return {
    url: `http://localhost:${used}`,
    arrived: outside.arrived,
    close() {
      web.closeAllConnections();
      web.close();
      outside.close();
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { url } = await serve({ port: 4300 });
  console.log(
    `The game: ${url}/\nThe privacy check: ${url}/check\nThe check of saved data: ${url}/checks/\nThe audio check: ${url}/checks/audio/\nThe picture check: ${url}/checks/picture/\nThe measurement: ${url}/checks/playing/\nThe highway and its notes: ${url}/checks/highway/\nPress Ctrl+C to stop`,
  );
}
