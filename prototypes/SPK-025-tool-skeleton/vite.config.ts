import { defineConfig } from "vite";
export default defineConfig({
  build: {
    assetsInlineLimit: 0, // The security policy blocks data: addresses (ADR-0002)
    outDir: process.env.OUT ?? "dist",
    emptyOutDir: true,
    rollupOptions: { input: { main: "index.html", sw: "src/app/service-worker.ts" }, output: { entryFileNames: (chunk) => (chunk.name === "sw" ? "sw.js" : "assets/[name]-[hash].js") } },
  },
  worker: { format: "es" },
  oxc: { jsx: { importSource: "preact" } },
});
