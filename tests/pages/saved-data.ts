// The game has no setting yet (SPEC-002, D-1), so this page shows what no page of the game can: saving, restarting the
// browser, a newer version, and a page that does not let go. For smoke tests, and for a person in Safari.
import { createKeptSettings } from "../../src/app/kept-settings";
import type { Step } from "../../src/storage/database";
import { DATABASE, keepInBrowser, STEPS } from "../../src/storage/in-browser";

const NAME = "check";
const version = Number(new URLSearchParams(location.search).get("version") ?? STEPS.length);
const laterSteps: Step[] = Array.from({ length: version - STEPS.length }, () => () => {});

const element = (id: string) => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no ${id}`);
  return found;
};
const say = (id: string, text: string) => {
  element(id).textContent = text;
};

const saved = keepInBrowser({
  steps: [...STEPS, ...laterSteps],
  onProblem: (code) => element("problems").append(Object.assign(document.createElement("li"), { textContent: code })),
  onSolved(code) {
    for (const item of element("problems").children) if (item.textContent === code) item.append(" (solved)");
  },
});
const settings = createKeptSettings(saved, () => {});
const understand = (value: unknown) => (typeof value === "number" ? value : undefined);
const showValue = async () => say("value", String(await settings.read<number | string>(NAME, understand, "none")));

element("save").onclick = async () => {
  const isSaved = await settings.write(NAME, Number(await settings.read(NAME, understand, 0)) + 1);
  say("result", isSaved ? "saved" : "not saved");
  await showValue();
};
element("delete").onclick = async () => {
  say("result", (await settings.deleteEverything()) ? "deleted" : "not deleted");
  await showValue();
};
element("hold").onclick = () => {
  const request = indexedDB.open(DATABASE);
  request.onsuccess = () => say("result", "holding"); // Without an answer to other pages, unlike the game
};
say("version", String(version));
await showValue();
