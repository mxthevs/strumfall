import "./no-direct-connections"; // First, so that nothing can keep the feature
import { createDecoderDelays } from "../audio/decoder-delays";
import { createSongSounds } from "../audio/song-sound";
import type { PictureCode } from "../rendering/picture-codes";
import { keepInBrowser } from "../storage/in-browser";
import type { NeedsKey } from "../ui/key-note";
import type { Message } from "../ui/messages";
import { actOnMenu, type PadMenuAction } from "../ui/pad-menu";
import { showPage } from "../ui/page";
import { createCalibrator } from "./calibrator";
import { createDevices } from "./devices";
import { openGameLibrary } from "./game-library";
import { createHighwayPicture } from "./highway-picture";
import { keepDisplayOn } from "./keep-display-on";
import { createKeptControls, createKeptPlaySettings } from "./kept-play-settings";
import { createKeptSettings } from "./kept-settings";
import { createLog } from "./log";
import { moveBackground } from "./move-background";
import { createPlaying } from "./playing";
import { createProblems } from "./problems";
import { createResolutionMemory } from "./resolution-memory";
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
  const { state: song, changeSettings } = playing;
  const controls = devices.view;
  const preparation = { checkSong, controls, settings: playSettings.state, changeSettings };
  const calibration = calibrator.state;
  background?.show(!song && !calibration?.canvas);
  const problemList = { messages, onClose: problems.close, onReload: () => location.reload() };
  showPage(place, {
    ...problemList,
    log: logPanel,
    deletion,
    library: { state, actions },
    setlist: { ...setlist.state, changeView, changeChoice, pictures, previews, preparation },
    music,
    song: { state: song, actions: playing.actions },
    controls: { view: controls, actions: devices.actions },
    calibration: { state: calibration, actions: calibrator.actions },
    usedDevice: devices.used,
    needsKey,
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
const isPlaying = () => playing.isPlaying || calibrator.isPlaying;
const showSong = () => {
  keepOn(isPlaying());
  showSoon();
};

let needsKey: NeedsKey = null;
function tellNeedsKey(next: NeedsKey) {
  if (needsKey === next) return;
  needsKey = next;
  showSoon();
}
/** A guitar or controller uses the menu. Browsers do not count that as the player's permission for sound (F-15). */
function onMenuAction(action: PadMenuAction) {
  const isDone = actOnMenu(action);
  const isSilent = navigator.userActivation?.hasBeenActive === false;
  tellNeedsKey(isDone ? (isSilent ? "sound" : null) : "this");
}

const place = findPlace();
const backgroundCanvas = document.getElementById("background");
const background = backgroundCanvas instanceof HTMLCanvasElement ? moveBackground(backgroundCanvas) : null;
const log = createLog({ now: () => performance.now(), build: __BUILD__, browser: navigator.userAgent });
const keepOn = keepDisplayOn(() => log.add("page", "display-may-turn-off"));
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
const playSettings = createKeptPlaySettings(settings, showSoon);
const keptControls = createKeptControls(settings, showSoon);
const devices = createDevices({
  controls: keptControls,
  isLefty: () => playSettings.state.isLefty,
  ...{ onMenuAction, onChange: showSoon },
  onAction(action, device) {
    playing.take(action, device);
    calibrator.take(action, device);
  },
  onGuitarGone() {
    log.add("input", "guitar-disconnected");
    playing.onGuitarGone();
    calibrator.pause("guitar-disconnected");
  },
  isPlaying,
});
const resolutionMemory = createResolutionMemory(settings);
const getDelays = createDecoderDelays();
const playing = createPlaying({
  ...{ log, problems, settings: playSettings, memory: resolutionMemory, onChange: showSong },
  held: () => devices.held,
  sounds: createSongSounds(getDelays),
});
const library = openGameLibrary({
  ...{ saved, settings, log, problems, getDelays, play: playing.play, onChange: showSoon },
});
const calibrator = createCalibrator({
  settings: () => playSettings.state,
  changeSettings: playing.changeSettings,
  openPicture(onLost) {
    const onProblem = (code: PictureCode) => {
      log.add("rendering", code);
      if (code === "picture-lost") onLost();
    };
    return createHighwayPicture({ memory: resolutionMemory, onProblem });
  },
  onChange: showSong,
});
const setlist = createSetlistSettings(settings, showSoon);
const deletion = {
  async deleteEverything() {
    const isDeleted = await library.deleteEverything(settings.deleteEverything);
    if (isDeleted) {
      setlist.forget();
      playSettings.forget();
      keptControls.forget();
      resolutionMemory.forget();
      library.pictures.forget();
      library.music.forget();
    }
    return isDeleted;
  },
};
watchPage(problems);
draw(); // If this fails, the game has not started, and the page goes on saying so
document.getElementById("not-started")?.remove();
for (const type of ["keydown", "pointerdown"]) {
  addEventListener(type, ({ isTrusted }) => isTrusted && tellNeedsKey(null), { capture: true });
}
devices.start();
void playSettings.load();
void keptControls.load();
void resolutionMemory.load();
void library.music.load();
// The library comes second, or the song that was chosen before a reload would look as if it were gone
void setlist.load().finally(library.start);
