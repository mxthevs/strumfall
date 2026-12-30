import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/smoke",
  fullyParallel: true,
  workers: 4,
  retries: 0, // A repeated attempt would hide an unreliable test
  timeout: 30_000,
  reporter: "line",
  projects: [
    { name: "chromium", testIgnore: "audio.spec.ts", use: { browserName: "chromium" } },
    // Plays in real time, so on a busy computer the sound itself stops for moments. `game:sound` runs it alone
    { name: "sound", testMatch: "audio.spec.ts", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
  ],
});
