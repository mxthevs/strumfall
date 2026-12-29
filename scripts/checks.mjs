// Every check without a browser, for the game or the feasibility application.
// Usage: node scripts/checks.mjs [feasibility]
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { biomeConfigs, borders } from "./borders.mjs";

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

// Beside the folders, src/ of the game holds only these (SPEC-002, F-1)
const besideFolders = ["README.md", "biome.json"];

// The borders name the folders one by one, so code anywhere else would escape them
function outsideTheTable(src) {
  return readdirSync(src, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(src, join(entry.parentPath, entry.name)).split(sep))
    .filter(([first, ...rest]) => (rest.length ? !Object.hasOwn(borders, first) : !besideFolders.includes(first)))
    .map((parts) => `src/${parts.join("/")}: not in a folder of ADR-0005 or ADR-0018\n`);
}

/** The root is the folder that holds the game. The application is "." for the game itself. */
export async function runChecks(root, application = ".", { maxDiagnostics = 50 } = {}) {
  const cwd = join(root, application);
  const typeChecks = readdirSync(cwd).filter((name) => /^tsconfig(\.\w+)?\.json$/.test(name));
  const results = await Promise.all([
    run(cwd, "biome", "check", "--colors=off", `--max-diagnostics=${maxDiagnostics}`, "--error-on-warnings"),
    ...typeChecks.map((name) => run(cwd, "tsc", "-p", name, "--pretty", "false")),
  ]);
  const configFile = application === "." ? "src/biome.json" : `${application}/biome.json`;
  results.push({
    name: `${configFile} follows borders.mjs`,
    failed: readFileSync(join(root, configFile), "utf8") !== biomeConfigs[configFile],
    text: "Run: node scripts/borders.mjs\n",
  });
  const strays = outsideTheTable(join(cwd, "src"));
  results.push({
    name: "every file is in a folder of ADR-0005 or ADR-0018",
    failed: strays.length > 0,
    text: strays.join(""),
  });
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const results = await runChecks(resolve(import.meta.dirname, ".."), process.argv[2]);
  for (const { name, failed, text } of results) console.log(failed ? `FAIL ${name}\n${text}` : `ok   ${name}`);
  process.exitCode = results.some(({ failed }) => failed) ? 1 : 0;
}
