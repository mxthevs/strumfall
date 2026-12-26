// The table of ADR-0005, and the Biome settings that follow from it.
// Usage: node scripts/borders.mjs   (writes biome.json)
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// null: may import everything
export const borders = {
  chart: [],
  formats: ["chart"],
  gameplay: ["chart"],
  settings: [],
  storage: [],
  library: ["chart", "formats", "storage"],
  audio: [],
  input: ["settings"],
  rendering: ["chart", "gameplay", "settings"],
  ui: ["library", "settings"],
  app: null,
};
export const pure = ["chart", "formats", "gameplay", "settings"];

const folders = Object.keys(borders);

function rule(folder, allowed) {
  const forbidden = folders.filter((other) => other !== folder && !allowed.includes(other));
  const patterns = [];
  if (forbidden.length) {
    patterns.push({
      group: forbidden.flatMap((other) => [`**/${other}`, `**/${other}/**`]),
      message: `${folder} may import only: ${allowed.join(", ") || "nothing"} (ADR-0005)`,
    });
  }
  if (folder !== "ui") {
    patterns.push({ group: ["preact", "preact/**"], message: "Only ui may import Preact (ADR-0003)" });
  }
  return {
    includes: [`src/${folder}/**`],
    linter: { rules: { style: { noRestrictedImports: { level: "error", options: { patterns } } } } },
  };
}

const config = {
  $schema: "./node_modules/@biomejs/biome/configuration_schema.json",
  files: { includes: ["src/**", "tests/**", "scripts/**", "types/**", "*.ts", "*.html"] },
  formatter: { indentStyle: "space", lineWidth: 120 },
  linter: {
    domains: { project: "recommended" },
    rules: {
      style: { useFilenamingConvention: { level: "error", options: { filenameCases: ["kebab-case"] } } },
      suspicious: { noImportCycles: "error" },
      nursery: { noFloatingPromises: "error" },
    },
  },
  overrides: [
    { includes: ["biome.json"], formatter: { enabled: false } }, // Written by this script
    ...folders.map((folder) => rule(folder, borders[folder] ?? folders)),
  ],
};

export const biomeConfig = `${JSON.stringify(config, null, 2)}\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL("../biome.json", import.meta.url), biomeConfig);
}
