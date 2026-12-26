import { defineConfig } from "@playwright/test";
export default defineConfig({ testDir: "tests", testMatch: "*.spec.ts", retries: 0, workers: 4, timeout: 30000, reporter: "line", projects: [{ name: "chromium", use: { browserName: "chromium" } }, { name: "firefox", use: { browserName: "firefox" } }] });
