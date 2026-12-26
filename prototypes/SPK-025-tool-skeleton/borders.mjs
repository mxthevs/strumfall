// The table of ADR-0005, and the Biome settings that follow from it. Usage: node borders.mjs   (writes biome.json)
import { writeFileSync } from "node:fs";
export const borders = {
  chart: [], formats: ["chart"], gameplay: ["chart"], settings: [], storage: [], library: ["chart", "formats", "storage"], audio: [],
  input: ["settings"], rendering: ["chart", "gameplay", "settings"], ui: ["library", "settings"], app: null,
};
const folders = Object.keys(borders);
const rule = (folder, allowed) => {
  const forbidden = folders.filter((other) => other !== folder && !allowed.includes(other));
  const patterns = [{ group: forbidden.flatMap((other) => [`**/${other}`, `**/${other}/**`]), message: `${folder} may import only: ${allowed.join(", ") || "nothing"} (ADR-0005)` }];
  if (folder !== "ui") patterns.push({ group: ["preact", "preact/**"], message: "Only ui may import Preact (ADR-0003)" });
  return { includes: [`src/${folder}/**`], linter: { rules: { style: { noRestrictedImports: { level: "error", options: { patterns } } } } } };
};
const config = {
  $schema: "./node_modules/@biomejs/biome/configuration_schema.json",
  files: { includes: ["src/**", "tests/**"] },
  formatter: { indentStyle: "tab", lineWidth: 120 },
  linter: { domains: { project: "recommended" }, rules: {
    style: { useFilenamingConvention: { level: "error", options: { filenameCases: ["kebab-case"] } } },
    suspicious: { noImportCycles: "error" },
    nursery: { noFloatingPromises: "error" },
  } },
  overrides: [{ includes: ["biome.json"], formatter: { enabled: false } }, ...Object.entries(borders).filter(([, allowed]) => allowed).map(([folder, allowed]) => rule(folder, allowed)), rule("app", folders)],
};
writeFileSync(new URL("biome.json", import.meta.url), `${JSON.stringify(config, null, "\t")}\n`);
