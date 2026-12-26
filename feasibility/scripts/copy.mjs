// A temporary copy of the package, for scripts that break something on purpose. It is outside of the package, because
// Biome refuses to work above a second biome.json, also when an interrupted script left one behind.
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

export async function withCopy(work) {
  const copy = mkdtempSync(join(tmpdir(), "strumfall-copy-"));
  try {
    for (const name of [
      ...["src", "tests", "types", "scripts", "index.html", "package.json", "headers.json", "biome.json"],
      ...["tsconfig.json", "tsconfig.pure.json", "vite.config.ts", "vitest.config.ts", "playwright.config.ts"],
    ]) {
      cpSync(join(root, name), join(copy, name), { recursive: true });
    }
    symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
    return await work(copy);
  } finally {
    rmSync(copy, { recursive: true });
  }
}
