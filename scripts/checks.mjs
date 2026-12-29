// Every check without a browser, in one command. Usage: node scripts/checks.mjs
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { biomeConfig, borders } from "./borders.mjs";

function run(cwd, tool, ...args) {
  return new Promise((done) => {
    const child = spawn(join(cwd, "node_modules/.bin", tool), args, { cwd });
    let text = "";
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("data", (part) => {
        text += part;
      });
    }
    child.on("error", (error) => done({ name: tool, failed: true, text: error.message }));
    child.on("close", (code) => done({ name: [tool, ...args].join(" "), failed: code !== 0, text }));
  });
}

// The borders name the folders one by one, so code anywhere else would escape them
function outsideTheTable(cwd) {
  const src = join(cwd, "src");
  return readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(src, join(entry.parentPath, entry.name)).split(sep))
    .filter(([folder, ...rest]) => !rest.length || !Object.hasOwn(borders, folder))
    .map((parts) => `src/${parts.join("/")}: not in a folder of ADR-0005\n`);
}

export async function runChecks(cwd, { maxDiagnostics = 50 } = {}) {
  const results = await Promise.all([
    run(cwd, "biome", "check", "--colors=off", `--max-diagnostics=${maxDiagnostics}`, "--error-on-warnings"),
    run(cwd, "tsc", "-p", "tsconfig.json", "--pretty", "false"),
    run(cwd, "tsc", "-p", "tsconfig.pure.json", "--pretty", "false"),
  ]);
  const current = readFileSync(join(cwd, "biome.json"), "utf8") === biomeConfig;
  results.push({
    name: "biome.json follows borders.mjs",
    failed: !current,
    text: "Run: node scripts/borders.mjs in the root\n",
  });
  const strays = outsideTheTable(cwd);
  results.push({ name: "every file is in a folder of ADR-0005", failed: strays.length > 0, text: strays.join("") });
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = await runChecks(resolve(import.meta.dirname, "../feasibility"));
  for (const { name, failed, text } of results) console.log(failed ? `FAIL ${name}\n${text}` : `ok   ${name}`);
  process.exitCode = results.some(({ failed }) => failed) ? 1 : 0;
}
