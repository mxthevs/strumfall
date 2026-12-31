import type { createDecoderDelays } from "../audio/decoder-delays";
import { createMenuSound } from "../audio/menu-sound";
import { createLibrary, type LibraryState } from "../library/library";
import { openReader } from "../library/reader";
import { chosenByDrop, chosenInForm } from "../storage/chosen-files";
import { askForProtection } from "../storage/protection";
import type { SavedData } from "../storage/saved-data";
import { takeTurn } from "../storage/turns";
import type { LibraryActions } from "../ui/library-panel";
import { createSongCheck } from "./check-song";
import type { createKeptSettings } from "./kept-settings";
import type { Log } from "./log";
import { createMenuMusic } from "./menu-music";
import { MESSAGES } from "./messages";
import type { SongToPlay } from "./playing";
import type { Problems } from "./problems";
import { createSongPictures } from "./song-pictures";
import { createSongPreviews } from "./song-previews";
import { soon } from "./soon";

/** Chromium hides song.ini in remembered folders on Windows (RES-004). */
const HANDLES_SHOW_SETTINGS = !navigator.userAgent.includes("Windows");

type GameLibraryOptions = {
  saved: SavedData;
  settings: ReturnType<typeof createKeptSettings>;
  log: Log;
  problems: Problems;
  getDelays: ReturnType<typeof createDecoderDelays>;
  play: (song: SongToPlay) => void;
  onChange: () => void;
};

/** What is heard in the menus. Browsers start sound only in a click or key press, wherever it is. */
function openMenuSound(getDelays: GameLibraryOptions["getDelays"]) {
  const sound = createMenuSound(getDelays);
  // Capturing, because nothing on the page may keep a press from it
  for (const press of ["click", "keydown"]) addEventListener(press, sound.unlock, { capture: true });
  return sound;
}

/** Connects the library with the browser, the messages, the log, and the page. */
export function openGameLibrary(options: GameLibraryOptions) {
  const { saved, settings, log, problems, getDelays, play, onChange } = options;
  /** While songs are read, there are far more changes than pictures. */
  const changeSoon = soon(() => {
    music.look();
    onChange();
  });
  const library = createLibrary({
    saved,
    openReader,
    takeTurn,
    handlesShowSettings: HANDLES_SHOW_SETTINGS,
    newId: () => crypto.randomUUID(),
    onChange: changeSoon,
    report: (code) => problems.report("library", code),
    countProblem: ({ part, code }, songs) => log.add(part, code, { songs }),
    onFirstImport: askForProtection,
  });
  const sound = openMenuSound(getDelays);
  const music = createMenuMusic({ library, sound, settings, onChange });
  const actions: LibraryActions = {
    addFiles: (files) => void library.add(chosenInForm(files)),
    openRemembered: () => void library.openRemembered(),
    rescan: (folderId) => void library.scan(folderId),
    readCompletely: (folderId) => void library.scan(folderId, true),
    stop: library.stop,
    removeFolder: (folderId) => void library.removeFolder(folderId),
    removeSong: (songId) => void library.removeSong(songId),
    restoreSong: (songId) => void library.restoreSong(songId),
    prefer: (songId) => void library.prefer(songId),
    explain: (problem) => {
      return problem.part === "formats" ? MESSAGES.formats[problem.code] : MESSAGES.library[problem.code];
    },
  };
  return {
    actions,
    checkSong: createSongCheck(library, actions.explain, play),
    addDropped: (data: DataTransfer) => void library.add(chosenByDrop(data)),
    pictures: createSongPictures(library.openPicture),
    previews: createSongPreviews(library, sound),
    music,
    get state(): LibraryState {
      return library.state;
    },
    start: library.start,
    deleteEverything: library.deleteEverything,
  };
}
