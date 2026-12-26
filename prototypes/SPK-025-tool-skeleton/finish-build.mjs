// Gives the service worker the list of built files. Usage: node finish-build.mjs, after vite build
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const out = process.env.OUT ?? "dist";
const names = readdirSync(out, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name).slice(out.length + 1)).filter((name) => name !== "sw.js").sort();
// The security headers do not stop WebRTC, so no shipped file may use it (ADR-0015)
const found = [...names, "sw.js"].filter((name) => /RTC(PeerConnection|DataChannel)/.test(readFileSync(join(out, name), "latin1")));
if (found.length) { console.error(`WebRTC is not allowed in the build: ${found.join(", ")}`); process.exit(1); }
const hash = createHash("sha256");
for (const name of names) hash.update(name).update(readFileSync(join(out, name)));
const files = names.map((name) => (name === "index.html" ? "/" : `/${name}`));
const source = readFileSync(join(out, "sw.js"), "utf8");
const filled = source.replace(/(["'`])__FILES__\1/, () => JSON.stringify({ version: hash.digest("hex").slice(0, 16), files }));
if (filled === source) throw new Error("The service worker has no place for the files");
writeFileSync(join(out, "sw.js"), filled);
console.log(`${files.length} files stored for offline play`);
