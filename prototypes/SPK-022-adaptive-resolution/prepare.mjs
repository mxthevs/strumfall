// Puts Three.js and the highway of SPK-017 into built/, which Git ignores, so that the page runs under our strict headers and on the MacBook.
// The strict headers forbid an import map inside the page, so package names become paths. Usage: node prepare.mjs
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const three = join(here, "node_modules/three");
const built = join(here, "built");
rmSync(built, { recursive: true, force: true });
mkdirSync(built, { recursive: true });
for (const file of ["three.module.js", "three.core.js"]) copyFileSync(join(three, "build", file), join(built, file));
copyFileSync(join(three, "LICENSE"), join(built, "three-license.txt"));

const done = new Set();
function addon(path) { // path below examples/jsm
  if (done.has(path)) return;
  done.add(path);
  const up = "../".repeat(path.split("/").length);
  const text = readFileSync(join(three, "examples/jsm", path), "utf8").replace(/from\s+(['"])([^'"]+)\1/g, (all, quote, from) => {
    if (from === "three") return `from "${up}three.module.js"`;
    const target = from.startsWith("three/addons/") ? from.slice(13) : posix.join(posix.dirname(path), from);
    addon(target);
    return `from "${up}addons/${target}"`;
  });
  const to = join(built, "addons", path);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, text);
}
const look = fileURLToPath(new URL("../SPK-017-moving-interface/", import.meta.url));
const change = (text, from, to) => { if (text.split(from).length !== 2) throw new Error(`SPK-017 changed: ${from}`); return text.replace(from, () => to); };
let highway = readFileSync(join(look, "highway.mjs"), "utf8").replace(/from "three\/addons\/([^"]+)"/g, (_, path) => { addon(path); return `from "./addons/${path}"`; }).replace('from "three"', 'from "./three.module.js"');
highway = change(highway, "export function createHighway(canvas) {", "export function createHighway(canvas, { early = true } = {}) {");
highway = change(highway, "composer.setSize(64, 36); composer.render(0);", "composer.setSize(64, 36); if (early) composer.render(0);");
// Handles for measuring what each part costs
highway = change(highway, "    renderer, burst:", "    renderer, composer, bloom, smooth, scene, back, neck, wall, dots, fires, burst:");
writeFileSync(join(built, "highway.mjs"), highway);
let game = readFileSync(join(look, "game.mjs"), "utf8");
game = change(game, "export function createGame(stage) {", "export function createGame(stage, options) {");
game = change(game, "createHighway(canvas)", "createHighway(canvas, options)");
game = change(game, "new ResizeObserver(resize).observe(canvas); ", ""); // This spike chooses the size
writeFileSync(join(built, "game.mjs"), game);
for (const file of ["pick.mjs", "theme.mjs"]) copyFileSync(join(look, file), join(built, file));
console.log(`built/ has Three.js with ${done.size} addon files`);
