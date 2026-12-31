import { mergeConfig } from "vite";
import game from "./vite.config";

// Only the measurement page, with relative addresses, for a private hosted copy: it measures computers that cannot reach
// our server (docs/testing/performance-budgets.md). It plays one synthetic song and never opens content of a user.
export default mergeConfig(game, {
  root: "tests/pages/playing",
  base: "./",
  build: { outDir: "../../../dist-hosted", emptyOutDir: true },
});
