import "./no-direct-connections"; // First, so that nothing can keep the feature
import "./style.css";
import { showStart } from "../ui/start";
import { createControls } from "./controls";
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
const reportSource = {
  makeReport: () => report.text(environment(), controls.lines()),
  onCopyFailed: () => report.problem("report", "could not copy"),
};
const controls = createControls(
  () => report.problem("input", "could not open the guitar"),
  (view) => showStart(root, reportSource, { choose: controls.choose, check: controls.check }, view),
);
controls.start();
