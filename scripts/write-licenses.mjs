// Writes the licenses of every package and typeface in the build into licenses.txt, and refuses a build with a license that is not
// accepted for players (SPEC-002, F-4). Vite lists the packages that it bundled in licenses.json (vite.config.ts).
// Usage: node scripts/write-licenses.mjs, after vite build, in the folder that holds dist/
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { forFonts, forPlayers, isAccepted } from "./accepted-licenses.mjs";

const list = "dist/licenses.json";

// Vite adds a little code of its own, which it does not list (ADR-0002)
function viteItself() {
  const packageFile = createRequire(import.meta.url).resolve("vite/package.json");
  const { version, license } = JSON.parse(readFileSync(packageFile, "utf8"));
  const [text] = readFileSync(join(dirname(packageFile), "LICENSE.md"), "utf8").split("# Licenses of bundled");
  return { name: "vite", version, identifier: license, text };
}

// The license of a typeface lies beside it, under the same name. Vite puts a hash behind the name
function fonts() {
  return readdirSync("dist/assets")
    .filter((file) => /\.(ttf|otf|woff2?)$/.test(file))
    .map((file) => {
      const name = file.replace(/-[\w-]{8}\.\w+$/, "");
      const place = join("src/ui/fonts", `${name}.txt`);
      const text = existsSync(place) ? readFileSync(place, "utf8") : "";
      return { name, identifier: text.includes("SIL OPEN FONT LICENSE Version 1.1") ? "OFL-1.1" : undefined, text };
    });
}

const typefaces = fonts();
const packages = [...JSON.parse(readFileSync(list, "utf8")), viteItself()];
const refuse = (parts, accepted) => {
  return parts.filter(({ identifier, text }) => !text || !isAccepted(identifier ?? "none", accepted));
};
const refused = [...refuse(packages, forPlayers), ...refuse(typefaces, forFonts)];
for (const { name, identifier, text } of refused) {
  console.error(`${name}: license "${identifier}"${text ? "" : " without its text"} is not accepted in a build`);
}
if (refused.length) {
  process.exitCode = 1;
} else {
  const all = [...packages, ...typefaces];
  const parts = all.map(({ name, version, identifier, text }) => {
    return `${[name, version].filter(Boolean).join(" ")} (${identifier})\n\n${text.trim()}\n`;
  });
  writeFileSync(
    "dist/licenses.txt",
    `This game contains code of these packages${typefaces.length ? ", and these typefaces" : ""}.\n\n${parts.join(`\n${"-".repeat(80)}\n\n`)}`,
  );
  rmSync(list);
  console.log(`licenses.txt names ${all.map(({ name }) => name).join(", ")}`);
}
