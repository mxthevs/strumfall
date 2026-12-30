import { defineConfig } from "@playwright/test";

// Firefox examines the graphics when it starts. If a busy computer needs more than about 4 s for that, it refuses WebGL 2
// until it is closed (SPEC-004, results). This leaves the examination out of the decision
const firefoxUserPrefs = { "webgl.force-enabled": true, "media.volume_scale": "0.0" };

export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  fullyParallel: true,
  workers: 4,
  retries: 0, // A repeated attempt would hide an unreliable test
  timeout: 30_000,
  reporter: "line",
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    {
      name: "firefox",
      use: { browserName: "firefox", launchOptions: { firefoxUserPrefs } },
    },
  ],
});
