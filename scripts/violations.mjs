// Proves that the checks notice mistakes. Each deliberate mistake has its own file, and all of them go into one copy of
// the game: every file must be reported for the expected reason, and the copy without mistakes must pass.
// Usage: node scripts/violations.mjs
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { borders, isAllowed, pure } from "./borders.mjs";
import { runChecks } from "./checks.mjs";
import { withCopy } from "./copy.mjs";

const border = "lint/style/noRestrictedImports";
const cycle = "lint/suspicious/noImportCycles";
const fileName = "lint/style/useFilenamingConvention";
const promise = "lint/nursery/noFloatingPromises";
const constantCase = "lint/style/useNamingConvention";
const noFolder = "not in a folder of ADR-0005 or ADR-0018";
const braces = " plugin "; // Biome names no single plugin, and braces.grit is the only one
const wrongType = "error TS2322";
const noTimer = "error TS2304"; // "Cannot find name"
const unknownName = "error TS2584"; // "Cannot find name", with the advice to add the browser's types

// [file below src, content, expected reason]
const mistakes = [];
for (const folder of Object.keys(borders)) {
  for (const other of Object.keys(borders)) {
    if (isAllowed(folder, other)) continue;
    mistakes.push([`${folder}/uses-${other}.ts`, `export { stub } from "../${other}/stub";\n`, border]);
  }
}
for (const folder of [...pure, "shared"]) {
  mistakes.push([`${folder}/uses-page.ts`, "export const title = () => document.title;\n", unknownName]);
}
for (const folder of pure) {
  mistakes.push([
    `${folder}/uses-timer.ts`,
    "export const later = (work: () => void) => setTimeout(work, 1);\n",
    noTimer,
  ]);
}
mistakes.push(
  ["audio/deep/er/uses-storage.ts", 'export { stub } from "../../../storage/stub";\n', border],
  ["gameplay/uses-type.ts", 'import type { Stub } from "../library/stub";\nexport type Mine = Stub;\n', border],
  ["chart/uses-later.ts", 'export const later = () => import("../audio/stub");\n', border],
  ["rendering/uses-preact.ts", 'import { h } from "preact";\n\nexport const wrong = h("p", null);\n', border],
  ["app/uses-hooks.ts", 'import { useState } from "preact/hooks";\n\nexport const wrong = useState;\n', border],
  ["app/uses-three.ts", 'import { Color } from "three";\n\nexport const wrong = new Color();\n', border],
  ["util/shared.ts", "export const fine = 1;\n", noFolder],
  ["loose.ts", "export const fine = 1;\n", noFolder],
  ["chart/circle-a.ts", 'import { b } from "./circle-b";\n\nexport const a = (): number => b();\n', cycle],
  ["chart/circle-b.ts", 'import { a } from "./circle-a";\n\nexport const b = (): number => a();\n', cycle],
  ["chart/wrongName.ts", "export const fine = 1;\n", fileName],
  ["chart/wrong_name.ts", "export const fine = 1;\n", fileName],
  ["ui/WrongName.tsx", "export const Fine = () => <p>Synthetic</p>;\n", fileName],
  ["storage/constant.ts", "export function wrong() {\n  const MOST = 5;\n  return MOST;\n}\n", constantCase],
  ["chart/wrong-type.ts", 'export const wrong: number = "text";\n', wrongType],
  ["chart/missing-item.ts", "export const first = (list: number[]): number => list[0];\n", wrongType],
  ["storage/forgotten.ts", "const save = async () => {};\n\nexport function wrong() {\n  save();\n}\n", promise],
);

// Bodies that take more than one line, and what the automatic fix must make of them
const long = `"${"x".repeat(100)}"`;
const bodies = [
  ["if", `if (a)\n  b(${long});\n`, `if (a) {\n  b(${long});\n}\n`],
  ["else", `if (a) b("");\nelse\n  b(${long});\n`, `if (a) b("");\nelse {\n  b(${long});\n}\n`],
  ["if-else", `if (a)\n  b(${long});\nelse b("");\n`, `if (a) {\n  b(${long});\n} else b("");\n`],
  ["loop", `for (const c of "")\n  b(c + ${long});\n`, `for (const c of "") {\n  b(c + ${long});\n}\n`],
  ["while", `while (a)\n  b(${long});\n`, `while (a) {\n  b(${long});\n}\n`],
  ["do", `do\n  b(${long});\nwhile (a);\n`, `do {\n  b(${long});\n} while (a);\n`],
  [
    "nested",
    `for (const c of "")\n  if (a) {\n    b(c);\n  }\n`,
    `for (const c of "") {\n  if (a) {\n    b(c);\n  }\n}\n`,
  ],
  ["arrow", `b((c) =>\n  c + ${long});\n`, `b((c) => {\n  return c + ${long};\n});\n`],
  ["object", `b(() => ({\n  c: ${long},\n}));\n`, `b(() => {\n  return {\n    c: ${long},\n  };\n});\n`],
].map(([name, ...texts]) => {
  return [`app/body-${name}.ts`, ...texts.map((text) => `import { a, b } from "./bodies";\n\n${text}`)];
});
for (const [file, before] of bodies) mistakes.push([file, before, braces]);
const shortBodies = `export const a: boolean = Math.random() > 2;
export const b = (value: unknown) => String(value);

if (a) b("");
else if (b("")) b(1);
else b(2);
for (const c of "") b(c);
while (a) b("");
do b("");
while (a);
`;

await withCopy(async (copy) => {
  const write = (file, content) => {
    mkdirSync(dirname(join(copy, "src", file)), { recursive: true });
    writeFileSync(join(copy, "src", file), content);
  };
  for (const folder of Object.keys(borders)) {
    write(`${folder}/stub.ts`, "export const stub = 1;\nexport type Stub = typeof stub;\n");
  }
  write("app/bodies.ts", shortBodies);
  write("shared/uses-timer.ts", "export const later = (work: () => void) => setTimeout(work, 1);\n"); // Allowed there
  const before = await runChecks(copy);
  const clean = before.every(({ failed }) => !failed);
  if (!clean) console.log(before.map(({ text }) => text).join("\n"));

  for (const [file, content] of mistakes) write(file, content);
  const lines = (await runChecks(copy, ".", { maxDiagnostics: "none" })).flatMap(({ text }) => text.split("\n"));
  const missed = mistakes.filter(
    ([file, , reason]) => !lines.some((line) => line.startsWith(`src/${file}`) && line.includes(reason)),
  );
  for (const [file, , reason] of missed) console.log(`MISSED src/${file}: expected ${reason}`);
  console.log(`${mistakes.length - missed.length} of ${mistakes.length} mistakes noticed for the expected reason`);
  console.log(`Without them, the checks ${clean ? "pass" : "FAIL"}`);

  spawnSync(join(copy, "node_modules/.bin/biome"), ["check", "--write", "src/app"], { cwd: copy });
  const unfixed = bodies.filter(([file, , after]) => readFileSync(join(copy, "src", file), "utf8") !== after);
  for (const [file] of unfixed) console.log(`WRONG FIX src/${file}:\n${readFileSync(join(copy, "src", file), "utf8")}`);
  console.log(`${bodies.length - unfixed.length} of ${bodies.length} bodies fixed as expected`);
  process.exitCode = missed.length || unfixed.length || !clean ? 1 : 0;
});
