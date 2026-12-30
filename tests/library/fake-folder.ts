// A folder that the "browser" of a test remembers. It behaves like the handles of Chromium, as far as the library uses them.
import type { Handles } from "../../src/storage/remembered-folder";
import type { Files } from "../formats/build-files";
import { folderOf } from "./files";

export type FakeFolder = {
  handles: Handles;
  /** By path, as on the disk. */
  files: Files;
  modified: number;
  isGone: boolean;
  permission: PermissionState;
};

const gone = () => new DOMException("secret/path", "NotFoundError");

export function fakeFolder(name: string, files: Files): FakeFolder {
  const folder: FakeFolder = { handles: [], files, modified: 1_000_000, isGone: false, permission: "granted" };
  const permissions = {
    queryPermission: async () => folder.permission,
    requestPermission: async () => {
      folder.permission = "granted";
      return folder.permission;
    },
  };
  const fileHandle = (path: string) => {
    return {
      ...{ kind: "file", name: path.slice(path.lastIndexOf("/") + 1) },
      async getFile() {
        const [found] = folderOf({ [path]: folder.files[path] ?? "" }, folder.modified);
        if (folder.isGone || !(path in folder.files) || !found) throw gone();
        return found.file;
      },
    };
  };
  const folderHandle = (path: string, own: string): object => {
    const inside = () => {
      if (folder.isGone) throw gone();
      const names = Object.keys(folder.files).filter((each) => each.startsWith(path));
      return [...new Set(names.map((each) => each.slice(path.length).split("/")[0] ?? ""))];
    };
    const isFile = (each: string) => `${path}${each}` in folder.files;
    const handleOf = (each: string) => {
      return isFile(each) ? fileHandle(`${path}${each}`) : folderHandle(`${path}${each}/`, each);
    };
    const handle = {
      ...{ kind: "directory", name: own, ...permissions },
      async *keys() {
        yield* inside();
      },
      async *values() {
        for (const each of inside()) yield handleOf(each);
      },
      async getDirectoryHandle(each: string) {
        if (!inside().includes(each)) throw gone();
        return handleOf(each);
      },
      getFileHandle: async (each: string) => fileHandle(`${path}${each}`),
      isSameEntry: async (other: unknown) => other === handle,
    };
    return handle;
  };
  folder.handles = [folderHandle("", name) as FileSystemHandle];
  return folder;
}
