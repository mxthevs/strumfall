import { openStore } from "./store.mjs";
const $ = (id) => document.getElementById(id);
const scriptAt = performance.now();
const store = await openStore();
const order = new Intl.Collator("en", { numeric: true });
async function show() {
  const songs = (await store.songs()).filter((song) => !song.copyOf);
  songs.sort((a, b) => order.compare(a.title, b.title));
  // Only visible rows, as ADR-0003 decides
  $("songs").replaceChildren(...songs.slice(0, 30).map((song) => { const row = document.createElement("li"); row.textContent = `${song.title} - ${song.artist}${song.status === "ready" ? "" : ` (${song.status})`}`; return row; }));
  $("count").textContent = `${songs.length} songs`;
  return songs.length;
}
const count = await show();
window.listed = { ms: Math.round(performance.now()), count, script: Math.round(scriptAt) };

let worker = null;
// stop: "reading" or "writing" ends the worker at that moment, as a closed page would
function run(message, stop) {
  return new Promise((done, failed) => {
    worker = new Worker(new URL("import.worker.mjs", import.meta.url), { type: "module" });
    worker.onerror = (event) => failed(new Error(event.message));
    const end = async (value) => { worker.terminate(); await show(); done(value); };
    worker.onmessage = ({ data }) => { if (data.reading || data.writing) { if (stop in data) end({ stopped: stop }); return; } if (data.failed) failed(new Error(data.failed)); else end(data); };
    worker.postMessage(message);
  });
}
const inside = (path) => path.slice(path.indexOf("/") + 1);
window.importSelected = async (files, paths, stop) => {
  const list = [...files].map((file, i) => { const path = paths?.[i] ?? inside(file.webkitRelativePath); if (path.split("/").pop() !== file.name) throw new Error("Files arrived in another order"); return { path, file }; });
  return run({ files: list }, stop);
};
window.importDropped = async (item) => {
  const entry = item.webkitGetAsEntry(), handle = item.getAsFileSystemHandle?.();
  const list = [];
  const walk = async (folder, path) => {
    const reader = folder.createReader(), waiting = [];
    for (;;) {
      const entries = await new Promise((done, failed) => reader.readEntries(done, failed));
      if (!entries.length) break;
      for (const child of entries) waiting.push(child.isDirectory ? walk(child, `${path}${child.name}/`) : new Promise((done, failed) => child.file(done, failed)).then((file) => list.push({ path: `${path}${child.name}`, file })));
    }
    await Promise.all(waiting);
  };
  const started = performance.now();
  await walk(entry, "");
  const walked = Math.round(performance.now() - started);
  // Not awaited: for protected folders, such as AppData on Windows, Chromium first asks the player, and may never answer
  window.remembered = handle?.then((found) => store.remember(found)).then(() => true);
  return { ...(await run({ files: list })), walked };
};
window.importRemembered = () => run({});
window.library = async () => (await store.songs()).map(({ id, path, status, problem, rules, title, copyOf, sameChart }) => ({ id, path, status, problem, rules, title, copy: Boolean(copyOf), sameChart }));
$("folder").addEventListener("change", () => { if (window.hold) { window.result = Promise.resolve({ held: $("folder").files.length }); return; } window.result = window.importSelected($("folder").files, window.paths, window.stopAt).catch((error) => ({ error: error.message })); });
$("drop").addEventListener("dragover", (event) => event.preventDefault());
$("drop").addEventListener("drop", (event) => { event.preventDefault(); window.result = window.importDropped(event.dataTransfer.items[0]).catch((error) => ({ error: error.message })); });
document.dispatchEvent(new Event("ready"));
