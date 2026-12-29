import { defineConfig, mergeConfig } from "vite";
import game from "./vite.config";

// The check pages use the code of the game, but are never part of its build
export default mergeConfig(
  game,
  defineConfig({
    root: "checks",
    base: "/audio-check/",
    build: {
      outDir: "../dist-checks",
      emptyOutDir: true,
      rolldownOptions: { input: ["checks/audio.html", "checks/calibration.html", "checks/whole-game.html"] },
    },
  }),
);
