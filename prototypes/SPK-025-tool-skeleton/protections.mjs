// Takes each WebRTC protection away in a copy, and expects the build or the smoke test to fail. Usage: node protections.mjs
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const here = import.meta.dirname;
let failures = 0;
const attempt = (what, file, change, expected) => {
  const copy = mkdtempSync(join(here, ".protections-"));
  try {
    for (const part of ["src", "tests", "types", "public", "index.html", "package.json", "vite.config.ts", "playwright.config.ts", "finish-build.mjs", "serve.mjs", "attempts.mjs", "headers.json", "tsconfig.json"]) cpSync(join(here, part), join(copy, part), { recursive: true });
    symlinkSync(join(here, "node_modules"), join(copy, "node_modules"));
    if (file) { const before = readFileSync(join(copy, file), "utf8"), after = change(before); if (after === before) throw new Error(`${what}: nothing changed`); writeFileSync(join(copy, file), after); }
    const run = (command, ...args) => spawnSync(command, args, { cwd: copy, encoding: "utf8" });
    const build = run("node_modules/.bin/vite", "build").status || run(process.execPath, "finish-build.mjs").status;
    const got = build ? "build refused" : run("node_modules/.bin/playwright", "test", "-g", "sends nothing").status ? "test fails" : "passes";
    if (got !== expected) failures += 1;
    console.log(`${got === expected ? "ok  " : "FAIL"} ${what}: ${got}`);
  } finally { rmSync(copy, { recursive: true }); }
};
attempt("nothing taken away", null, null, "passes");
attempt("the feature is not removed", "src/app/main.ts", (text) => text.replace(/import "\.\/no-direct-connections".*\n/, ""), "test fails");
attempt("the game's code uses the feature", "src/app/main.ts", (text) => `${text}\nObject.assign(window, { connect: () => new RTCPeerConnection() });\n`, "build refused");
process.exitCode = failures ? 1 : 0;
