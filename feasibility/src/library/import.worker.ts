// Reads the songs away from the page, so that a very large folder does not stop it.
import type { SourceFile } from "./find-songs";
import type { FromImport, ToImport } from "./import-messages";
import { importSongs } from "./import-songs";
import type { Song } from "./song";

const sendEvery = 100; // Milliseconds. One message for each song would keep the page busy

const send = (message: FromImport) => postMessage(message);

const files: SourceFile[] = [];
addEventListener("message", async ({ data }: MessageEvent<ToImport>) => {
  for (const { path, file } of data.files) files.push({ path, bytes: () => file.arrayBuffer() });
  if (!data.last) return;
  let ready: Song[] = [];
  const sendReady = () => {
    if (ready.length) send({ kind: "songs", songs: ready });
    ready = [];
  };
  const timer = setInterval(sendReady, sendEvery);
  try {
    await importSongs(
      files,
      (songs) => send({ kind: "found", songs }),
      (song) => ready.push(song),
    );
    sendReady();
    send({ kind: "done" });
  } catch {
    // Only a fault of the game ends here. The error itself is not passed on, because it may contain a path
    send({ kind: "failed" });
  } finally {
    clearInterval(timer);
  }
});
