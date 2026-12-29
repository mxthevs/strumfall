import "./no-direct-connections"; // First, so that nothing can keep the feature
import { keepInBrowser } from "../storage/in-browser";
import type { Message } from "../ui/messages";
import { showPage } from "../ui/page";
import { createKeptSettings } from "./kept-settings";
import { createLog } from "./log";
import { createProblems } from "./problems";
import { watchPage } from "./watch-page";

function findPlace() {
  const place = document.getElementById("app");
  if (!place) throw new Error("The page has no place for the game");
  return place;
}

const draw = (messages: readonly Message[]) => {
  showPage(place, { messages, onClose: problems.close, onReload: () => location.reload(), log: logPanel, deletion });
};

function show(messages: readonly Message[]) {
  try {
    draw(messages);
  } catch {
    log.add("page", "unexpected-error"); // Only counted: another message would fail in the same way, without an end
  }
}

const place = findPlace();
const log = createLog({ now: () => performance.now(), build: __BUILD__, browser: navigator.userAgent });
const problems = createProblems(log, show);
const logPanel = { makeText: log.text, onCopyRefused: () => problems.report("log", "copy-refused") };
const saved = keepInBrowser({
  onProblem: (code, versions) => problems.report("storage", code, versions),
  onSolved: (code) => problems.solve("storage", code),
});
const settings = createKeptSettings(saved, () => problems.report("settings", "not-understood"));
const deletion = { deleteEverything: settings.deleteEverything };
watchPage(problems);
draw([]); // If this fails, the game has not started, and the page goes on saying so
document.getElementById("not-started")?.remove();
