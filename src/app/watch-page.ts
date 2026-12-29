import type { Problems } from "./problems";

// The browser would write its own message to the console, and that may contain a path. Development keeps it
const hideMessage = (event: Event) => {
  if (import.meta.env.PROD) event.preventDefault();
};

/** Catches everything that nobody expected, for the whole page (SPEC-002, F-9). */
export function watchPage(problems: Problems) {
  addEventListener("error", (event) => {
    hideMessage(event);
    problems.report("page", "unexpected-error");
  });
  addEventListener("unhandledrejection", (event) => {
    hideMessage(event);
    problems.report("page", "forgotten-failure");
  });
  document.addEventListener("securitypolicyviolation", () => problems.report("page", "blocked-by-policy"));
}
