// A temporary copy of the package and the Biome settings above it, for scripts that break something on purpose. It is
// outside of the repository, because Biome refuses to work above a second root, also when an interrupted script left
// one behind.
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../feasibility");

export async function withCopy(work) {
  const base = mkdtempSync(join(tmpdir(), "strumfall-copy-"));
  const copy = join(base, "feasibility");
  try {
    for (const name of ["biome.jsonc", "biome", "src", "scripts", "headers.json"]) {
      cpSync(join(root, "..", name), join(base, name), { recursive: true });
    }
    mkdirSync(copy);
    for (const name of [
      ...["src", "tests", "checks", "types", "scripts", "index.html", "package.json", "biome.json"],
      ...[
        "tsconfig.json",
        "tsconfig.pure.json",
        "vite.config.ts",
        "vite.checks.config.ts",
        "vite.hosted.config.ts",
        "vitest.config.ts",
        "playwright.config.ts",
      ],
    ]) {
      cpSync(join(root, name), join(copy, name), { recursive: true });
    }
    symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
    return await work(copy);
  } finally {
    rmSync(base, { recursive: true });
  }
}
