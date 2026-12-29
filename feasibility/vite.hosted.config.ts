import { defineConfig, mergeConfig } from "vite";
import game from "./vite.config";

const protection = /\/src\/app\/no-direct-connections\.ts$/;

// Only the measurement page, with relative addresses, for a private hosted copy (SPEC-001, AC-26)
export default mergeConfig(
  game,
  defineConfig({
    root: "checks",
    base: "./",
    plugins: [
      {
        // The host puts names of WebRTC there that cannot be removed, so the game would refuse to start. Only this copy may
        // go without the protection of ADR-0015: it plays one synthetic song and never opens content of a user
        name: "without-the-protection",
        load: (id) => (protection.test(id) ? "export {};" : null),
      },
    ],
    build: {
      outDir: "../dist-hosted",
      emptyOutDir: true,
      rolldownOptions: { input: ["checks/whole-game.html"] },
    },
  }),
);
