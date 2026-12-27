import "./no-direct-connections"; // First, so that nothing can keep the feature
import "./style.css";
import { createLibrary } from "../library/library";
import type { Choice } from "../ui/songs-panel";
import { type StartView, showStart } from "../ui/start";
import { createControls } from "./controls";
import { measureEnvironment } from "./environment";
import { createPlayer } from "./player";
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
const place = root;
const environment = await measureEnvironment();
const library = createLibrary((state) => {
  if (state.import === "failed") report.problem("import", "could not read the folder");
  show({ library: state });
});
const controls = createControls(
  () => report.problem("input", "could not open the guitar"),
  (state) => show({ controls: state }),
  ({ kind }) => {
    if (kind === "pause") player.pause();
  },
);
const player = createPlayer(
  (state) => show({ play: state }),
  () => report.problem("audio", "could not measure the decoders"),
);
const props = {
  report: {
    makeReport: () => {
      return report.text(environment(), { ...player.lines(), Input: controls.lines(), Import: library.lines() });
    },
    onCopyFailed: () => report.problem("report", "could not copy"),
  },
  actions: {
    songs: {
      add: library.add,
      select: (choice: Choice | null) => {
        void player.choose(choice && { title: choice.title, files: library.audioOf(choice.song) });
      },
    },
    play: { begin: player.begin, pause: player.pause, end: player.end },
    controls: { choose: controls.choose, check: controls.check },
  },
};
let view: StartView = { library: library.state, controls: controls.view, play: player.view };
function show(next: Partial<StartView>) {
  view = { ...view, ...next };
  showStart(place, { ...props, view });
}
controls.start();
