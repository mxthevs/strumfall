import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
export default defineConfig({ test: { projects: [
  { test: { name: "rules", environment: "node", include: ["tests/rules.test.ts"] } },
  { extends: "./vite.config.ts", test: { name: "browser", include: ["tests/*.browser.test.ts"], browser: { enabled: true, headless: true, screenshotFailures: false, provider: playwright(), instances: [{ browser: "chromium" }] } } },
] } });
