// Reads songs away from the page, so that a very large folder does not stop it (SPEC-007, F-6).
import type { FolderFile } from "../storage/folder-files";
import { listFiles } from "../storage/remembered-folder";
import type { FromReader, ToReader } from "./reader-messages";
import type { SongFacts } from "./song";
import { createSongReader } from "./song-reader";

const SEND_EVERY = 100; // Milliseconds. One message for each song would keep the page busy

const send = (message: FromReader) => postMessage(message);
const reader = createSongReader();
const files: FolderFile[] = [];

async function read(message: Extract<ToReader, { kind: "read" }>) {
  let ready: [string, SongFacts][] = [];
  const sendReady = () => {
    if (ready.length) send({ kind: "facts", facts: ready });
    ready = [];
  };
  const timer = setInterval(sendReady, SEND_EVERY);
  try {
    await reader.read(message, (path, facts) => ready.push([path, facts]));
  } finally {
    clearInterval(timer);
  }
  sendReady();
  send({ kind: "done" });
}

async function answer(message: ToReader) {
  if (message.kind === "read") await read(message);
  else if (message.kind === "handles") send({ kind: "listed", ...reader.list(await listFiles(message.handles)) });
  else {
    files.push(...message.files);
    if (message.isLast) send({ kind: "listed", ...reader.list({ files, hasUnread: message.hasUnread }) });
  }
}

addEventListener("message", ({ data }: MessageEvent<ToReader>) => {
  answer(data).catch(() => send({ kind: "failed" }));
});
