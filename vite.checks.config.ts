import { defineConfig, mergeConfig } from "vite";
import game from "./vite.config";

// The check pages use the code of the game, but are never part of its build
export default mergeConfig(
  game,
  defineConfig({
    root: "tests/pages",
    base: "/checks/",
    build: {
      outDir: "../../dist-checks",
      emptyOutDir: true,
      rolldownOptions: {
        input: ["", "audio/", "calibration/", "highway/", "picture/", "playing/"].map(
          (folder) => `tests/pages/${folder}index.html`,
        ),
      },
    },
  }),
);
