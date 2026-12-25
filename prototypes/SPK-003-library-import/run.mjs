// Measures how a browser imports a folder of songs.
// Usage: node run.mjs edge|firefox input|files|handle <Windows folder>
//   input   select the folder in a form (Edge only: Firefox cannot automate this)
//   files   select every file one by one, to study reading without folder selection
//   handle  drop the folder and use a file system handle (Edge only)
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { openBrowser } from "../shared/windows-browser.mjs";

const [name, method, folder] = process.argv.slice(2);
const web = createServer((request, response) => {
  response.setHeader("content-type", "text/html");
  response.end(readFileSync(new URL("import.html", import.meta.url)));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const url = `http://localhost:${web.address().port}/`;
const browser = await openBrowser(name, { headless: true, timeoutMs: 40000 });
try {
  await browser.navigate(url);
  const report = { browser: name, method, folder: folder.split("\\").pop() };
  let before = browser.processTotals();
  const step = async (label, expression) => {
    const result = expression ? await browser.evaluate(expression) : await browser.evaluate("window.selected");
    const after = browser.processTotals();
    report[label] = { ...result, processReadMB: after.readMB - before.readMB, processMemoryMB: after.memoryMB, heapMB: await browser.evaluate("heapMB()") };
    before = after;
  };
  if (method === "input" || method === "files") {
    let paths = [folder];
    if (method === "files") {
      const root = execFileSync("wslpath", ["-u", folder]).toString().trim();
      paths = readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())
        .map((entry) => `${folder}${entry.parentPath.slice(root.length)}/${entry.name}`.replaceAll("/", "\\")).sort();
      await browser.evaluate("document.querySelector('#folder').webkitdirectory = false, document.querySelector('#folder').multiple = true");
    }
    await browser.evaluate("selectionStarted()");
    if (name === "edge") {
      const { root } = await browser.send("DOM.getDocument");
      const { nodeId } = await browser.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#folder" });
      await browser.send("DOM.setFileInputFiles", { nodeId, files: paths });
    } else {
      const { result } = await browser.send("script.evaluate", { expression: "document.querySelector('#folder')", target: { context: browser.context }, awaitPromise: false });
      await browser.send("input.setFiles", { context: browser.context, element: { sharedId: result.sharedId }, files: paths });
    }
  } else {
    await browser.evaluate("dropExpected()");
    const data = { items: [], files: [folder], dragOperationsMask: 1 };
    const { x, y } = await browser.evaluate("(({ x, y }) => ({ x: x + 50, y: y + 50 }))(document.querySelector('#drop').getBoundingClientRect())");
    for (const type of ["dragEnter", "dragOver", "drop"]) await browser.send("Input.dispatchDragEvent", { type, x, y, data });
  }
  await step("select");
  report.namesSeen = await browser.evaluate("namesSeen()");
  await step("indexMetadata", "index(false)");
  await step("indexMetadataAndCharts", "index(true)");
  await step("slicesOf50Songs", "readSlices()");
  await step("openOneSong", "openSong(7)");
  if (method === "handle") {
    report.stored = await browser.evaluate("remember()");
    await browser.navigate(url);
    report.storedAfterReload = await browser.evaluate("remember()");
  }
  console.log(JSON.stringify(report, null, 1));
} catch (error) {
  console.error(`${name} ${method}: ${error.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  web.close();
}
