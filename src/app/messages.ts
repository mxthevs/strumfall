import type { MessageText } from "../ui/messages";
import type { Code, Part } from "./log";

const UNTIL_CLOSED = "The game works. Changes to your settings last until you close this page.";

/** What the player reads about each problem (SPEC-002, F-7). A code without a message is a type error. */
export const MESSAGES: { readonly [P in Part]: Readonly<Record<Code<P>, MessageText>> } = {
  page: {
    "unexpected-error": {
      what: "Something in the game went wrong.",
      works: "Your songs and files are safe. The rest of the game may still work.",
      action: "If something no longer works, reload the page. If it happens again, open the log and pass it on.",
      offersReload: true,
    },
    "forgotten-failure": {
      what: "Something that the game was doing did not finish.",
      works: "Your songs and files are safe. The rest of the game may still work.",
      action: "Try it again, or reload the page. If it happens again, open the log and pass it on.",
      offersReload: true,
    },
    "blocked-by-policy": {
      what: "The browser stopped something that this page is not allowed to do.",
      works: "Nothing left your computer that way, and the game goes on.",
      action: "A browser extension can cause this. If you use none, open the log and pass it on.",
    },
  },
  log: {
    "copy-refused": {
      what: "The browser did not allow copying the log.",
      works: "The log is still there, and nothing in it was lost.",
      action: "Select its text and copy it yourself, or save it to a file.",
    },
  },
  storage: {
    "could-not-open": {
      what: "The browser does not let the game save anything.",
      works: UNTIL_CLOSED,
      action: "A private window can cause this. Open the game in a normal window, and allow it to save data.",
    },
    "could-not-read": {
      what: "A saved setting could not be read.",
      works: "The game works, and uses the default for that setting.",
      action: "Reload the page. If it happens again, choose the setting once more.",
      offersReload: true,
    },
    "could-not-save": {
      what: "A change could not be saved.",
      works: "The game uses it until you close this page.",
      action: "Make room on your disk, or allow the browser to save data. Then change the setting again.",
    },
    "could-not-delete": {
      what: "The game could not delete its data, so some of it may still be there.",
      works: "The game works as before.",
      action: 'Try "Delete everything" again, or delete the data of this page in the settings of your browser.',
    },
    "could-not-convert": {
      what: "Your saved data could not be brought to this version of the game.",
      works: `The old data is unchanged. ${UNTIL_CLOSED}`,
      action: "Reload the page to try again. If that does not help, open the log and pass it on.",
      offersReload: true,
    },
    "newer-data": {
      what: "Your saved data belongs to a newer version of the game.",
      works: `It is unchanged. ${UNTIL_CLOSED}`,
      action:
        "Reload the page to get the newer version. If this message comes back, the newer version is not available here " +
        'right now: try again later, or choose "Delete everything" to begin again with this one.',
      offersReload: true,
    },
    "busy-in-another-page": {
      what: "Another page of the game holds your saved data.",
      works: "The game works. It goes on with your saved data as soon as it can.",
      action: "Close the other pages and windows of the game. You do not have to reload this one.",
    },
    "newer-game-in-another-page": {
      what: "A newer version of the game was opened in another page.",
      works: UNTIL_CLOSED,
      action: "Reload this page to use the newer version here too.",
      offersReload: true,
    },
    "deleted-in-another-page": {
      what: "The saved data was deleted in another page of the game.",
      works: UNTIL_CLOSED,
      action: "Reload this page to begin with the defaults.",
      offersReload: true,
    },
  },
  settings: {
    "not-understood": {
      what: "A saved setting could not be understood.",
      works: "The game works, and uses the default for that setting. What was saved is unchanged.",
      action: "Choose the setting once more to replace it.",
    },
  },
};
