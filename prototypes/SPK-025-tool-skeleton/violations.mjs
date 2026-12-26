// Adds one mistake at a time to a copy of the code, and expects the checks to fail and to name the file. Usage: node violations.mjs
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { borders } from "./borders.mjs";
const here = import.meta.dirname, base = mkdtempSync(join(here, ".violations-"));
const target = { chart: "chart/tempo", formats: "formats/read-length", gameplay: "gameplay/score", settings: "settings/defaults", storage: "storage/memory", library: "library/song", audio: "audio/tone", input: "input/devices", rendering: "rendering/highway", ui: "ui/song-list", app: "app/version" };
const cases = [["nothing wrong", {}, null]];
for (const [folder, allowed] of Object.entries(borders)) if (allowed) for (const other of Object.keys(borders)) if (other !== folder && !allowed.includes(other)) cases.push([`${folder} imports ${other}`, { [`src/${folder}/wrong.ts`]: `import * as other from "../${target[other]}";\nexport const used = other;\n` }, "wrong.ts"]);
cases.push(
  ["import from a deeper folder", { "src/audio/deep/er/wrong.ts": 'export { load } from "../../../storage/memory";\n' }, "wrong.ts"],
  ["import of a type only", { "src/gameplay/wrong.ts": 'import type { Song } from "../library/song";\nexport type Wrong = Song;\n' }, "wrong.ts"],
  ["dynamic import", { "src/chart/wrong.ts": 'export const later = () => import("../audio/tone");\n' }, "wrong.ts"],
  ["Preact outside ui", { "src/rendering/wrong.ts": 'import { h } from "preact";\nexport const wrong = h("p", null);\n' }, "wrong.ts"],
  ["Preact hooks in app", { "src/app/wrong.ts": 'import { useState } from "preact/hooks";\nexport const wrong = useState;\n' }, "wrong.ts"],
  ["circle of imports", { "src/chart/circle-a.ts": 'import { b } from "./circle-b";\nexport const a = (): number => b();\n', "src/chart/circle-b.ts": 'import { a } from "./circle-a";\nexport const b = (): number => a();\n' }, "circle-a.ts"],
  ...["chart", "formats", "gameplay", "settings"].map((folder) => [`the page in pure ${folder}`, { [`src/${folder}/wrong.ts`]: "export const title = () => document.title;\n" }, "wrong.ts"]),
  ["audio in a pure folder", { "src/gameplay/wrong.ts": "export const now = () => new AudioContext().currentTime;\n" }, "wrong.ts"],
  ["file name in camel case", { "src/chart/wrongName.ts": "export const fine = 1;\n" }, "wrongName.ts"],
  ["file name with underscore", { "src/chart/wrong_name.ts": "export const fine = 1;\n" }, "wrong_name.ts"],
  ["component file in Pascal case", { "src/ui/WrongName.tsx": "export const Fine = () => <p>Synthetic</p>;\n" }, "WrongName.tsx"],
  ["wrong type", { "src/chart/wrong.ts": 'export const wrong: number = "text";\n' }, "wrong.ts"],
  ["wrong type in a worker", { "src/library/wrong.worker.ts": 'import type { Song } from "./song";\npostMessage({ id: "text" } satisfies Partial<Song>);\n' }, "wrong.worker.ts"],
  ["possibly missing item", { "src/chart/wrong.ts": "export const first = (list: number[]): number => list[0];\n" }, "wrong.ts"],
  ["forgotten promise", { "src/storage/wrong.ts": 'import { save } from "./memory";\nexport function wrong() {\n\tsave("a", 1);\n}\n' }, "wrong.ts"],
);
const run = (folder) => new Promise((done) => { const child = spawn(process.execPath, [join(here, "checks.mjs"), folder]); let text = ""; child.stdout.on("data", (part) => { text += part; }); child.stderr.on("data", (part) => { text += part; }); child.on("close", (code) => done({ code, text })); });
let failures = 0;
const queue = cases.entries();
async function work() {
  for (const [i, [what, files, name]] of queue) {
    const folder = join(base, String(i));
    for (const part of ["src", "tests", "types", "biome.json", "tsconfig.json", "tsconfig.pure.json", "tsconfig.worker.json", "package.json", "serve.mjs"]) cpSync(join(here, part), join(folder, part), { recursive: true });
    symlinkSync(join(here, "node_modules"), join(folder, "node_modules"));
    for (const [path, content] of Object.entries(files)) { cpSync(join(here, "types/pure.d.ts"), join(folder, path), { recursive: true }); writeFileSync(join(folder, path), content); }
    const { code, text } = await run(folder);
    // The message must be about the mistake: its file is named, and no other source file is
    const named = [...new Set([...text.matchAll(/((?:src|tests)\/[\w./-]+\.tsx?)(?:[:(]\d| lint\/)/g)].map(([, file]) => file.split("/").pop()))];
    // A pure folder that imports another makes the type check read that one too, and name its lines
    const pulls = /^(chart|formats|gameplay|settings) imports|dynamic|type only/.test(what);
    const good = name ? code === 1 && named.includes(name) && (pulls || named.every((file) => Object.keys(files).some((path) => path.endsWith(file)))) : code === 0;
    if (!good) { failures += 1; console.log(`FAIL ${what}: code ${code}, named ${named}\n${text.slice(0, 1500)}`); }
  }
}
try { await Promise.all(Array.from({ length: 4 }, work)); } finally { rmSync(base, { recursive: true }); }
console.log(`${cases.length - 1 - failures} of ${cases.length - 1} mistakes noticed, ${failures} wrong`);
process.exitCode = failures ? 1 : 0;
