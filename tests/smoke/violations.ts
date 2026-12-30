import type { Page } from "@playwright/test";

/** Every directive of the policy (ADR-0015) that the page breaks from now on. Call it before opening the page. */
export async function watchViolations(page: Page) {
  const violations: string[] = [];
  await page.exposeFunction("noteViolation", (what: string) => violations.push(what));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", ({ violatedDirective }) => {
      (globalThis as unknown as { noteViolation: (what: string) => void }).noteViolation(violatedDirective);
    });
  });
  return violations;
}
