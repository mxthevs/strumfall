// The way of one folder into the library: list its files, recognize it, read what is new, and find copies. It changes
// nothing itself. Whoever calls it saves the result, or throws it away (SPEC-007, F-8).
import type { FolderContents } from "../storage/folder-files";
import { areSame, type Handles } from "../storage/remembered-folder";
import { linkCopies } from "./copies";
import { compareAudio, type FileOpener, type FolderAccess } from "./folder-access";
import type { Reader } from "./reader";
import { recognizeFolder } from "./same-folder";
import { type FoundState, mergeScan, type ScanCounts, songsToRead } from "./scan";
import type { Folder, Song, SongFacts } from "./song";
import type { Listed } from "./song-reader";

export type Stored = { songs: readonly Song[]; folders: readonly Folder[] };
export type ScanStep =
  | { stage: "searching" | "comparing" | "saving" }
  | { stage: "reading"; found: number; read: number }
  /** The player has to say whether this is a folder that the library has. */
  | { stage: "asking"; name: string; answer: (isSame: boolean) => void };
export type ScanResult = ScanCounts & {
  /** Songs in this folder now. */
  songs: number;
  /** How many of them cannot be played. */
  problems: number;
  hasUnread: boolean;
};

export type FolderToScan = Pick<Folder, "name" | "isLoose" | "handles"> & {
  contents: FolderContents | Handles;
  opener: FileOpener;
  /** Null if the library has to find out whether it knows this folder. */
  known: Folder | null;
  /** False where the browser hides song.ini. */
  seesSettings: boolean;
  isComplete: boolean;
};

export type ScanTools = {
  reader: Reader;
  access: FolderAccess;
  newId: () => string;
  onStep: (step: ScanStep) => void;
};

const songsIn = ({ songs }: Stored, folderId: string) => songs.filter((song) => song.folderId === folderId);

async function findByHandles({ handles }: FolderToScan, folders: readonly Folder[]) {
  for (const folder of folders) if (await areSame(folder.handles, handles)) return folder;
  return null;
}

/** The folder that the library already has, or null for a new one. */
async function recognize(
  folder: FolderToScan,
  found: readonly FoundState[],
  stored: Stored,
  onStep: ScanTools["onStep"],
): Promise<Folder | null> {
  if (folder.known) return folder.known;
  const same = await findByHandles(folder, stored.folders);
  if (same) return same;
  // Where the browser could compare them, a folder that is not the same is another one
  const comparable = stored.folders.filter(({ handles }) => !handles.length || !folder.handles.length);
  const answer = recognizeFolder(folder, found, { ...stored, folders: comparable });
  if (answer.kind === "new") return null;
  if (answer.kind === "same") return answer.folder;
  const isSame = await new Promise<boolean>((done) => onStep({ stage: "asking", name: folder.name, answer: done }));
  return isSame ? answer.folder : null;
}

async function readSongs(
  { name, isLoose, isComplete, seesSettings }: FolderToScan,
  found: readonly FoundState[],
  known: readonly Song[],
  { reader, onStep }: ScanTools,
) {
  const facts = new Map<string, SongFacts>();
  const toRead = songsToRead(known, found, { seesSettings, isComplete });
  const byPath = new Map(known.map((song) => [song.path, song]));
  const songs = toRead.map(({ path }) => ({ path, known: byPath.get(path) ?? null }));
  const showProgress = () => onStep({ stage: "reading", found: toRead.length, read: facts.size });
  showProgress();
  await reader.read({ songs, seesSettings, isLoose, nameOfRoot: name }, (path, each) => {
    facts.set(path, each);
    showProgress();
  });
  return facts;
}

/** A folder that is gone has done its part once its songs were found elsewhere. */
const withoutLeftFolders = (folders: readonly Folder[], songs: readonly Song[]) => {
  const inUse = new Set(songs.map(({ folderId }) => folderId));
  return folders.filter(({ id, isMissing }) => !isMissing || inUse.has(id));
};

export type Scanned = { stored: Stored; folderId: string; result: ScanResult };

/** Null if the folder is new and holds no songs. */
export async function scanFolder(folder: FolderToScan, stored: Stored, tools: ScanTools): Promise<Scanned | null> {
  const { access, newId, onStep } = tools;
  onStep({ stage: "searching" });
  const { found, hasUnread }: Listed = await tools.reader.list(folder.contents);
  const same = await recognize(folder, found, stored, onStep);
  if (!same && !found.length) return null;

  const id = same?.id ?? newId();
  const { name, isLoose } = folder;
  const handles = folder.handles.length ? folder.handles : (same?.handles ?? []);
  const after: Folder = { id, name, isLoose, handles, isMissing: false };
  const others = stored.folders.filter((each) => each !== same);

  const read = await readSongs(folder, found, songsIn(stored, id), tools);
  const merged = mergeScan(stored.songs, { folderId: id, found, read, seesSettings: folder.seesSettings, newId });
  onStep({ stage: "comparing" });
  const accessNow = new Map([...access, [id, folder.opener] as const]);
  const songs = await linkCopies(merged.songs, (a, b) => compareAudio(a, b, accessNow));

  const all = { songs, folders: withoutLeftFolders([...others, after], songs) };
  const here = songsIn(all, id).filter(({ isMissing }) => !isMissing);
  const problems = here.filter(({ problem }) => problem !== null).length;
  return { stored: all, folderId: id, result: { ...merged.counts, songs: here.length, problems, hasUnread } };
}
