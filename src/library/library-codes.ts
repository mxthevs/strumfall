/** Everything of the library itself that can go wrong. What is wrong with a chart has its own codes, in `formats`. */
export const LIBRARY_CODES = [
  // Of one song
  "no-chart",
  "no-audio",
  "chart-without-audio-chosen",
  "settings-hidden",
  "file-not-opened",
  "song-missing",
  "song-changed",
  "folder-not-open",
  "song-failed",
  // Of a folder, or of an import
  "folder-moved",
  "folder-not-read",
  "folder-part-not-read",
  "import-failed",
] as const;
export type LibraryCode = (typeof LIBRARY_CODES)[number];
