// Copies a page and its modules to hosted/, which Git ignores, with Three.js beside it and paths instead of package names.
// The host starts a module of its own before the page. Firefox before 162 then ignores the page's import map, so the hosted copy must not need one.
// Usage: node host.mjs <spike folder> <page> <module>...
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";

const [folder, page, ...modules] = process.argv.slice(2);
const from = resolve(folder);
const three = join(from, "node_modules/three");
const to = join(from, "hosted");
rmSync(to, { recursive: true, force: true });
mkdirSync(join(to, "three"), { recursive: true });
for (const file of ["three.module.js", "three.core.js"]) {
  copyFileSync(join(three, "build", file), join(to, "three", file));
}
copyFileSync(join(three, "LICENSE"), join(to, "three/license.txt"));

const done = new Set();
function addon(path) {
  if (done.has(path)) {
    return;
  }
  done.add(path);
  const up = "../".repeat(path.split("/").length);
  const text = readFileSync(join(three, "examples/jsm", path), "utf8").replace(/from\s+(['"])([^'"]+)\1/g, (_, quote, name) => {
    if (name === "three") {
      return `from "${up}three.module.js"`;
    }
    const target = name.startsWith("three/addons/") ? name.slice(13) : posix.join(posix.dirname(path), name);
    addon(target);
    return `from "${up}addons/${target}"`;
  });
  const file = join(to, "three/addons", path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
for (const file of modules) {
  const text = readFileSync(join(from, file), "utf8").replace(/from "three(?:\/addons\/([^"]+))?"/g, (_, path) => {
    if (!path) {
      return 'from "./three/three.module.js"';
    }
    addon(path);
    return `from "./three/addons/${path}"`;
  });
  writeFileSync(join(to, file), text);
}
const html = readFileSync(join(from, page), "utf8");
const without = html.replace(/<script type="importmap">.*?<\/script>\n/s, "");
if (without === html) {
  throw new Error(`${page} has no import map`);
}
writeFileSync(join(to, "index.html"), without);
console.log(`hosted/ has ${modules.length} modules and ${done.size} addon files`);
