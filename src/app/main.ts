import "./no-direct-connections"; // First, so that nothing can keep the feature
import { keepInBrowser } from "../storage/in-browser";
import type { Message } from "../ui/messages";
import { showPage } from "../ui/page";
import { openGameLibrary } from "./game-library";
import { createKeptSettings } from "./kept-settings";
import { createLog } from "./log";
import { moveBackground } from "./move-background";
import { createProblems } from "./problems";
import { createSetlistSettings } from "./setlist-settings";
import { soon } from "./soon";
import { watchPage } from "./watch-page";

function findPlace() {
  const place = document.getElementById("app");
  if (!place) throw new Error("The page has no place for the game");
  return place;
}

let messages: readonly Message[] = [];
const draw = () => {
  const { state, actions, pictures, previews, music, checkSong } = library;
  const { changeView, changeChoice } = setlist;
  const problemList = { messages, onClose: problems.close, onReload: () => location.reload() };
  showPage(place, {
    ...problemList,
    log: logPanel,
    deletion,
    library: { state, actions },
    setlist: { ...setlist.state, changeView, changeChoice, pictures, previews, checkSong },
    music,
    addDropped: library.addDropped,
  });
};

function show() {
  try {
    draw();
  } catch {
    log.add("page", "unexpected-error"); // Only counted: another message would fail in the same way, without an end
  }
}

const showSoon = soon(show);

const place = findPlace();
const log = createLog({ now: () => performance.now(), build: __BUILD__, browser: navigator.userAgent });
const problems = createProblems(log, (now) => {
  messages = now;
  show();
});
const logPanel = { makeText: log.text, onCopyRefused: () => problems.report("log", "copy-refused") };
const saved = keepInBrowser({
  onProblem: (code, versions) => problems.report("storage", code, versions),
  onSolved: (code) => problems.solve("storage", code),
});
const settings = createKeptSettings(saved, () => problems.report("settings", "not-understood"));
const library = openGameLibrary({ saved, settings, log, problems, onChange: showSoon });
const setlist = createSetlistSettings(settings, showSoon);
const deletion = {
  async deleteEverything() {
    const isDeleted = await library.deleteEverything(settings.deleteEverything);
    if (isDeleted) {
      setlist.forget();
      library.pictures.forget();
      library.music.forget();
    }
    return isDeleted;
  },
};
watchPage(problems);
draw(); // If this fails, the game has not started, and the page goes on saying so
document.getElementById("not-started")?.remove();
const background = document.getElementById("background");
if (background instanceof HTMLCanvasElement) moveBackground(background);
void setlist.load();
void library.music.load();
void library.start();
