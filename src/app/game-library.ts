import { createLibrary, type LibraryState } from "../library/library";
import { openReader } from "../library/reader";
import { chosenByDrop, chosenInForm } from "../storage/chosen-files";
import { askForProtection } from "../storage/protection";
import type { SavedData } from "../storage/saved-data";
import { takeTurn } from "../storage/turns";
import type { LibraryActions } from "../ui/library-panel";
import { createSongCheck } from "./check-song";
import type { Log } from "./log";
import { MESSAGES } from "./messages";
import type { Problems } from "./problems";
import { createSongPictures } from "./song-pictures";
import { createSongPreviews } from "./song-previews";

/** Chromium hides song.ini in remembered folders on Windows (RES-004). */
const HANDLES_SHOW_SETTINGS = !navigator.userAgent.includes("Windows");

/** Connects the library with the browser, the messages, the log, and the page. */
export function openGameLibrary(saved: SavedData, log: Log, problems: Problems, onChange: () => void) {
  let isWaiting = false;
  /** While songs are read, there are far more changes than pictures. */
  const changeSoon = () => {
    if (isWaiting) return;
    isWaiting = true;
    queueMicrotask(() => {
      isWaiting = false;
      onChange();
    });
  };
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
    checkSong: createSongCheck(library, actions.explain),
    addDropped: (data: DataTransfer) => void library.add(chosenByDrop(data)),
    pictures: createSongPictures(library.openPicture),
    previews: createSongPreviews(library),
    get state(): LibraryState {
      return library.state;
    },
    start: library.start,
    deleteEverything: library.deleteEverything,
  };
}
