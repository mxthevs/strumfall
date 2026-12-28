// Tries the pages of hosted/ in Edge or Firefox as their host serves them: no isolation, and a database beside the page.
// Presses the real Start button, with short songs, in a hidden window, so its times are no measurements.
// Browsers under automation refuse full screen even on an empty page, so it is imitated, and the drawing size is set. --refuse leaves the refusal in. Usage: node run-hosted.mjs edge|firefox game|highway
import { serve } from "../shared/serve.mjs";
import { openBrowser } from "../shared/windows-browser.mjs";

const [, , name, page] = process.argv;
const web = await serve(0, { withHeaders: false });
const browser = await openBrowser(name, { headless: true, timeoutMs: 110000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-018-minimum-pc/hosted/${page}/?${page === "game" ? "seconds=12&volume=0.0005" : "short"}&width=1920`);
  // A real click of the mouse, because full screen depends on it. Only its short parameters keep the page from running for half an hour
  const point = await browser.evaluate(`(async () => {
    const button = document.getElementById("start"), stored = globalThis.stored = {};
    if (${!process.argv.includes("--refuse")}) Element.prototype.requestFullscreen = async () => {};
    globalThis.claude = { use: async () => ({ doc: (path) => ({ set: async (value) => { stored[path] = structuredClone(value); } }) }) };
    while (!button.onclick) await new Promise((done) => setTimeout(done, 50));
    const box = button.getBoundingClientRect();
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
  })()`);
  if (name === "edge") for (const type of ["mousePressed", "mouseReleased"]) await browser.send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
  else await browser.send("input.performActions", { context: browser.context, actions: [{ type: "pointer", id: "mouse", actions: [{ type: "pointerMove", ...point }, { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 }] }] });
  const result = await browser.evaluate(`(async () => {
    const text = () => document.getElementById("status").textContent;
    while (!/saved|did not/.test(text())) await new Promise((done) => setTimeout(done, 100));
    const status = text();
    if (${page === "game"}) {
      document.getElementById("memory").value = "2026-01-01T00:00:00Z 100 200\\nanother line\\n2026-01-01T00:00:10Z 101 201";
      document.getElementById("saveMemory").click();
      while (!document.getElementById("memoryStatus").textContent) await new Promise((done) => setTimeout(done, 100));
    }
    return { error: JSON.parse(document.getElementById("report").textContent || "{}").fullscreenError, status, memory: document.getElementById("memoryStatus")?.textContent, stored };
  })()`);
  if (!Object.keys(result.stored).some((path) => path.startsWith("runs/"))) throw new Error(`${result.status} ${result.error ?? ""}`);
  const [run] = Object.entries(result.stored).filter(([path]) => path.startsWith("runs/")).map(([, value]) => value);
  console.log(name, page, "|", result.status, "|", result.memory ?? "");
  console.log("  finished", run.finished, "| full screen", run.fullscreen, "| awake", run.awake, "| isolated", run.isolated, "| timer step", run.timerStepMs, "ms | error", run.error ?? "none");
  if (page === "game") for (const song of run.songs) console.log("  ", song.format, song.error ?? JSON.stringify({ hidden: song.hidden, frames: song.frames, sound: song.sound, clock: song.clock, keys: song.keys, readyMs: song.readyMs }));
  else console.log("  ", JSON.stringify({ chosen: run.choice.size, changes: run.changes.count, longestGapMs: run.changes.longestGapMs }), run.songs.map(({ tried, ...song }) => JSON.stringify(song)).join("\n   "));
} finally { await browser.close(); web.close(); }
