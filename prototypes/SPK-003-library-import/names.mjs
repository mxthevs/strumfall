// Lists which file names a browser exposes through each kind of folder access.
// Usage: node names.mjs <Windows folder with one file per name to check>   (Edge only)
import { createServer } from "node:http";
import { openBrowser } from "../shared/windows-browser.mjs";

const folder = process.argv[2];
const page = `<!doctype html><input type="file" webkitdirectory id="folder"><div id="drop" style="width:300px;height:200px">x</div><script>
document.querySelector("#drop").addEventListener("dragover", (e) => e.preventDefault());
document.querySelector("#folder").addEventListener("change", (e) => { window.viaInput = [...e.target.files].map((f) => f.name).sort(); });
window.dropped = new Promise((done, failed) => document.querySelector("#drop").addEventListener("drop", async (event) => {
  event.preventDefault();
  try {
    const item = event.dataTransfer.items[0];
    const entry = item.webkitGetAsEntry();
    const handle = await item.getAsFileSystemHandle();
    const viaHandle = [];
    for await (const name of handle.keys()) viaHandle.push(name);
    const reader = entry.createReader();
    const viaEntry = [];
    for (;;) { const batch = await new Promise((ok, no) => reader.readEntries(ok, no)); if (!batch.length) break; viaEntry.push(...batch.map((e) => e.name)); }
    const byName = {};
    for (const name of viaEntry.filter((n) => !viaHandle.includes(n))) {
      try { byName[name] = "opened, " + (await (await handle.getFileHandle(name)).getFile()).size + " bytes"; } catch (error) { byName[name] = error.name + ": " + error.message; }
    }
    done({ viaHandle: viaHandle.sort(), viaEntry: viaEntry.sort(), hiddenThenRequestedByName: byName });
  } catch (error) { failed(error); }
}));</script>`;
const web = createServer((request, response) => { response.setHeader("content-type", "text/html"); response.end(page); });
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser("edge", { headless: true, timeoutMs: 30000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  const { root } = await browser.send("DOM.getDocument");
  const { nodeId } = await browser.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#folder" });
  await browser.send("DOM.setFileInputFiles", { nodeId, files: [folder] });
  const { x, y } = await browser.evaluate("(({ x, y }) => ({ x: x + 20, y: y + 20 }))(document.querySelector('#drop').getBoundingClientRect())");
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"]) await browser.send("Input.dispatchDragEvent", { type, x, y, data });
  console.log(JSON.stringify({ ...(await browser.evaluate("dropped")), viaInput: await browser.evaluate("viaInput") }, null, 1));
} finally {
  await browser.close();
  web.close();
}
