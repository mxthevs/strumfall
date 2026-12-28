import "./no-direct-connections"; // First, so that nothing can keep the feature
import "./style.css";
import type { PauseCause } from "../audio/playback";
import { createLibrary } from "../library/library";
import type { Preferences } from "../settings/preferences";
import { openSettings } from "../storage/settings-store";
import type { Choice } from "../ui/songs-panel";
import { type StartView, showStart } from "../ui/start";
import { createCalibrator } from "./calibrator";
import { createControls } from "./controls";
import { measureEnvironment } from "./environment";
import { createPlayer } from "./player";
import { createPreferences } from "./preferences";
import { createReport } from "./report";
import { createResolutionMemory } from "./resolution-memory";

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
  (action, isKeyboard) => {
    if (action.kind === "pause") {
      pauseAll("the player");
      return;
    }
    player.press(action, isKeyboard);
    if (action.kind === "strum") calibrator.strum(action.time);
  },
  () => pauseAll("the guitar was disconnected"),
);
const store = openSettings();
const onStoreFailed = () => report.problem("storage", "could not keep the settings");
const preferences = createPreferences({
  store,
  onChange(state) {
    player.changeVolume();
    show({ preferences: state });
  },
  onStoreFailed,
});
const memory = createResolutionMemory(store, onStoreFailed);
const player = createPlayer({
  onView: (state) => show({ play: state }),
  onProblem: () => report.problem("audio", "could not measure the decoders"),
  corrections: () => calibrator.view.values,
  held: () => controls.held,
  preferences: () => preferences.values,
  memory,
  refreshHz: () => environment().refreshHz,
});
const pauseAll = (cause: PauseCause) => {
  player.pause(cause);
  calibrator.pause(cause);
};
const calibrator = createCalibrator({
  store,
  onView: (state) => show({ calibration: state }),
  onStoreFailed,
  onStart: () => player.pause("the player"),
  songRate: () => player.rate,
});
const props = {
  report: {
    makeReport: () => {
      const now = environment();
      return report.text(now, {
        ...player.lines(now.refreshHz),
        Input: controls.lines(),
        Preferences: preferences.lines(),
        Calibration: calibrator.lines(),
        Import: library.lines(),
      });
    },
    onCopyFailed: () => report.problem("report", "could not copy"),
  },
  actions: {
    songs: {
      add: library.add,
      select: (choice: Choice | null) => {
        void player.choose(
          choice && {
            title: choice.title,
            files: library.audioOf(choice.song),
            notes: library.notesOf(choice.song, choice.part),
          },
        );
      },
    },
    play: {
      begin() {
        calibrator.cancel();
        player.begin();
      },
      pause: () => player.pause("the player"),
      end: player.end,
      canvas: player.canvas,
    },
    calibration: calibrator,
    preferences: {
      set(values: Partial<Preferences>) {
        if (values.resolution === "automatic") memory.forget(); // Chosen again, so it measures again
        preferences.set(values);
      },
      save: () => void preferences.save(),
    },
    controls: { choose: controls.choose, check: controls.check },
  },
};
let view: StartView = {
  library: library.state,
  controls: controls.view,
  play: player.view,
  calibration: calibrator.view,
  preferences: preferences.values,
};
function show(next: Partial<StartView>) {
  view = { ...view, ...next };
  showStart(place, { ...props, view });
}
controls.start();
void calibrator.load(); // Nothing waits for these (F-29)
void preferences.load();
void memory.load();
