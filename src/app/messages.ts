import type { MessageText } from "../ui/messages";
import type { Code, Part } from "./log";

const UNTIL_CLOSED = "The game works. What you change lasts until you close this page.";

const OTHER_SONGS = "The other songs can still be played.";

/** What the player reads about each problem (SPEC-002, F-7). A code without a message is a type error. */
export const MESSAGES: { readonly [P in Part]: Readonly<Record<Code<P>, MessageText>> } = {
  page: {
    "unexpected-error": {
      what: "Something in the game went wrong.",
      works: "Your songs and files are safe. The rest of the game may still work.",
      action:
        "If something no longer works, reload the page. If it happens again, open the log under About and pass it on.",
      offersReload: true,
    },
    "forgotten-failure": {
      what: "Something that the game was doing did not finish.",
      works: "Your songs and files are safe. The rest of the game may still work.",
      action: "Try it again, or reload the page. If it happens again, open the log under About and pass it on.",
      offersReload: true,
    },
    "blocked-by-policy": {
      what: "The browser stopped something that this page is not allowed to do.",
      works: "Nothing left your computer that way, and the game goes on.",
      action: "A browser extension can cause this. If you use none, open the log under About and pass it on.",
    },
    "display-may-turn-off": {
      what: "The browser does not keep the display on.",
      works: "The song plays as usual.",
      action: "Charge the battery, or let your computer wait longer before it turns the display off.",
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
      what: "Something that the game had saved could not be read.",
      works: "The game works without it. Your own files are safe.",
      action: "Reload the page. If it happens again, choose the setting or add your songs once more.",
      offersReload: true,
    },
    "could-not-save": {
      what: "A change could not be saved.",
      works: "The game uses it until you close this page.",
      action: "Make room on your disk, or allow the browser to save data. Then change it again.",
    },
    "could-not-delete": {
      what: "The game could not delete its data, so some of it may still be there.",
      works: "The game works as before.",
      action:
        'Try "Delete everything" under About again, or delete the data of this page in the settings of your browser.',
    },
    "could-not-convert": {
      what: "Your saved data could not be brought to this version of the game.",
      works: `The old data is unchanged. ${UNTIL_CLOSED}`,
      action: "Reload the page to try again. If that does not help, open the log under About and pass it on.",
      offersReload: true,
    },
    "newer-data": {
      what: "Your saved data belongs to a newer version of the game.",
      works: `It is unchanged. ${UNTIL_CLOSED}`,
      action:
        "Reload the page to get the newer version. If this message comes back, the newer version is not available here " +
        'right now: try again later, or choose "Delete everything" under About to begin again with this one.',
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
  audio: {
    "output-did-not-start": {
      what: "The browser did not start the sound.",
      works: "Your song is still chosen.",
      action: "Check that speakers or headphones are connected, and try again.",
    },
    "could-not-measure-decoders": {
      what: "The game could not measure how this browser decodes sound, so the notes would not fit the music.",
      works: "Your song is still chosen.",
      action: "Try again. If that does not help, reload the page.",
      offersReload: true,
    },
    "could-not-load-player": {
      what: "The game could not load the part that plays the sound.",
      works: "Your songs and files are safe.",
      action: "Reload the page.",
      offersReload: true,
    },
    "file-gone": {
      what: "An audio file of this song can no longer be read.",
      works: OTHER_SONGS,
      action: "Choose the folder again. The file may have been moved, changed, or deleted.",
    },
    "file-silent": {
      what: "An audio file of this song cannot be played, so it is silent.",
      works: "The rest of the song plays.",
      action: "Play on, or replace the file. It may be damaged.",
    },
    "no-file-playable": {
      what: "None of the audio files of this song can be played.",
      works: OTHER_SONGS,
      action: "Choose another song, or replace the files. They may be damaged.",
    },
    "sound-had-gaps": {
      what: "The sound of the last song had gaps, because the computer was too busy.",
      works: "The notes stayed in time with the music.",
      action: "Close other programs and pages before the next song.",
    },
    "clock-jumped": {
      what: "The sound was interrupted, so the song is paused.",
      works: "The song goes on from the same place.",
      action: "Check your headphones or speakers, and go on.",
    },
    "output-stopped": {
      what: "The browser stopped the sound, so the song is paused.",
      works: "The song goes on from the same place.",
      action: "Check your headphones or speakers, and go on.",
    },
    "devices-changed": {
      what: "A sound device was connected or removed, so the song is paused.",
      works: "The song goes on from the same place.",
      action: "Check your headphones or speakers, and go on.",
    },
  },
  rendering: {
    "could-not-draw": {
      what: "The browser cannot draw the notes, because it offers no WebGL 2.",
      works: "Your songs and files are safe.",
      action:
        "Try again. If that does not help, close the whole browser and open it again. Otherwise, turn on graphics " +
        "acceleration in its settings, update it, or use another browser.",
    },
    "picture-lost": {
      what: "The browser stopped drawing, so the song is paused.",
      works: "The song goes on from the same place, with a new picture.",
      action: "Go on. If it happens again, close other programs, or update the driver of your graphics chip.",
    },
    "resolution-lowered": {
      what: "The picture is less sharp now, because the computer could not keep up in the last song.",
      works: "The notes stay smooth and in time with the music.",
      action: "Close other programs and pages. The next time you open the game, it chooses the sharpness again.",
    },
    "too-slow": {
      what: "The computer cannot draw the notes smoothly, even with the least sharp picture.",
      works: "The notes stayed in time with the music.",
      action: "Check that graphics acceleration is turned on in your browser, and close other programs.",
    },
  },
  formats: {
    "not-a-chart-file": {
      what: "The chart of this song is not a .chart file, whatever its name says.",
      works: OTHER_SONGS,
      action: "Copy or download the song again. If that does not help, look for another version of it.",
    },
    "not-a-midi-file": {
      what: "The chart of this song is not a MIDI file, whatever its name says.",
      works: OTHER_SONGS,
      action: "Copy or download the song again. If that does not help, look for another version of it.",
    },
    "not-an-sng-file": {
      what: "This file is not an .sng song, whatever its name says.",
      works: OTHER_SONGS,
      action: "Copy or download the song again. If that does not help, look for another version of it.",
    },
    "unknown-sng-version": {
      what: "This .sng song has a version that the game does not know.",
      works: OTHER_SONGS,
      action: "Look for a newer version of the game, or for the same song as a folder.",
    },
    "cut-off": {
      what: "A file of this song is cut off, so a part of the song is missing.",
      works: OTHER_SONGS,
      action: "The download may have stopped too early. Copy or download the song again.",
    },
    damaged: {
      what: "A file of this song is damaged.",
      works: OTHER_SONGS,
      action: "Copy or download the song again. If that does not help, look for another version of it.",
    },
    "no-usable-resolution": {
      what: "The chart does not say in a usable way how long a beat is.",
      works: OTHER_SONGS,
      action: "Look for another version of this song, or correct its Resolution in a chart editor.",
    },
    "counts-video-frames": {
      what: "The chart counts time in video frames instead of beats, which the game cannot play.",
      works: OTHER_SONGS,
      action: "Look for another version of this song, or save its MIDI file with ticks per beat.",
    },
    "independent-patterns": {
      what: "The MIDI file holds separate patterns instead of one song, which the game cannot play.",
      works: OTHER_SONGS,
      action: "Look for another version of this song, or save its MIDI file as format 1.",
    },
    "no-guitar-or-bass": {
      what: "This chart has no guitar or bass notes that the game can play.",
      works: OTHER_SONGS,
      action: "Choose another song. The game does not play drums, keys, or vocals yet.",
    },
  },
  library: {
    "no-chart": {
      what: "There is no chart, so the game does not know which notes to show.",
      works: OTHER_SONGS,
      action: "Look for the missing file, which is called notes.chart or notes.mid. Then add the folder again.",
    },
    "no-audio": {
      what: "There is no audio that the game can use.",
      works: OTHER_SONGS,
      action: "Put the audio into the folder of the song, as song.ogg for example. Then add the folder again.",
    },
    "chart-without-audio-chosen": {
      what: "The chart was added without its audio.",
      works: OTHER_SONGS,
      action: "Choose the chart and its audio files at the same time, or add the whole folder.",
    },
    "settings-hidden": {
      what: "This browser hides the settings of the song (song.ini) from the game.",
      works: OTHER_SONGS,
      action: "Add its folder again. The game can read the settings then, and keeps them.",
    },
    "file-not-opened": {
      what: "A file of the song could not be opened.",
      works: OTHER_SONGS,
      action: "Check that the drive is connected and that no other program holds the file. Then add the folder again.",
    },
    "song-missing": {
      what: "The files of this song are not where they were.",
      works: OTHER_SONGS,
      action: "If you moved them, add the folder where they are now.",
    },
    "song-changed": {
      what: "The files of this song have changed since the game read them.",
      works: OTHER_SONGS,
      action: "Add its folder again.",
    },
    "folder-not-open": {
      what: "The browser has not opened the folder of this song yet.",
      works: "Your list of songs is complete.",
      action: "Add the folder again, or give your permission if the page asks for it.",
    },
    "song-failed": {
      what: "The game failed to read this song.",
      works: OTHER_SONGS,
      action: "This is a mistake in the game. Open the log under About and pass it on.",
    },
    "folder-moved": {
      what: "A folder with songs is not where it was.",
      works: "Its songs stay in the list, and the songs of other folders can be used.",
      action:
        "If you moved or renamed it, add it again. If it is on another drive, connect the drive and reload the page.",
      offersReload: true,
    },
    "folder-not-read": {
      what: "The browser could not open what you added.",
      works: "Your library is as before.",
      action: "Check that the drive is connected and that you may open the folder. Then add it again.",
    },
    "folder-part-not-read": {
      what: "Some files or folders inside of what you added could not be opened.",
      works: "The game uses the songs that it could read.",
      action: "If songs are missing in the list, check that you may open their folders. Then add the folder again.",
    },
    "import-failed": {
      what: "The game could not finish what it was doing with your songs.",
      works: "Your library and your files are as before.",
      action: "Try it again, or reload the page. If it happens again, open the log under About and pass it on.",
      offersReload: true,
    },
  },
  input: {
    "guitar-disconnected": {
      what: "The guitar was disconnected, so the song is paused.",
      works: "The song goes on from the same place.",
      action: "Connect it again, or go on with the keyboard.",
    },
  },
};
