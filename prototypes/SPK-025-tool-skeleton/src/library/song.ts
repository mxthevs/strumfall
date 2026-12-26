export type Song = { id: number; title: string; artist: string; seconds: number };
export function loadSongs(count: number): Promise<Song[]> {
  return new Promise((done, failed) => {
    const worker = new Worker(new URL("./index.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Song[]>) => {
      worker.terminate();
      done(data);
    };
    worker.onerror = (event) => failed(new Error(event.message || "The worker did not start"));
    worker.postMessage(count);
  });
}
