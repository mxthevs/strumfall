import type { SavedData, SavedRecord } from "../storage/saved-data";
import type { Stored } from "./scan-folder";
import type { Folder, Song } from "./song";

const NOTHING: Stored = { songs: [], folders: [] };

/** The records that differ from the saved ones. An unchanged song is still the same object. */
function changesOf<T extends SavedRecord>(before: readonly T[], after: readonly T[]) {
  const known = new Set(before);
  const left = new Set(after.map(({ id }) => id));
  return {
    put: after.filter((record) => !known.has(record)),
    remove: before.filter(({ id }) => !left.has(id)).map(({ id }) => id),
  };
}

/** The songs and folders in use, and their saved copies. */
export function createLibraryStore(saved: Pick<SavedData, "readRecords" | "changeRecords">) {
  let current = NOTHING;
  /** What the browser has saved, as far as this page knows. */
  let inBrowser = NOTHING;
  let isAllSaved = true;
  return {
    get current() {
      return current;
    },
    /** Another page may have changed the library since. What this page could not save counts more than that. */
    async load() {
      if (!isAllSaved) return;
      const [songs, folders] = await Promise.all([saved.readRecords("songs"), saved.readRecords("folders")]);
      if (!songs || !folders) return; // What this page has shown so far is better than nothing
      current = { songs: songs as Song[], folders: folders as Folder[] };
      inBrowser = current;
    },
    /** Resolves to false if it was stopped, and then nothing has changed. */
    async save(after: Stored, signal?: AbortSignal): Promise<boolean> {
      const songs = changesOf(inBrowser.songs, after.songs);
      const isSaved = await saved.changeRecords(
        { songs, folders: changesOf(inBrowser.folders, after.folders) },
        signal,
      );
      if (!isSaved && signal?.aborted) return false;
      // The game works on with what could not be saved, and tries again with the next change
      isAllSaved = isSaved;
      if (isSaved) inBrowser = after;
      current = after;
      return true;
    },
    /** Everything was deleted. */
    forget() {
      current = NOTHING;
      inBrowser = NOTHING;
      isAllSaved = true;
    },
  };
}
