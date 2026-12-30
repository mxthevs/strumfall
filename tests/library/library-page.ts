// The library as one page of the game has it, without a worker and without a browser.
import { createLibrary, type LibraryState } from "../../src/library/library";
import type { Reader } from "../../src/library/reader";
import { createSongReader } from "../../src/library/song-reader";
import type { Chosen } from "../../src/storage/chosen-files";
import type { FolderContents } from "../../src/storage/folder-files";
import { type Handles, listFiles } from "../../src/storage/remembered-folder";
import type { RecordChanges, SavedRecord } from "../../src/storage/saved-data";
import type { Files } from "../formats/build-files";
import { folderOf } from "./files";

/** Keeps the records as they are, because the folders of these tests cannot be copied like real ones. */
export function fakeBrowser() {
  const records = { songs: new Map<string, SavedRecord>(), folders: new Map<string, SavedRecord>() };
  let turn: Promise<void> = Promise.resolve();
  return {
    records,
    refusesToSave: false,
    /** As after a newer game was opened in another page. */
    isCutOff: false,
    async readRecords(collection: keyof typeof records) {
      return this.isCutOff ? null : [...records[collection].values()];
    },
    async changeRecords(changes: RecordChanges, signal?: AbortSignal) {
      await null;
      if (signal?.aborted || this.refusesToSave || this.isCutOff) return false;
      for (const collection of ["songs", "folders"] as const) {
        for (const record of changes[collection]?.put ?? []) records[collection].set(record.id, record);
        for (const id of changes[collection]?.remove ?? []) records[collection].delete(id);
      }
      return true;
    },
    takeTurn(_: AbortSignal, work: () => Promise<void>) {
      const done = turn.then(work);
      turn = done.catch(() => {});
      return done;
    },
  };
}
export type FakeBrowser = ReturnType<typeof fakeBrowser>;

export function readerHere(): Reader {
  const reader = createSongReader();
  const isRemembered = (folder: FolderContents | Handles): folder is Handles => Array.isArray(folder);
  return {
    list: async (folder) => reader.list(isRemembered(folder) ? await listFiles(folder) : folder),
    read: reader.read,
    close: () => {},
  };
}

type PageOptions = { handlesShowSettings?: boolean; openReader?: () => Reader };
export function openPage(
  browser: FakeBrowser,
  { handlesShowSettings = true, openReader = readerHere }: PageOptions = {},
) {
  const reports: string[] = [];
  const problems: string[] = [];
  const states: LibraryState[] = [];
  let firstImports = 0;
  const library = createLibrary({
    saved: browser,
    openReader,
    takeTurn: browser.takeTurn,
    handlesShowSettings,
    newId: () => crypto.randomUUID(),
    onChange: (state) => states.push(state),
    report: (code) => reports.push(code),
    countProblem: ({ code }, songs) => problems.push(`${code} ${songs}`),
    onFirstImport: () => {
      firstImports += 1;
    },
  });
  /** What the player sees of it. */
  const show = () => {
    const { listing, folders, outcome } = library.state;
    return {
      songs: listing.listed.map(({ title, isMissing, problem }) => {
        return `${title}${isMissing ? " missing" : ""}${problem ? ` ${problem.code}` : ""}`;
      }),
      folders: folders.map(({ folder, songs, access }) => `${folder.name} ${songs} ${access}`),
      outcome,
    };
  };
  const idOf = (title: string) => {
    const song = [...library.state.listing.listed, ...library.state.listing.removed].find(
      (each) => each.title === title,
    );
    if (!song) throw new Error(`There is no ${title}`);
    return song.id;
  };
  return { library, reports, problems, states, show, idOf, firstImports: () => firstImports };
}

/** A dropped or chosen folder. Its handles arrive only where a browser can remember it. */
export const chosenFolder = (name: string, files: Files, handles: Promise<Handles> = Promise.resolve([])): Chosen => {
  return { folders: [{ name, list: async () => ({ files: folderOf(files), hasUnread: false }), handles }], files: [] };
};
export const chosenFiles = (files: Files): Chosen => {
  const single = folderOf(files).map(({ path, file }) => {
    return { name: path, open: async () => file, handles: Promise.resolve([]) };
  });
  return { folders: [], files: single };
};
