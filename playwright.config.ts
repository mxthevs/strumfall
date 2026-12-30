import { defineConfig } from "@playwright/test";

// Firefox examines the graphics when it starts. If a busy computer needs more than about 4 s for that, it refuses WebGL 2
// until it is closed (SPEC-004, results). This leaves the examination out of the decision
const firefoxUserPrefs = { "webgl.force-enabled": true };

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
    { name: "firefox", use: { browserName: "firefox", launchOptions: { firefoxUserPrefs } } },
  ],
});
