// Reads a folder away from the page. Gets { files: [{ path, file }] }, or nothing to use the remembered folder.
import { importFolder } from "./library.mjs";
import { openStore } from "./store.mjs";
async function walk(handle, path, list) {
  const waiting = [];
  for await (const [name, child] of handle.entries()) {
    if (child.kind === "directory") waiting.push(walk(child, `${path}${name}/`, list));
    else waiting.push(child.getFile().then((file) => list.push({ path: `${path}${name}`, file })));
  }
  await Promise.all(waiting);
}
addEventListener("message", async ({ data }) => {
  const started = performance.now();
  const store = await openStore();
  try {
    const known = await store.songs();
    let list = data.files;
    if (!list) {
      list = [];
      try { await walk(await store.folder(), "", list); } catch (error) {
        if (error.name !== "NotFoundError") throw error;
        await store.replace(known.map((song) => (song.status === "unavailable" ? song : { ...song, status: "unavailable", usual: song.status })));
        postMessage({ report: { happened: {}, opened: [], problems: [{ path: "", message: "The music folder was moved or deleted. Add it again." }] } });
        return;
      }
    }
    const listed = performance.now();
    const files = list.map(({ path, file }) => ({ path, size: file.size, modified: file.lastModified, bytes: () => file.arrayBuffer() }));
    postMessage({ reading: true });
    const { songs, report } = await importFolder({ files, known, iniHidden: !data.files });
    postMessage({ writing: true });
    const decided = performance.now();
    await store.replace(songs);
    postMessage({ report, files: files.length, ms: { list: Math.round(listed - started), decide: Math.round(decided - listed), store: Math.round(performance.now() - decided) } });
  } catch (error) { postMessage({ failed: `${error.name}: ${error.message}` }); } finally { store.close(); }
});
