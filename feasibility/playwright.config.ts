import { defineConfig } from "@playwright/test";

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
      use: { browserName: "firefox", launchOptions: { firefoxUserPrefs: { "media.volume_scale": "0.0" } } },
    },
  ],
});
