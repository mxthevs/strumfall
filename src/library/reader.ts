import type { FolderContents } from "../storage/folder-files";
import type { Handles } from "../storage/remembered-folder";
import type { FromReader, ToReader } from "./reader-messages";
import type { Listed, OnRead, ReadSongs } from "./song-reader";

export type Reader = {
  /** Fails if the folder cannot be opened. */
  list: (folder: FolderContents | Handles) => Promise<Listed>;
  read: (songs: ReadSongs, onRead: OnRead) => Promise<void>;
  /** What is still running never ends. */
  close: () => void;
};

// Chromium looks at each file on the disk while it is copied to a worker, which stopped the page for 3.7 s with 20,000
// files (measured on 2026-12-26). In small groups, the page stays usable
const FILES_AT_ONCE = 100;

const isRemembered = (folder: FolderContents | Handles): folder is Handles => Array.isArray(folder);
const nextTask = () => new Promise((done) => setTimeout(done));

export function openReader(): Reader {
  const worker = new Worker(new URL("./reader.worker.ts", import.meta.url), { type: "module" });
  let isClosed = false;
  const send = (message: ToReader) => worker.postMessage(message);

  /** Waits for a message of this kind. The others go to `onOther`. */
  function waitFor<K extends FromReader["kind"]>(kind: K, onOther: (message: FromReader) => void = () => {}) {
    return new Promise<Extract<FromReader, { kind: K }>>((done, fail) => {
      const onFailed = () => fail(new Error("The reader failed"));
      worker.onerror = (event) => {
        event.preventDefault(); // The browser's own message may contain a path
        onFailed();
      };
      worker.onmessage = ({ data }: MessageEvent<FromReader>) => {
        if (data.kind === kind) done(data as Extract<FromReader, { kind: K }>);
        else if (data.kind === "failed") onFailed();
        else onOther(data);
      };
    });
  }

  async function sendFiles({ files, hasUnread }: FolderContents) {
    let start = 0;
    do {
      await nextTask();
      if (isClosed) return;
      const group = files.slice(start, start + FILES_AT_ONCE);
      start += FILES_AT_ONCE;
      send({ kind: "files", files: group, isLast: start >= files.length, hasUnread });
    } while (start < files.length);
  }

  return {
    async list(folder) {
      const listed = waitFor("listed");
      if (isRemembered(folder)) send({ kind: "handles", handles: folder });
      else await Promise.all([sendFiles(folder), listed]);
      return listed;
    },
    async read(songs, onRead) {
      const done = waitFor("done", (message) => {
        if (message.kind === "facts") for (const [path, facts] of message.facts) onRead(path, facts);
      });
      send({ kind: "read", ...songs });
      await done;
    },
    close() {
      isClosed = true;
      worker.terminate();
    },
  };
}
