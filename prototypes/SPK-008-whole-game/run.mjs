// Plays a multitrack .sng song silently with everything running, and prints measurements without song details.
// Usage: node run.mjs edge|firefox worklet|pieces|whole|verify|playback|decode [--mode worklet|pieces] [--tracks N] [--seconds N] [--background]
//   --fresh allocates every audio piece instead of reusing played ones. --trace <file> saves the raw clock readings.
//   --gc lists garbage collection pauses while playing, in Edge only.
//   --background leaves focus with whatever the person is using. Frame rates are then not valid, but clocks are.
import { closeSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { openBrowser, toWindows } from "../shared/windows-browser.mjs";

const { values, positionals: [name, mode] } = parseArgs({ allowPositionals: true, options: { tracks: { type: "string", default: "8" }, seconds: { type: "string", default: "20" }, background: { type: "boolean" }, fresh: { type: "boolean" }, mode: { type: "string", default: "worklet" }, silent: { type: "boolean" }, gc: { type: "boolean" }, songs: { type: "string", default: "3" }, trace: { type: "string" } } });
const seconds = Number(values.seconds);
const root = fileURLToPath(new URL("../../local-content", import.meta.url));
function countTracks(path) {
  const handle = openSync(path, "r");
  const read = (at, length) => { const bytes = Buffer.alloc(length); readSync(handle, bytes, 0, length, at); return bytes; };
  const metadata = Number(read(26, 8).readBigUInt64LE());
  const index = read(42 + metadata, Number(read(34 + metadata, 8).readBigUInt64LE())).toString("latin1");
  closeSync(handle);
  return index.match(/\.opus/g)?.length ?? 0;
}
const path = readdirSync(root, { recursive: true }).filter((file) => file.endsWith(".sng")).map((file) => join(root, file)).find((file) => countTracks(file) === Number(values.tracks));
if (!path) throw new Error(`No .sng sample has ${values.tracks} Opus tracks`);

const spikes = fileURLToPath(new URL("..", import.meta.url));
const served = { "/three.mjs": "SPK-006-note-highway/three.mjs", "/scene.mjs": "SPK-006-note-highway/scene.mjs", "/read.mjs": "SPK-007-chart-model/read.mjs", "/song.mjs": "SPK-008-whole-game/song.mjs", "/decode.mjs": "SPK-008-whole-game/decode.mjs", "/decode.worker.mjs": "SPK-008-whole-game/decode.worker.mjs", "/clock.mjs": "SPK-008-whole-game/clock.mjs", "/player.worklet.mjs": "SPK-008-whole-game/player.worklet.mjs" };
const web = createServer((request, response) => {
  if (request.url === "/") { response.setHeader("content-type", "text/html"); response.end(readFileSync(new URL("index.html", import.meta.url))); return; }
  const file = served[request.url] ?? (/^\/node_modules\/three\/[\w./-]+\.js$/.test(request.url) && !request.url.includes("..") ? `SPK-006-note-highway${request.url}` : null);
  if (!file) { response.writeHead(404).end(); return; }
  response.setHeader("content-type", "text/javascript");
  response.end(readFileSync(join(spikes, file)));
});
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const collections = [];
let traced;
const onEvent = ({ method, params }) => {
  if (method === "Tracing.dataCollected") collections.push(...params.value.filter((event) => /^(MinorGC|MajorGC)$/.test(event.name) && event.ph === "X"));
  if (method === "Tracing.tracingComplete") traced?.();
};
const browser = await openBrowser(name, { timeoutMs: (seconds + 35) * 1000, onEvent });
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  const files = [toWindows(path)];
  if (name === "edge") {
    const { root: page } = await browser.send("DOM.getDocument");
    const { nodeId } = await browser.send("DOM.querySelector", { nodeId: page.nodeId, selector: "#file" });
    await browser.send("DOM.setFileInputFiles", { nodeId, files });
  } else {
    const { result } = await browser.send("script.evaluate", { expression: "document.getElementById('file')", target: { context: browser.context }, awaitPromise: false });
    await browser.send("input.setFiles", { context: browser.context, element: { sharedId: result.sharedId }, files });
  }
  if (mode === "verify") console.log(name, JSON.stringify(await browser.evaluate(`verify(${seconds})`)));
  else if (mode === "decode") { // --mode page or worker, plus -reuse, -stop, -drop, -copy, or -read
    const before = browser.processTotals().memoryMB;
    const kindsBefore = browser.processTotals().kinds;
    const songs = Number(values.songs);
    const added = [];
    for (let i = 0; i < songs; i += 1) { const answer = await browser.evaluate(`decode("${values.mode}")`); added.push(browser.processTotals().memoryMB - before); if (!i) console.log(name, values.mode, JSON.stringify(answer)); }
    await new Promise((done) => setTimeout(done, 12000));
    console.log(name, values.mode, "memory MB added after each full song:", added.join(" "), "| 12 seconds later:", browser.processTotals().memoryMB - before);
    console.log(name, values.mode, "MB by process kind, before:", JSON.stringify(kindsBefore), "after:", JSON.stringify(browser.processTotals().kinds));
  } else if (mode === "playback") console.log(name, JSON.stringify(await browser.evaluate(`verifyPlayback(${seconds}, "${values.mode}")`, { gesture: true })));
  else {
    const before = browser.processTotals();
    console.log(name, JSON.stringify(await browser.evaluate(`load("${mode}", ${Boolean(values.silent)})`, { gesture: true })));
    const loaded = browser.processTotals();
    if (!values.background) await browser.focus();
    const samples = [];
    const sampler = seconds > 30 ? setInterval(() => samples.push(browser.processTotals().memoryMB - before.memoryMB), 10000) : null;
    if (values.gc) await browser.send("Tracing.start", { traceConfig: { includedCategories: ["devtools.timeline", "v8"] }, transferMode: "ReportEvents" });
    console.log(name, JSON.stringify(await browser.evaluate(`play(${seconds}, ${!values.fresh})`, { gesture: true })));
    clearInterval(sampler);
    if (values.gc) {
      const done = new Promise((ready) => { traced = ready; });
      await browser.send("Tracing.end");
      await done;
      const kinds = {};
      for (const event of collections) (kinds[event.name] ??= []).push(event.dur / 1000);
      for (const [kind, times] of Object.entries(kinds)) { times.sort((a, b) => a - b); console.log(name, "collections", kind, JSON.stringify({ count: times.length, medianMs: +times[times.length >> 1].toFixed(2), longestMs: +times.at(-1).toFixed(2) })); }
      if (!collections.length) console.log(name, "collections: none recorded");
    }
    if (sampler) console.log(name, "memory MB added, every 10 seconds:", samples.join(" "));
    if (!values.background && !browser.isInFront()) { console.error("The window was no longer in front, so the frame rate is not valid"); process.exitCode = 1; }
    const playing = browser.processTotals();
    console.log(name, "memory MB: before", before.memoryMB, "loaded", loaded.memoryMB, "after playing", playing.memoryMB, "| read from disk MB: loading", loaded.readMB - before.readMB);
    if (values.trace) writeFileSync(values.trace, JSON.stringify(await browser.evaluate("playing.trace")));
    await browser.evaluate("playing.stop()");
  }
} finally {
  await browser.close();
  web.close();
}
