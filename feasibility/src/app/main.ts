import "./no-direct-connections"; // First, so that nothing can keep the feature
import "./style.css";
import { showStart } from "../ui/start";
import { measureEnvironment } from "./environment";
import { createReport } from "./report";

const report = createReport();
// The browser would write its own message to the console, and that may contain a path. Development keeps it
const hideMessage = (event: Event) => {
  if (import.meta.env.PROD) event.preventDefault();
};
addEventListener("error", (event) => {
  report.problem("page", "unexpected error");
  hideMessage(event);
});
addEventListener("unhandledrejection", (event) => {
  report.problem("page", "forgotten failure");
  hideMessage(event);
});
document.addEventListener("securitypolicyviolation", () => {
  report.problem("policy", "blocked by the security policy");
});

const root = document.getElementById("app");
if (!root) throw new Error("The page has no place for the game");
const environment = await measureEnvironment();
showStart(root, {
  makeReport: () => report.text(environment()),
  onCopyFailed: () => report.problem("report", "could not copy"),
});
