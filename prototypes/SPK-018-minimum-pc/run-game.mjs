// Runs the whole-game test in a Windows browser, and reads the memory of all its processes meanwhile.
// Usage: node run-game.mjs edge|firefox [vorbis|opus] [--seconds 300] [--headless] [--fault late|busy|clock] [--height 1080]
import { parseArgs } from "node:util";
import { serve } from "../shared/serve.mjs";
import { openBrowser } from "../shared/windows-browser.mjs";
import { judgeMemory } from "./game/verdict.mjs";

const { values, positionals: [name, format] } = parseArgs({ allowPositionals: true, options: { seconds: { type: "string", default: "300" }, headless: { type: "boolean" }, fault: { type: "string" }, height: { type: "string" } } });
const seconds = Number(values.seconds);
const web = await serve();
const browser = await openBrowser(name, { headless: values.headless, timeoutMs: ((seconds + 25) * (format ? 1 : 2) + 25) * 1000 });
try {
  const search = new URLSearchParams({ seconds, volume: 0.0005, width: 1920, ...(format && { format }), ...(values.fault && { fault: values.fault }), ...(values.height && { height: values.height }) });
  await browser.navigate(`http://localhost:${web.address().port}/SPK-018-minimum-pc/game/?${search}`);
  for (let i = 0; i < 50 && !(await browser.evaluate("typeof run === 'function'")); i += 1) await new Promise((done) => setTimeout(done, 100));
  if (!values.headless) await browser.focus();
  const samples = {};
  // Reading memory costs processor time itself, so short runs do it rarely
  let reading = false;
  const sampler = setInterval(async () => {
    if (reading) return;
    reading = true;
    try { const now = await browser.evaluate("globalThis.playing ?? null"); if (now) (samples[now.format] ??= []).push([now.second, browser.processTotals().memoryMB]); } catch { /* The browser is closing */ } finally { reading = false; }
  }, 10000);
  const report = await browser.evaluate("run()", { gesture: true });
  clearInterval(sampler);
  console.log(name, report.graphics, "\ndrawn", JSON.stringify(report.drawn), "isolated", report.isolated);
  for (const song of report.songs) {
    console.log(`\n${song.format}${values.fault ? `, fault: ${values.fault}` : ""}${song.error ? ` ${song.error}` : ""}`);
    for (const [key, value] of Object.entries(song)) if (typeof value === "object") console.log("  ", key, JSON.stringify(value));
    if (!song.error) console.log("   ready after", song.readyMs, "ms, hidden", song.hidden, "\n   memory of all processes", JSON.stringify(judgeMemory(samples[song.format] ?? [], seconds)));
  }
} finally { await browser.close(); web.close(); }
