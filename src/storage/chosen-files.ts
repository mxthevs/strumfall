// What the player dropped or chose, in one form for every browser.
import type { FolderContents, FolderFile } from "./folder-files";
import type { Handles } from "./remembered-folder";

export type ChosenFolder = {
  name: string;
  list: () => Promise<FolderContents>;
  /** For later sessions. It may never arrive, so nothing may wait for it. Empty where the browser cannot remember. */
  handles: Promise<Handles>;
};
export type ChosenFile = { name: string; open: () => Promise<File>; handles: Promise<Handles> };
export type Chosen = { folders: ChosenFolder[]; files: ChosenFile[] };

const NO_HANDLES: Promise<Handles> = Promise.resolve([]);

/** From a form. In a chosen folder, each file knows its path, which begins with the name of the folder. */
export function chosenInForm(files: readonly File[]): Chosen {
  const folders = new Map<string, FolderFile[]>();
  const single: ChosenFile[] = [];
  for (const file of files) {
    const cut = file.webkitRelativePath.indexOf("/");
    if (cut < 0) {
      single.push({ name: file.name, open: async () => file, handles: NO_HANDLES });
      continue;
    }
    const name = file.webkitRelativePath.slice(0, cut);
    const inside = folders.get(name) ?? [];
    folders.set(name, inside);
    inside.push({ path: file.webkitRelativePath.slice(cut + 1), file });
  }
  return {
    folders: [...folders].map(([name, inside]) => {
      return { name, list: async () => ({ files: inside, hasUnread: false }), handles: NO_HANDLES };
    }),
    files: single,
  };
}

const fileOf = (entry: FileSystemFileEntry) => new Promise<File>((done, fail) => entry.file(done, fail));

/** Browsers hand over a large folder in parts. The end is an empty part. */
async function entriesOf(folder: FileSystemDirectoryEntry) {
  const reader = folder.createReader();
  const all: FileSystemEntry[] = [];
  for (;;) {
    const part = await new Promise<FileSystemEntry[]>((done, fail) => reader.readEntries(done, fail));
    if (!part.length) return all;
    all.push(...part);
  }
}

async function listDropped(root: FileSystemDirectoryEntry): Promise<FolderContents> {
  const files: FolderFile[] = [];
  let hasUnread = false;

  async function add(entry: FileSystemEntry, path: string) {
    try {
      if (entry.isDirectory) await addFolder(entry as FileSystemDirectoryEntry, `${path}/`);
      else files.push({ path, file: await fileOf(entry as FileSystemFileEntry) });
    } catch {
      hasUnread = true;
    }
  }
  async function addFolder(folder: FileSystemDirectoryEntry, before: string) {
    await Promise.all((await entriesOf(folder)).map((entry) => add(entry, `${before}${entry.name}`)));
  }

  await addFolder(root, "");
  return { files, hasUnread };
}

// Only Chromium has it, and the types of the browser do not know it yet
type WithHandle = DataTransferItem & { getAsFileSystemHandle?: () => Promise<FileSystemHandle | null> };

async function handlesOf(item: WithHandle): Promise<Handles> {
  try {
    const handle = await item.getAsFileSystemHandle?.();
    return handle ? [handle] : [];
  } catch {
    return []; // This place cannot be remembered
  }
}

/** From a drop. It must be called in the event itself, because the browser forgets everything right after it. */
export function chosenByDrop({ items }: DataTransfer): Chosen {
  const chosen: Chosen = { folders: [], files: [] };
  for (const item of items) {
    const entry = item.webkitGetAsEntry();
    if (!entry) continue; // Text or a link
    const { name } = entry;
    const handles = handlesOf(item);
    if (entry.isDirectory) {
      chosen.folders.push({ name, list: () => listDropped(entry as FileSystemDirectoryEntry), handles });
    } else chosen.files.push({ name, open: () => fileOf(entry as FileSystemFileEntry), handles });
  }
  return chosen;
}
