// The library of the player: every change of it goes through here, one after the other (SPEC-007).
import type { Chosen } from "../storage/chosen-files";
import type { FolderContents } from "../storage/folder-files";
import { areThere, askToOpen, canOpen, type Handles } from "../storage/remembered-folder";
import type { SavedData } from "../storage/saved-data";
import { chooseMusic } from "./audio-files";
import { type Listing, linkCopies, listSongs, markRemoved, preferSong } from "./copies";
import { compareAudio, type FileOpener, openerOfFiles, openerOfHandles } from "./folder-access";
import type { LibraryCode } from "./library-codes";
import { createLibraryStore } from "./library-store";
import { openNamedFiles } from "./named-files";
import { openPicture } from "./open-picture";
import { openPreview, type Preview } from "./open-preview";
import { type OpenedSong, openSong } from "./open-song";
import type { Reader } from "./reader";
import { type FolderToScan, type ScanResult, type ScanStep, type Stored, scanFolder } from "./scan-folder";
import type { Folder, Song, SongProblem } from "./song";
import { type Source, sourcesOf } from "./sources";
import { createWorkQueue, untilStopped } from "./work-queue";

export type FolderState = {
  folder: Folder;
  songs: number;
  /** "asks" needs a click of the player, and "closed" the folder itself. */
  access: "open" | "asks" | "closed" | "missing";
  /** Of its last scan in this session. */
  result: ScanResult | null;
};
export type LibraryState = {
  /** False until the saved library was read. An empty list means nothing before that. */
  isLoaded: boolean;
  listing: Listing;
  folders: readonly FolderState[];
  /** What is going on, or null. "waiting" is for another page of the game, or for an earlier folder. */
  step: ScanStep | { stage: "waiting" } | null;
  /** How the last import ended. */
  outcome: ScanResult | "nothing" | "stopped" | null;
};

export type LibraryOptions = {
  saved: Pick<SavedData, "readRecords" | "changeRecords">;
  openReader: () => Reader;
  /** Waits until no other page changes the library. */
  takeTurn: (signal: AbortSignal, work: () => Promise<void>) => Promise<void>;
  /** Whether a remembered folder shows song.ini. Chromium hides it on Windows (RES-004). */
  handlesShowSettings: boolean;
  newId: () => string;
  onChange: (state: LibraryState) => void;
  report: (code: LibraryCode) => void;
  /** How many songs of a scanned folder have this problem. */
  countProblem: (problem: SongProblem, songs: number) => void;
  onFirstImport: () => void;
};

const { compare: compareTitles } = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const byTitle = (a: Song, b: Song) => compareTitles(a.title, b.title) || compareTitles(a.artist, b.artist);

export function createLibrary(options: LibraryOptions) {
  const { saved, openReader, takeTurn, handlesShowSettings, newId, onChange, report } = options;
  const store = createLibraryStore(saved);
  /** Of the last scan of each folder in this session. */
  const results = new Map<string, ScanResult>();
  const access = new Map<string, FileOpener>();
  /** What the player chose in this session, for folders that the browser cannot open by itself. */
  const chosenContents = new Map<string, FolderContents>();
  const waitingForClick = new Set<string>();
  let state: LibraryState = {
    isLoaded: false,
    listing: { listed: [], questions: [], removed: [] },
    folders: [],
    step: null,
    outcome: null,
  };

  function change(next: Partial<LibraryState>) {
    state = { ...state, ...next };
    onChange(state);
  }

  const accessOf = ({ id, isMissing }: Folder): FolderState["access"] => {
    if (waitingForClick.has(id)) return "asks"; // Also if it was missing, because nobody can know before
    if (isMissing) return "missing";
    return access.has(id) ? "open" : "closed";
  };

  /** Shows what is stored now. */
  function show(next: Partial<LibraryState> = {}) {
    const listing = listSongs(store.current.songs, ({ folderId }) => access.has(folderId));
    for (const songs of [listing.listed, listing.removed]) songs.sort(byTitle);
    const counts = Map.groupBy(store.current.songs, ({ folderId }) => folderId);
    const folders = store.current.folders.map((folder) => {
      return {
        folder,
        songs: counts.get(folder.id)?.length ?? 0,
        access: accessOf(folder),
        result: results.get(folder.id) ?? null,
      };
    });
    change({ listing, folders, ...next });
  }

  const queue = createWorkQueue({
    around: (signal, work) => {
      return takeTurn(signal, async () => {
        await store.load();
        await work();
      });
    },
    onStopped: () => show({ outcome: "stopped" }),
    onFailed: () => report("import-failed"),
    onEnd: () => {
      if (state.step) change({ step: null });
    },
  });

  async function importFolder(folder: FolderToScan, signal: AbortSignal): Promise<string | null> {
    const reader = openReader();
    try {
      const isFirst = !store.current.songs.length;
      const onStep = (step: ScanStep) => {
        if (!signal.aborted) change({ step });
      };
      const scanned = await untilStopped(signal, scanFolder(folder, store.current, { reader, access, newId, onStep }));
      if (!scanned) {
        change({ outcome: "nothing" });
        return null;
      }
      change({ step: { stage: "saving" } });
      if (!(await store.save(scanned.stored, signal))) signal.throwIfAborted();
      access.set(scanned.folderId, folder.opener);
      waitingForClick.delete(scanned.folderId);
      results.set(scanned.folderId, scanned.result);
      show({ outcome: scanned.result });
      countProblems(scanned.folderId);
      if (scanned.result.hasUnread) report("folder-part-not-read");
      if (isFirst) options.onFirstImport();
      return scanned.folderId;
    } finally {
      reader.close();
    }
  }

  function countProblems(folderId: string) {
    const counts = new Map<string, { problem: SongProblem; songs: number }>();
    for (const { problem, folderId: folder, isMissing } of store.current.songs) {
      if (!problem || folder !== folderId || isMissing) continue;
      const known = counts.get(problem.code) ?? { problem, songs: 0 };
      counts.set(problem.code, { problem, songs: known.songs + 1 });
    }
    for (const { problem, songs } of counts.values()) options.countProblem(problem, songs);
  }

  function forgetAccess(folderId: string) {
    access.delete(folderId);
    chosenContents.delete(folderId);
    waitingForClick.delete(folderId);
  }

  /** The browser can open the folder again in a later session. */
  const remember = (folderId: string, handles: Handles) => {
    return queue.add(
      async () => {
        const folders = store.current.folders.map((folder) => {
          return folder.id === folderId ? { ...folder, handles } : folder;
        });
        await store.save({ ...store.current, folders });
        show();
      },
      { canStop: false },
    );
  };

  async function addSource(source: Source, signal: AbortSignal) {
    change({ step: { stage: "searching" } });
    let handles: Handles = [];
    // Never waited for: in some folders, the browser does not answer (SPK-024)
    void source.handles.then((arrived) => {
      handles = arrived;
    });
    const contents = await untilStopped(signal, source.list()).catch(() => null);
    if (!contents) {
      signal.throwIfAborted();
      report("folder-not-read");
      return;
    }
    const { name, isLoose } = source;
    const opener = openerOfFiles(contents.files);
    const known = { known: null, seesSettings: true, isComplete: false };
    const usedHandles = handles;
    const folderId = await importFolder({ name, isLoose, handles, contents, opener, ...known }, signal);
    if (folderId === null) return;
    chosenContents.set(folderId, contents);
    if (usedHandles.length) return;
    void source.handles.then((arrived) => (arrived.length ? remember(folderId, arrived) : undefined));
  }

  /** A folder that is gone keeps its songs, and says that it was moved. */
  async function markMissing(folderId: string) {
    const isKnown = store.current.folders.some(({ id, isMissing }) => id === folderId && isMissing);
    const songs = store.current.songs.map((song) => (song.folderId === folderId ? { ...song, isMissing: true } : song));
    const folders = store.current.folders.map((folder) => {
      return folder.id === folderId ? { ...folder, isMissing: true } : folder;
    });
    forgetAccess(folderId);
    await store.save({ songs, folders });
    show();
    if (!isKnown) report("folder-moved");
  }

  async function scanRemembered(known: Folder, isComplete: boolean, signal: AbortSignal) {
    const { id, name, isLoose, handles } = known;
    if (!(await canOpen(handles))) {
      waitingForClick.add(id);
      show();
      return;
    }
    if (!(await areThere(handles))) {
      await markMissing(id);
      return;
    }
    const how = { known, isComplete, seesSettings: handlesShowSettings };
    await importFolder({ name, isLoose, handles, contents: handles, opener: openerOfHandles(handles), ...how }, signal);
  }

  const scan = (folderId: string, isComplete = false) => {
    return queue.add(async (signal) => {
      const known = store.current.folders.find(({ id }) => id === folderId);
      if (!known) return; // Removed in the meantime
      const contents = chosenContents.get(folderId);
      if (known.handles.length) await scanRemembered(known, isComplete, signal);
      else if (contents) {
        const { name, isLoose, handles } = known;
        const how = { known, isComplete, seesSettings: true, opener: openerOfFiles(contents.files) };
        await importFolder({ name, isLoose, handles, contents, ...how }, signal);
      }
    });
  };

  /** Changes what the library knows. Copies are looked at again, because their first song may be gone. */
  const edit = (work: (before: Stored) => Stored) => {
    return queue.add(
      async () => {
        const { songs, folders } = work(store.current);
        await store.save({ songs: await linkCopies(songs, (a, b) => compareAudio(a, b, access)), folders });
        show();
      },
      { canStop: false },
    );
  };
  const setRemoved = (songId: string, isRemoved: boolean) => {
    return edit(({ songs, folders }) => ({ songs: markRemoved(songs, songId, isRemoved), folders }));
  };
  const findSong = (id: string) => store.current.songs.find((song) => song.id === id);

  return {
    get state() {
      return state;
    },
    /** Shows the saved library, and then looks into every folder that the browser remembers. */
    async start() {
      await store.load(); // Without a turn, because another page may take minutes to read a large folder
      show({ isLoaded: true });
      for (const { id, handles } of store.current.folders) if (handles.length) void scan(id);
      await queue.idle();
    },
    async add(chosen: Chosen) {
      const sources = sourcesOf(chosen);
      if (!sources.length) change({ outcome: "nothing" });
      else if (!state.step) change({ step: { stage: "waiting" }, outcome: null });
      await Promise.all(sources.map((source) => queue.add((signal) => addSource(source, signal))));
    },
    /** Must be called in a click. One answer of the player may open several folders. */
    async openRemembered() {
      const folders = store.current.folders.filter(({ id }) => waitingForClick.has(id));
      const opened = await Promise.all(
        folders.map(async ({ id, handles }) => ({ id, isOpen: await askToOpen(handles) })),
      );
      await Promise.all(opened.filter(({ isOpen }) => isOpen).map(({ id }) => scan(id)));
    },
    /** Looks into an open folder again. A complete scan also reads the songs that look unchanged. */
    scan,
    /** Leaves the library as it was before what is running now. */
    stop: queue.stop,
    prefer: (songId: string) => edit(({ songs, folders }) => ({ songs: preferSong(songs, songId), folders })),
    removeSong: (songId: string) => setRemoved(songId, true),
    restoreSong: (songId: string) => setRemoved(songId, false),
    async removeFolder(folderId: string) {
      await edit(({ songs, folders }) => {
        forgetAccess(folderId);
        return {
          songs: songs.filter((song) => song.folderId !== folderId),
          folders: folders.filter(({ id }) => id !== folderId),
        };
      });
    },
    async open(songId: string): Promise<OpenedSong | { problem: SongProblem }> {
      const attempt = async (): Promise<OpenedSong | { problem: SongProblem }> => {
        const song = findSong(songId);
        if (!song || song.isMissing) return { problem: { part: "library", code: "song-missing" } };
        const opener = access.get(song.folderId);
        if (!opener) return { problem: { part: "library", code: "folder-not-open" } };
        return song.problem ? { problem: song.problem } : openSong(song, opener);
      };
      const first = await attempt();
      const folder = store.current.folders.find(({ id }) => id === findSong(songId)?.folderId);
      if (!("problem" in first) || first.problem.code !== "song-changed" || !folder?.handles.length) return first;
      await scan(folder.id);
      return attempt();
    },
    /** The album picture, or null if there is none to show now. */
    async openPicture(songId: string): Promise<Blob | null> {
      const song = findSong(songId);
      const opener = song && access.get(song.folderId);
      return opener ? openPicture(song, opener) : null;
    },
    /** What the song list plays of the song, or null if there is nothing to hear now. */
    async openPreview(songId: string): Promise<Preview | null> {
      const song = findSong(songId);
      const opener = song && access.get(song.folderId);
      return opener ? openPreview(song, opener) : null;
    },
    /** All audio of the song but its crowd. Empty if there is nothing to hear now. */
    async openMusic(songId: string): Promise<Blob[]> {
      const song = findSong(songId);
      const opener = song && access.get(song.folderId);
      return opener ? openNamedFiles(song, opener, chooseMusic) : [];
    },
    /** Resolves to whether nothing is left, as `deleteSaved` tells. */
    async deleteEverything(deleteSaved: () => Promise<boolean>): Promise<boolean> {
      queue.stop();
      let isDeleted = false;
      const work = async () => {
        isDeleted = await deleteSaved();
        if (!isDeleted) return;
        store.forget();
        for (const map of [results, access, chosenContents, waitingForClick]) map.clear();
        show({ outcome: null });
      };
      // Not for another page: its import stops saving by itself when the data is deleted
      await queue.add(work, { canStop: false, isAlone: true });
      return isDeleted;
    },
  };
}
export type Library = ReturnType<typeof createLibrary>;
