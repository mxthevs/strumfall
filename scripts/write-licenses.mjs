// Writes the licenses of every package in the build into licenses.txt, and refuses a build with a license that is not
// accepted for players (SPEC-002, F-4). Vite lists the packages that it bundled in licenses.json (vite.config.ts).
// Usage: node scripts/write-licenses.mjs, after vite build, in the folder that holds dist/
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { forPlayers, isAccepted } from "./accepted-licenses.mjs";

const list = "dist/licenses.json";

// Vite adds a little code of its own, which it does not list (ADR-0002)
function viteItself() {
  const packageFile = createRequire(import.meta.url).resolve("vite/package.json");
  const { version, license } = JSON.parse(readFileSync(packageFile, "utf8"));
  const [text] = readFileSync(join(dirname(packageFile), "LICENSE.md"), "utf8").split("# Licenses of bundled");
  return { name: "vite", version, identifier: license, text };
}

const packages = [...JSON.parse(readFileSync(list, "utf8")), viteItself()];
const refused = packages.filter(({ identifier, text }) => !text || !isAccepted(identifier ?? "none", forPlayers));
for (const { name, identifier, text } of refused) {
  console.error(`${name}: license "${identifier}"${text ? "" : " without its text"} is not accepted in a build`);
}
if (refused.length) {
  process.exitCode = 1;
} else {
  const parts = packages.map(({ name, version, identifier, text }) => {
    return `${name} ${version} (${identifier})\n\n${text.trim()}\n`;
  });
  writeFileSync(
    "dist/licenses.txt",
    `This game contains code of these packages.\n\n${parts.join(`\n${"-".repeat(80)}\n\n`)}`,
  );
  rmSync(list);
  console.log(`licenses.txt names ${packages.map(({ name }) => name).join(", ")}`);
}
