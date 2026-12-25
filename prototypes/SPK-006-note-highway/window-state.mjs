// Records an empty page's frame rate while the window is minimized, in the background, and in focus.
// Usage: node window-state.mjs edge|firefox
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { openBrowser, toWindows } from "../shared/windows-browser.mjs";

const web = createServer((request, response) => { response.setHeader("content-type", "text/html"); response.end("<!doctype html><title>Window state</title><canvas width=1920 height=1080 style='width:100%'></canvas>"); });
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const browser = await openBrowser(process.argv[2], { timeoutMs: 58000 });
const samples = [];
let watcher;
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  await browser.evaluate(`(() => { window.frames = []; const gl = document.querySelector("canvas").getContext("webgl2"); const draw = (now) => { frames.push(performance.timeOrigin + now); gl.clearColor(0, 0, 0.2 + 0.1 * Math.sin(now / 300), 1); gl.clear(gl.COLOR_BUFFER_BIT); requestAnimationFrame(draw); }; requestAnimationFrame(draw); })()`);
  watcher = spawn("/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", toWindows(fileURLToPath(new URL("window-state.ps1", import.meta.url))), "-Profile", browser.profileName], { cwd: "/mnt/c", stdio: ["pipe", "pipe", "inherit"] });
  createInterface({ input: watcher.stdout }).on("line", (line) => { const [at, minimized, focused, idle] = line.trim().split(" ").map(Number); samples.push({ at, minimized, focused, idle }); });
  for (let tries = 0; !samples.length; tries += 1) { if (tries > 100) throw new Error("The window watcher sent nothing"); await sleep(100); }
  const phases = [];
  for (const [phase, command, seconds] of [["as opened", null, 6], ["minimized", "minimize", 4], ["background", "show", 7], ["focused", "focus", 7], ["background again", "minimize", 0], ["background again", "show", 6]]) {
    if (command) watcher.stdin.write(`${command}\n`);
    await sleep(1000);
    const from = Date.now();
    await sleep(seconds * 1000);
    if (seconds) phases.push({ phase, from, to: Date.now(), page: await browser.evaluate("document.visibilityState") });
  }
  const frames = await browser.evaluate("frames");
  for (const { phase, from, to, page } of phases) {
    const seen = samples.filter(({ at }) => at >= from && at < to);
    const rates = [];
    for (let at = from; at + 500 <= to; at += 500) rates.push(frames.filter((frame) => frame >= at && frame < at + 500).length * 2);
    console.log(browser.name, "|", phase, "| page", page, "| minimized", seen.filter((s) => s.minimized).length, "focused", seen.filter((s) => s.focused).length, "of", seen.length, "| person active", seen.filter((s) => s.idle < 500).length, "| FPS per half second", rates.join(" "));
  }
} finally {
  watcher?.stdin.end();
  await browser.close();
  web.close();
}
