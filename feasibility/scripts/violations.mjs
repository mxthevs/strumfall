// Proves that the checks notice mistakes. Each deliberate mistake has its own file, and all of them go into one copy of
// the package: every file must be reported for the expected reason, and the copy without mistakes must pass.
// Usage: node scripts/violations.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { borders, pure } from "./borders.mjs";
import { runChecks } from "./checks.mjs";
import { withCopy } from "./copy.mjs";

const border = "lint/style/noRestrictedImports";
const cycle = "lint/suspicious/noImportCycles";
const fileName = "lint/style/useFilenamingConvention";
const promise = "lint/nursery/noFloatingPromises";
const noFolder = "not in a folder of ADR-0005";
const wrongType = "error TS2322";
const unknownName = "error TS2584"; // "Cannot find name", with the advice to add the browser's types

// [file below src, content, expected reason]
const mistakes = [];
for (const [folder, allowed] of Object.entries(borders)) {
  if (!allowed) continue;
  for (const other of Object.keys(borders)) {
    if (other === folder || allowed.includes(other)) continue;
    mistakes.push([`${folder}/uses-${other}.ts`, `export { stub } from "../${other}/stub";\n`, border]);
  }
}
for (const folder of pure) {
  mistakes.push([`${folder}/uses-page.ts`, "export const title = () => document.title;\n", unknownName]);
}
mistakes.push(
  ["audio/deep/er/uses-storage.ts", 'export { stub } from "../../../storage/stub";\n', border],
  ["gameplay/uses-type.ts", 'import type { Stub } from "../library/stub";\nexport type Mine = Stub;\n', border],
  ["chart/uses-later.ts", 'export const later = () => import("../audio/stub");\n', border],
  ["rendering/uses-preact.ts", 'import { h } from "preact";\n\nexport const wrong = h("p", null);\n', border],
  ["app/uses-hooks.ts", 'import { useState } from "preact/hooks";\n\nexport const wrong = useState;\n', border],
  ["util/shared.ts", "export const fine = 1;\n", noFolder],
  ["loose.ts", "export const fine = 1;\n", noFolder],
  ["chart/circle-a.ts", 'import { b } from "./circle-b";\n\nexport const a = (): number => b();\n', cycle],
  ["chart/circle-b.ts", 'import { a } from "./circle-a";\n\nexport const b = (): number => a();\n', cycle],
  ["chart/wrongName.ts", "export const fine = 1;\n", fileName],
  ["chart/wrong_name.ts", "export const fine = 1;\n", fileName],
  ["ui/WrongName.tsx", "export const Fine = () => <p>Synthetic</p>;\n", fileName],
  ["chart/wrong-type.ts", 'export const wrong: number = "text";\n', wrongType],
  ["chart/missing-item.ts", "export const first = (list: number[]): number => list[0];\n", wrongType],
  ["storage/forgotten.ts", "const save = async () => {};\n\nexport function wrong() {\n  save();\n}\n", promise],
);

await withCopy(async (copy) => {
  const write = (file, content) => {
    mkdirSync(dirname(join(copy, "src", file)), { recursive: true });
    writeFileSync(join(copy, "src", file), content);
  };
  for (const folder of Object.keys(borders)) {
    write(`${folder}/stub.ts`, "export const stub = 1;\nexport type Stub = typeof stub;\n");
  }
  const before = await runChecks(copy);
  const clean = before.every(({ failed }) => !failed);
  if (!clean) console.log(before.map(({ text }) => text).join("\n"));

  for (const [file, content] of mistakes) write(file, content);
  const lines = (await runChecks(copy, { maxDiagnostics: "none" })).flatMap(({ text }) => text.split("\n"));
  const missed = mistakes.filter(
    ([file, , reason]) => !lines.some((line) => line.startsWith(`src/${file}`) && line.includes(reason)),
  );
  for (const [file, , reason] of missed) console.log(`MISSED src/${file}: expected ${reason}`);
  console.log(`${mistakes.length - missed.length} of ${mistakes.length} mistakes noticed for the expected reason`);
  console.log(`Without them, the checks ${clean ? "pass" : "FAIL"}`);
  process.exitCode = missed.length || !clean ? 1 : 0;
});
