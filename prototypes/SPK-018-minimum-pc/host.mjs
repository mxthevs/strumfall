// Collects the pages for the minimum tested PC in hosted/, which Git ignores: game/ is the whole game, and highway/ is SPK-022.
// Run make-audio.mjs once and prepare.mjs before. Usage: node host.mjs
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const spikes = fileURLToPath(new URL("..", import.meta.url));
const to = `${spikes}SPK-018-minimum-pc/hosted/`;
rmSync(to, { recursive: true, force: true });
mkdirSync(`${to}highway`, { recursive: true });
cpSync(`${spikes}SPK-018-minimum-pc/game`, `${to}game`, { recursive: true, filter: (file) => !file.endsWith(".test.mjs") });
const highway = `${spikes}SPK-022-adaptive-resolution/`;
for (const part of ["page.mjs", "adapt.mjs", "seamless.mjs", "stage.css", "built"]) cpSync(highway + part, `${to}highway/${part}`, { recursive: true });
cpSync(`${spikes}shared/check.css`, `${to}highway/check.css`);
const html = readFileSync(`${highway}index.html`, "utf8");
const changed = html.replace("../shared/check.css", "check.css");
if (changed === html) throw new Error("The page of SPK-022 changed");
writeFileSync(`${to}highway/index.html`, changed);
for (const page of ["game", "highway"]) console.log(page, readdirSync(to + page, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).length, "files");
