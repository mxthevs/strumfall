import type { Page } from "@playwright/test";

/**
 * Waits for a text of the player that goes away by itself, such as a second of the countdown. The page looks in every
 * frame. `expect` looks only now and then, so it can miss such a text (docs/testing/strategy.md, "Repeatable tests").
 */
export function seePassingText(page: Page, text: string) {
  const isShown = (wanted: string) => document.querySelector(".play-text")?.textContent?.includes(wanted);
  return page.waitForFunction(isShown, text, { polling: "raf", timeout: 10_000 });
}
