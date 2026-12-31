// The import tables of ADR-0005 and ADR-0018, and the Biome settings that follow from them.
// Usage: node scripts/borders.mjs   (writes src/biome.json)
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

// null: may import everything. Every folder may also import shared
export const borders = {
  shared: [],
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

export const isAllowed = (folder, other) => {
  return folder === other || borders[folder] === null || other === "shared" || borders[folder].includes(other);
};

function rule(folder) {
  const patterns = [];
  const forbidden = folders.filter((other) => !isAllowed(folder, other));
  if (forbidden.length) {
    const allowed = folders.filter((other) => other !== folder && isAllowed(folder, other));
    patterns.push({
      group: forbidden.flatMap((other) => [`**/${other}`, `**/${other}/**`]),
      message: `${folder} may import only: ${allowed.join(", ") || "nothing"} (ADR-0005, ADR-0018)`,
    });
  }
  if (folder !== "ui") {
    patterns.push({ group: ["preact", "preact/**"], message: "Only ui may import Preact (ADR-0003)" });
  }
  if (folder !== "rendering") {
    patterns.push({ group: ["three", "three/**"], message: "Only rendering may import Three.js (ADR-0017)" });
  }
  return {
    includes: [`${folder}/**`],
    linter: { rules: { style: { noRestrictedImports: { level: "error", options: { patterns } } } } },
  };
}

// Only production code is held to these (docs/development/code-quality.md)
const quality = {
  complexity: {
    noExcessiveCognitiveComplexity: { level: "error", options: { maxAllowedComplexity: 15 } },
  },
  style: {
    useNamingConvention: {
      level: "error",
      options: {
        strictCase: false,
        conventions: [
          { selector: { kind: "const", scope: "global" }, formats: ["CONSTANT_CASE", "camelCase", "PascalCase"] },
          { selector: { kind: "const" }, formats: ["camelCase"] },
          { match: ".*" },
        ],
      },
    },
  },
};

// Patterns are relative to src/. All other rules come from biome.jsonc in the root
const settings = {
  $schema: "../node_modules/@biomejs/biome/configuration_schema.json",
  root: false,
  extends: "//",
  files: { includes: ["**", "!**/*.md"] },
  linter: { rules: quality },
  overrides: [
    { includes: ["biome.json"], formatter: { enabled: false } }, // Written by this script
    ...folders.map(rule),
  ],
};
/** The text of src/biome.json. */
export const biomeConfig = `${JSON.stringify(settings, null, 2)}\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(resolve(import.meta.dirname, "../src/biome.json"), biomeConfig);
}
