import { defineConfig, mergeConfig } from "vite";
import game from "./vite.config";

// Only the measurement page, with relative addresses, for a private hosted copy (SPEC-001, AC-26)
export default mergeConfig(
  game,
  defineConfig({
    root: "checks",
    base: "./",
    build: {
      outDir: "../dist-hosted",
      emptyOutDir: true,
      rolldownOptions: { input: ["checks/whole-game.html"] },
    },
  }),
);
