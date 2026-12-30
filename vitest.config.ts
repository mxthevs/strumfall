import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const passes = ["EffectComposer", "FXAAPass", "OutputPass", "Pass", "UnrealBloomPass"];
const packages = [
  ...["preact", "preact/hooks", "preact/jsx-runtime", "preact/jsx-dev-runtime"],
  ...["three", "three/addons/shaders/CopyShader.js"],
  ...passes.map((name) => `three/addons/postprocessing/${name}.js`),
];

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["tests/**/*.test.ts"],
          exclude: ["tests/**/*.browser.test.ts"],
        },
      },
      {
        extends: "./vite.config.ts",
        // Prepared before the first test. Vite would otherwise find them on the way, and load a running test again
        optimizeDeps: { include: packages },
        test: {
          name: "browser",
          include: ["tests/**/*.browser.test.{ts,tsx}"],
          fileParallelism: false, // Drawing without a graphics chip needs the whole computer
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
