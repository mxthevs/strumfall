// Takes a synthetic library through its life in a Windows browser. Usage: node run.mjs edge|firefox [small|big] [restarts]
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "../shared/serve.mjs";
import { openBrowser, powershell, toWindows } from "../shared/windows-browser.mjs";

// The optional second word runs one part alone
const [, , name, only] = process.argv, edge = name === "edge";
const windowsTemp = execFileSync("wslpath", ["-u", powershell("[IO.Path]::GetTempPath()")]).toString().trim();
// Chromium does not remember folders inside AppData, where the temporary folder is
const home = execFileSync("wslpath", ["-u", powershell("$env:USERPROFILE")]).toString().trim();
const work = mkdtempSync(join(tmpdir(), "strumfall-library-")), disk = mkdtempSync(`${home}/strumfall-library-`), protectedDisk = mkdtempSync(`${windowsTemp}/strumfall-library-`);
const sorted = (object) => JSON.stringify(Object.entries(object ?? {}).sort());
let failures = 0, browser, profile;
const profiles = new Set(), began = Date.now();
const check = (what, good, detail = "") => { if (!good) failures += 1; console.log(`${good ? "ok  " : "FAIL"} ${what}${detail ? `: ${detail}` : ""} (${((Date.now() - began) / 1000).toFixed(0)} s)`); };
const web = await serve(0);
const url = `http://localhost:${web.address().port}/SPK-024-library-life-cycle/`;
const open = async (keep) => { browser = await openBrowser(name, { headless: true, timeoutMs: 100000, profile, keepProfile: keep }); profile = browser.profile; profiles.add(profile); await browser.navigate(url); await ready(); };
const ready = () => browser.evaluate("window.listed ? null : new Promise((done) => document.addEventListener('ready', () => done(null), { once: true }))");
function make(kind, songs) {
  execFileSync(process.execPath, ["make-library.mjs", join(work, kind), songs], { cwd: import.meta.dirname });
  if (kind === "small") { copySmall(); return JSON.parse(readFileSync(join(work, kind, "expected.json"))); }
  // tar on both sides writes to the Windows disk quickly, but Windows' tar cannot read names in every script
  execFileSync("tar", ["--format=pax", "-cf", join(disk, `${kind}.tar`), "-C", work, kind]);
  execFileSync("/mnt/c/Windows/System32/tar.exe", ["-xf", `${kind}.tar`], { cwd: disk });
  return JSON.parse(readFileSync(join(work, kind, "expected.json")));
}
const copySmall = () => execFileSync("cp", ["-a", join(work, "small"), disk]);
const root = (kind, state) => join(disk, kind, state, "Synthetic Library");
async function select(folder, { held = false } = {}) {
  await browser.evaluate(`(window.hold = ${held}, document.querySelector("#folder").value = "", null)`);
  if (edge) {
    const { root: page } = await browser.send("DOM.getDocument");
    const { nodeId } = await browser.send("DOM.querySelector", { nodeId: page.nodeId, selector: "#folder" });
    await browser.send("DOM.setFileInputFiles", { nodeId, files: [toWindows(folder)] });
  } else {
    // Firefox cannot choose a folder under automation, so every file is named, and the page is told the paths
    const paths = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(folder.length + 1)).sort();
    const base = toWindows(folder);
    await browser.evaluate(`(window.paths = ${JSON.stringify(paths)}, Object.assign(document.querySelector("#folder"), { webkitdirectory: false, multiple: true }), null)`);
    const { result } = await browser.send("script.evaluate", { expression: "document.querySelector('#folder')", target: { context: browser.context }, awaitPromise: false });
    await browser.send("input.setFiles", { context: browser.context, element: { sharedId: result.sharedId }, files: paths.map((path) => `${base}\\${path.replaceAll("/", "\\")}`) });
  }
  return answer();
}
const answer = () => browser.evaluate(`(async () => {
  for (let i = 0; !window.result; i += 1) { if (i > 500) throw new Error("The page received nothing"); await new Promise((r) => setTimeout(r, 20)); }
  const r = await Promise.race([window.result, new Promise((r) => setTimeout(r, 60000, { error: "No answer within a minute" }))]);
  window.result = null;
  return r;
})()`);
async function drop(folder) {
  const { x, y } = await browser.evaluate("(({ x, y }) => ({ x: x + 5, y: y + 5 }))(document.querySelector('#drop').getBoundingClientRect())");
  for (const type of ["dragEnter", "dragOver", "drop"]) await browser.send("Input.dispatchDragEvent", { type, x, y, data: { items: [], files: [toWindows(folder)], dragOperationsMask: 1 } });
  return answer();
}
const library = () => browser.evaluate("window.library()");
const keeps = (known, now) => known.every((song) => now.some((other) => other.id === song.id));
try {
  if (only !== "big") {
  const small = make("small", "200");
  const judge = (label, result, wanted) => {
    check(`${label}: every change recognized`, sorted(result.report?.happened) === sorted(wanted.happened), result.error ?? "");
    if (sorted(result.report?.happened) !== sorted(wanted.happened)) console.log(JSON.stringify(result.report?.happened), "\nexpected", JSON.stringify(wanted.happened));
  };
  await open(true);
  const first = await select(root("small", "first"));
  check("form: first import", first.report?.happened.added?.length === 203 && !first.report.problems.length, first.error ?? `${first.files} files`);
  const same = await select(root("small", "first"));
  check("form: same folder again opens nothing", same.report?.opened.length === 0 && sorted(same.report.happened) === "[]", same.error ?? "");
  const known = await library();
  for (const stop of ["reading", "writing"]) {
    await browser.evaluate(`(window.stopAt = "${stop}", null)`);
    const stopped = await select(root("small", "second"));
    const now = await library();
    await browser.evaluate("(window.stopAt = null, null)");
    // Stopping during writing may land on either side of the end, but never between
    const whole = JSON.stringify(now) === JSON.stringify(known) || (stop === "writing" && keeps(known, now) && now.length === known.length + small.happened.added.length);
    check(`stopped while ${stop}: the library is whole`, stopped.stopped === stop && whole, JSON.stringify(now) === JSON.stringify(known) ? "old state" : `new state, ${now.length} songs`);
    if (stop === "writing" && JSON.stringify(now) !== JSON.stringify(known)) await select(root("small", "first"));
  }
  const base = await library();
  const second = await select(root("small", "second"));
  if (base.length === 203) {
    judge("form", second, small);
    check("form: only the right files are opened", JSON.stringify(second.report.opened) === JSON.stringify(small.opened), `${second.report.opened.length} of ${second.files} files`);
    check("form: every problem is explained", JSON.stringify(second.report.problems.map((p) => p.path).sort()) === JSON.stringify(Object.keys(small.problems).sort()) && second.report.problems.every((p) => new RegExp(small.problems[p.path]).test(p.message)));
    check("form: no song is lost", keeps(base, await library()));
  } else check("form: second state", false, "the store was already changed by the stopped import");
  // A file that disappears between choosing and reading
  const held = await select(root("small", "first"), { held: true });
  const victim = join(root("small", "first"), "Pack 000/Synthetic Song 00003/notes.chart");
  const saved = readFileSync(victim);
  unlinkSync(victim);
  const vanished = await browser.evaluate("window.importSelected(document.querySelector('#folder').files, window.paths)");
  const lost = (await library()).find((s) => s.path === "Pack 000/Synthetic Song 00003");
  check("a file that vanished: the song stays, with a message", held.held > 0 && lost?.status === "unavailable" && vanished.report.problems.some((p) => /could not be opened/.test(p.message)), JSON.stringify(vanished.report?.problems));
  void saved;

  if (edge) {
    rmSync(join(disk, "small"), { recursive: true }); copySmall();
    await browser.close(); profile = undefined; await open(true);
    execFileSync("cp", ["-a", join(work, "small", "first"), protectedDisk]);
    const guarded = await drop(join(protectedDisk, "first", "Synthetic Library"));
    const remembered = await browser.evaluate("Promise.race([window.remembered.catch((e) => e.name), new Promise((r) => setTimeout(r, 1500, 'no answer'))])");
    check("drop from AppData: imported, though the folder is not remembered", guarded.report?.happened.added?.length === 203 && remembered !== true, String(remembered));
    await browser.close(); profile = undefined; await open(true);
    const live = join(disk, "live", "Synthetic Library");
    renameSync(join(disk, "small", "first"), join(disk, "live"));
    const dropped = await drop(live);
    check("drop: first import", dropped.report?.happened.added?.length === 203, dropped.error ?? "");
    check("drop: the folder is remembered", await browser.evaluate("window.remembered"));
    const start = await library();
    const quiet = await browser.evaluate("window.importRemembered()");
    check("remembered: nothing changed, nothing opened", quiet.report.opened.length === 0 && sorted(quiet.report.happened) === "[]");
    renameSync(join(disk, "live"), join(disk, "old")); renameSync(join(disk, "small", "second"), join(disk, "live"));
    const hidden = await browser.evaluate("window.importRemembered()");
    judge("remembered", hidden, small.hidden);
    const after = await library(), incomplete = after.filter((s) => s.status === "incomplete");
    check("remembered: new songs are incomplete, without rules, with a message", incomplete.length === small.hidden.happened.incomplete.length && incomplete.every((s) => s.rules === null && /Add the folder again/.test(s.problem)), `${incomplete.length} songs`);
    check("remembered: no song is lost", keeps(start, after));
    const again = await drop(live), complete = await library();
    check("drop again: nothing is incomplete, nothing lost", complete.every((s) => s.status !== "incomplete") && keeps(after, complete), again.error ?? "");
    renameSync(join(disk, "live"), join(disk, "elsewhere"));
    const moved = await browser.evaluate("window.importRemembered()"), all = await library();
    check("remembered folder is gone: message, and all songs stay", /moved or deleted/.test(moved.report?.problems[0]?.message) && keeps(complete, all) && all.every((s) => s.status === "unavailable"));
    renameSync(join(disk, "elsewhere"), join(disk, "live"));
    const back = await browser.evaluate("window.importRemembered()"), states = (list) => JSON.stringify(list.map((s) => [s.id, s.status]).sort());
    check("remembered folder is back: every song as before", states(await library()) === states(complete), `${back.report.opened.length} files opened`);
  }
  await browser.close(); profile = undefined;
  }

  if (only !== "small") {
  const big = make("big", "5000");
  console.log(`5,000 songs written after ${((Date.now() - began) / 1000).toFixed(0)} s`);
  await open(true);
  const imported = edge ? await drop(root("big", "first")) : await select(root("big", "first"));
  check("5,000 songs imported", imported.report?.happened.added?.length === 5000, imported.error ?? JSON.stringify({ walked: imported.walked, ...imported.ms }));
  const unchanged = await select(root("big", "first"));
  check("5,000 songs, same folder: nothing opened", unchanged.report?.opened.length === 0, JSON.stringify(unchanged.ms));
  const times = [];
  const restarts = Number(process.argv[4] ?? 5), before = [];
  for (let i = 0; i < restarts; i += 1) { await browser.close(); await open(true); const listed = await browser.evaluate("window.listed"); before.push(listed.script); times.push(listed.count === 5000 ? listed.ms : Infinity); }
  check("listed after a restart in under 1,000 ms, every time", times.every((ms) => ms < 1000), `${times.join(", ")} ms; before the script ran: ${before.join(", ")} ms`);
  const three = await select(root("big", "second"));
  check("5,000 songs, three changed: only theirs opened", JSON.stringify(three.report?.opened) === JSON.stringify(big.opened), `${three.report?.opened.length} files, ${JSON.stringify(three.ms)}`);
  }
} catch (error) { failures += 1; console.log(`FAIL ${error.stack}`); } finally {
  await browser?.close().catch(() => {});
  web.close();
  for (const path of [work, disk, protectedDisk, ...profiles]) rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
console.log(`${name}: ${failures} failed`);
process.exitCode = failures ? 1 : 0;
