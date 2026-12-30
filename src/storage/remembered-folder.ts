// Folders and files that the browser can open again in a later session. Only Chromium can (ADR-0013).
import type { FolderContents, FolderFile } from "./folder-files";

/** One folder, or several single files. */
export type Handles = readonly FileSystemHandle[];

// The types of the browser do not know these yet
type WithPermission = FileSystemHandle & {
  queryPermission: (options: { mode: "read" }) => Promise<PermissionState>;
  requestPermission: (options: { mode: "read" }) => Promise<PermissionState>;
};
const READ_ONLY = { mode: "read" } as const;

const isFolder = (handle: FileSystemHandle) => handle.kind === "directory";
const allGranted = (states: readonly PermissionState[]) => {
  return states.length > 0 && states.every((state) => state === "granted");
};

export async function canOpen(handles: Handles): Promise<boolean> {
  return allGranted(await Promise.all(handles.map((handle) => (handle as WithPermission).queryPermission(READ_ONLY))));
}

/** Must be called in a click. The browser may ask the player. */
export async function askToOpen(handles: Handles): Promise<boolean> {
  try {
    const asked = handles.map((handle) => (handle as WithPermission).requestPermission(READ_ONLY));
    return allGranted(await Promise.all(asked));
  } catch {
    return false; // The browser refuses without a click
  }
}

export async function areSame(a: Handles, b: Handles): Promise<boolean> {
  if (!a.length || a.length !== b.length) return false;
  const same = await Promise.all(a.map((handle, i) => (b[i] ? handle.isSameEntry(b[i]) : false)));
  return same.every(Boolean);
}

/** Every file, at every depth. Fails if the folder itself is gone. */
export async function listFiles(handles: Handles): Promise<FolderContents> {
  const files: FolderFile[] = [];
  let hasUnread = false;

  async function add(handle: FileSystemHandle, path: string) {
    try {
      if (isFolder(handle)) await addFolder(handle as FileSystemDirectoryHandle, `${path}/`);
      else files.push({ path, file: await (handle as FileSystemFileHandle).getFile() });
    } catch {
      hasUnread = true;
    }
  }
  async function addFolder(folder: FileSystemDirectoryHandle, before: string) {
    const inside: Promise<void>[] = [];
    for await (const handle of folder.values()) inside.push(add(handle, `${before}${handle.name}`));
    await Promise.all(inside);
  }

  for (const handle of handles) {
    if (isFolder(handle)) await addFolder(handle as FileSystemDirectoryHandle, "");
    else files.push({ path: handle.name, file: await (handle as FileSystemFileHandle).getFile() });
  }
  return { files, hasUnread };
}

/** Null if there is no such file any more. */
export async function openFile(handles: Handles, path: string): Promise<File | null> {
  try {
    const single = handles.find((handle) => !isFolder(handle) && handle.name === path);
    if (single) return await (single as FileSystemFileHandle).getFile();
    let folder = handles.find(isFolder) as FileSystemDirectoryHandle | undefined;
    const names = path.split("/");
    const name = names.pop() ?? "";
    for (const each of names) folder = await folder?.getDirectoryHandle(each);
    return folder ? await (await folder.getFileHandle(name)).getFile() : null;
  } catch {
    return null; // Gone, renamed, or not allowed any more
  }
}

/** Whether everything is where it was. The permission for a folder outlives the folder itself (RES-004). */
export async function areThere(handles: Handles): Promise<boolean> {
  try {
    for (const handle of handles) {
      if (isFolder(handle)) await (handle as FileSystemDirectoryHandle).keys().next();
      else await (handle as FileSystemFileHandle).getFile();
    }
    return true;
  } catch {
    return false;
  }
}
