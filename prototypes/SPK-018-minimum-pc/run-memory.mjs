// Plays several songs in one hidden page and reads the memory of all browser processes. Frame rates here are no measurements.
// Usage: node run-memory.mjs edge|firefox|linux-chromium|linux-firefox [--songs vorbis,opus,vorbis,opus] [--seconds 300] [--fault leak] [--keep] [--cache]
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import { serve } from "../shared/serve.mjs";
import { openBrowser } from "../shared/windows-browser.mjs";
import { judgeMemory } from "./game/verdict.mjs";

const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { songs: { type: "string", default: "vorbis,opus,vorbis,opus" }, seconds: { type: "string", default: "300" }, fault: { type: "string" }, keep: { type: "boolean" }, cache: { type: "boolean" } } });
const seconds = Number(values.seconds), songs = values.songs.split(",");
const limitMs = ((seconds + 30) * songs.length + 90) * 1000;

// Linux: the proportional share of each process, so that shared memory counts once
function linuxMemory(root) {
  const parents = new Map(readdirSync("/proc").filter((entry) => /^\d+$/.test(entry)).flatMap((id) => { try { return [[Number(id), Number(readFileSync(`/proc/${id}/stat`, "utf8").split(") ").at(-1).split(" ")[1])]]; } catch { return []; } }));
  const family = new Set([root]);
  for (let grew = true; grew;) { grew = false; for (const [id, parent] of parents) if (family.has(parent) && !family.has(id)) { family.add(id); grew = true; } }
  let total = 0;
  for (const id of family) { try { total += Number(readFileSync(`/proc/${id}/smaps_rollup`, "utf8").match(/^Pss:\s+(\d+)/m)[1]) / 1000; } catch (error) { if (!["ENOENT", "ESRCH"].includes(error.code)) throw error; } }
  return Math.round(total);
}
async function openLinux(kind) {
  const playwright = createRequire(new URL("../SPK-025-tool-skeleton/package.json", import.meta.url))("playwright");
  const server = await playwright[kind].launchServer({ args: kind === "chromium" ? ["--autoplay-policy=no-user-gesture-required"] : [], firefoxUserPrefs: { "media.autoplay.default": 0 } });
  const browser = await playwright[kind].connect(server.wsEndpoint());
  const page = await browser.newPage();
  return { navigate: (url) => page.goto(url), evaluate: (code) => page.evaluate(code), memory: () => linuxMemory(server.process().pid), close: async () => { await browser.close(); await server.close(); } };
}
async function openWindows() {
  const browser = await openBrowser(name, { headless: true, timeoutMs: limitMs });
  return { navigate: browser.navigate, evaluate: (code) => browser.evaluate(code, { gesture: true }), memory: () => browser.processTotals().memoryMB, close: browser.close };
}

const web = await serve();
const linux = name.startsWith("linux-");
const browser = linux ? await openLinux(name.slice(6)) : await openWindows();
try {
  // On Linux here, the processor draws, so a tiny size leaves it time
  await browser.navigate(`http://localhost:${web.address().port}/SPK-018-minimum-pc/game/?${new URLSearchParams({ seconds, volume: 0.0005, label: "memory-", width: linux ? 1280 : 1920, height: linux ? 180 : 1080, format: values.songs, ...(values.fault && { fault: values.fault }), ...(values.keep && { keep: 1 }), ...(values.cache && { cache: 1 }) })}`);
  for (let i = 0; i < 100 && !(await browser.evaluate("typeof run === 'function'")); i += 1) await new Promise((done) => setTimeout(done, 100));
  const samples = songs.map(() => []);
  let reading = false;
  const sampler = setInterval(async () => {
    if (reading) return;
    reading = true;
    try { const now = await browser.evaluate("globalThis.playing ?? null"); if (now) samples[now.song].push([now.second, browser.memory()]); } catch (error) { console.error(`No reading: ${error.message}`); } finally { reading = false; }
  }, 10000);
  const report = await browser.evaluate("run()");
  clearInterval(sampler);
  const lines = report.songs.map((song, i) => ({ song: i + 1, format: song.format, error: song.error, readings: samples[i].length, ...judgeMemory(samples[i], seconds), fps: song.frames?.fps, latePieces: song.sound?.latePieces, missingSamples: song.sound?.missingSamples }));
  console.log(`${name}${values.keep ? ", ports left open" : ""}${values.cache ? ", files loaded once" : ""}${values.fault ? `, fault: ${values.fault}` : ""}`);
  if (seconds >= 180) for (const line of lines) console.log("  ", JSON.stringify(line));
  else console.log("  last reading of each song, MB:", samples.map((list) => list.at(-1)?.[1]).join(" "));
  mkdirSync(new URL("results/", import.meta.url), { recursive: true });
  writeFileSync(new URL(`results/memory-${name}${values.keep ? "-keep" : ""}${values.cache ? "-cache" : ""}${values.fault ? `-${values.fault}` : ""}-${seconds}.json`, import.meta.url), JSON.stringify({ lines, samples }));
} finally { await browser.close(); web.close(); }
