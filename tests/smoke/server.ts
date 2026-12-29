import { test as base } from "@playwright/test";
import { serve } from "../../scripts/serve.mjs";

/** A test with its own server, which serves the real build with the headers of ADR-0015. */
export const test = base.extend<{ server: Awaited<ReturnType<typeof serve>> }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright demands a pattern as the first parameter
  server: async ({}, use) => {
    const server = await serve();
    await use(server);
    server.close();
  },
});
