import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// UI=<name> builds one option alone, to weigh it without the measuring code. Otherwise all pages are built.
const only = process.env.UI;
const entry = { plain: "src/plain/ui.ts", preact: "src/preact/ui.tsx", react: "src/react/ui.tsx", svelte: "src/svelte/view.svelte.ts" };
const folder = (path) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  plugins: [svelte()],
  // The highway comes from SPK-006, which may not have its packages installed
  resolve: { alias: [{ find: /^three\/addons/, replacement: folder("node_modules/three/examples/jsm") }, { find: /^three$/, replacement: folder("node_modules/three/build/three.module.js") }] },
  server: { fs: { allow: [".."] } },
  build: only
    ? { outDir: `dist/size-${only}`, rollupOptions: { input: entry[only], preserveEntrySignatures: "strict", output: { entryFileNames: "ui.js" } } }
    : { outDir: "dist/pages", rollupOptions: { input: Object.keys(entry).map((name) => `${name}.html`) } },
});
