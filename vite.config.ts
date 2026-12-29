import { execFileSync } from "node:child_process";
import { defineConfig } from "vite";
import headers from "./headers.json" with { type: "json" };

function currentCommit() {
  try {
    // Without the names of tags, which mark something else
    return execFileSync("git", ["describe", "--always", "--dirty", "--exclude=*"], { encoding: "utf8" }).trim();
  } catch {
    return "unknown"; // Built from a copy without Git
  }
}

export default defineConfig({
  define: { __BUILD__: JSON.stringify(currentCommit()) },
  build: {
    assetsInlineLimit: 0, // The security policy blocks data: addresses (ADR-0002)
    license: { fileName: "licenses.json" }, // For scripts/write-licenses.mjs
  },
  // Isolation only: the security policy would block the development server's own scripts. Tests use the real build
  server: {
    headers: {
      "cross-origin-opener-policy": headers["cross-origin-opener-policy"],
      "cross-origin-embedder-policy": headers["cross-origin-embedder-policy"],
    },
  },
  worker: { format: "es" },
  oxc: { jsx: { importSource: "preact" } },
});
