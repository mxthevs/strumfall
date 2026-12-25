import { defineConfig } from "@playwright/test";
// "edge" uses the owner's Windows Edge, through the relay that tests/smoke.spec.ts opens
export default defineConfig({ testDir: "tests", testMatch: "*.spec.ts", workers: 1, timeout: 50000, reporter: "list",
  use: { baseURL: "http://localhost:4181", viewport: { width: 1280, height: 720 } },
  webServer: { command: "pnpm exec vite build && pnpm exec vite preview --port 4181 --strictPort", port: 4181 },
  projects: [{ name: "chromium" }, { name: "edge" }] });
