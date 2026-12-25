import { readChart } from "/work.mjs";
onmessage = async ({ data }) => {
  if (data.charts) { let notes = 0; for (const text of data.charts) notes += readChart(text).length; postMessage(notes); return; }
  if (data.opfs) { // Synchronous file access exists only in workers
    const root = await navigator.storage.getDirectory();
    const handle = await (await root.getFileHandle("index.json", { create: true })).createSyncAccessHandle();
    const start = performance.now();
    const bytes = new TextEncoder().encode(JSON.stringify(data.opfs));
    handle.truncate(0); handle.write(bytes, { at: 0 }); handle.flush();
    const written = performance.now();
    const back = new Uint8Array(handle.getSize());
    handle.read(back, { at: 0 });
    const count = JSON.parse(new TextDecoder().decode(back)).length;
    const read = performance.now();
    handle.close();
    postMessage({ writeMs: written - start, readMs: read - written, count, MB: bytes.length / 1e6 });
    return;
  }
  postMessage(data.buffer ? data.buffer.byteLength : data.index.length);
};
