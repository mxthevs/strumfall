// Gives the service worker the list of built files. Usage: node finish-build.mjs, after vite build
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const out = process.env.OUT ?? "dist";
const names = readdirSync(out, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name).slice(out.length + 1)).filter((name) => name !== "sw.js").sort();
const hash = createHash("sha256");
for (const name of names) hash.update(name).update(readFileSync(join(out, name)));
const files = names.map((name) => (name === "index.html" ? "/" : `/${name}`));
const source = readFileSync(join(out, "sw.js"), "utf8");
const filled = source.replace(/(["'`])__FILES__\1/, () => JSON.stringify({ version: hash.digest("hex").slice(0, 16), files }));
if (filled === source) throw new Error("The service worker has no place for the files");
writeFileSync(join(out, "sw.js"), filled);
console.log(`${files.length} files stored for offline play`);
