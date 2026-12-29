import { defineConfig, mergeConfig } from "vite";
import game from "./vite.config";

// The check page uses the code of the game, but is never part of its build
export default mergeConfig(
  game,
  defineConfig({ root: "tests/pages", base: "/checks/", build: { outDir: "../../dist-checks", emptyOutDir: true } }),
);
