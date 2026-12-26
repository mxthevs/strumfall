// Runs both states through the rules without a browser. Usage: node --test library.test.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { importFolder } from "./library.mjs";

const root = join(mkdtempSync(join(tmpdir(), "strumfall-library-")), "data");
execFileSync(process.execPath, [new URL("make-library.mjs", import.meta.url).pathname, root]);
after(() => rmSync(join(root, ".."), { recursive: true }));
const expected = JSON.parse(readFileSync(join(root, "expected.json")));
const list = (state, hidden) => readdirSync(join(root, state, "Synthetic Library"), { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !(hidden && e.name === "song.ini")).map((e) => { const full = join(e.parentPath, e.name), { size, mtimeMs } = statSync(full); return { path: full.slice(join(root, state, "Synthetic Library").length + 1), size, modified: mtimeMs, bytes: async () => readFileSync(full) }; });
const start = async () => (await importFolder({ files: list("first"), known: [] })).songs;
const sorted = (object) => Object.fromEntries(Object.entries(object).sort());

test("the first import finds everything", async () => { const songs = await start(); assert.equal(songs.length, 203); assert.ok(songs.every((s) => s.status === "ready")); });
test("nothing changed: nothing is opened", async () => { const { report } = await importFolder({ files: list("first"), known: await start() }); assert.deepEqual(report, { happened: {}, problems: [], opened: [] }); });
test("files of the operating system change nothing", async () => {
  const known = await start(), extra = ["Pack 000/Synthetic Song 00007/.DS_Store", "Pack 000/Synthetic Song 00007/._song.ogg", "Pack 000/Synthetic Song 00007/Thumbs.db", ".DS_Store"].map((path) => ({ path, size: 1, modified: 1, bytes: async () => new Uint8Array(1) }));
  const { report } = await importFolder({ files: [...list("first"), ...extra], known });
  assert.deepEqual(report, { happened: {}, problems: [], opened: [] });
});
test("every change is recognized", async () => {
  const known = await start(), { songs, report } = await importFolder({ files: list("second"), known });
  assert.deepEqual(sorted(report.happened), sorted(expected.happened));
  assert.deepEqual(report.opened, expected.opened);
  assert.deepEqual(report.problems.map((p) => p.path).sort(), Object.keys(expected.problems).sort());
  for (const { path, message } of report.problems) assert.match(message, new RegExp(expected.problems[path]));
  assert.ok(known.every((song) => songs.some((other) => other.id === song.id)));
  const again = await importFolder({ files: list("second"), known: songs });
  assert.deepEqual(again.report.opened, []);
  const back = await importFolder({ files: list("first"), known: songs });
  assert.deepEqual(back.report.happened.returned, expected.happened.unavailable);
});
test("hidden settings make new songs incomplete", async () => {
  const known = await start(), { songs, report } = await importFolder({ files: list("second", true), known, iniHidden: true });
  assert.deepEqual(sorted(report.happened), sorted(expected.hidden.happened));
  assert.ok(songs.filter((s) => s.status === "incomplete").every((s) => s.rules === null));
  const { songs: complete } = await importFolder({ files: list("second"), known: songs });
  assert.ok(complete.every((s) => s.status !== "incomplete"));
});
test("a file that cannot be opened keeps the known song", async () => {
  const known = await start();
  const files = list("second").map((f) => (f.path.startsWith("Pack 000/Synthetic Song 00003/") ? { ...f, bytes: async () => { throw new DOMException("x", "NotReadableError"); } } : f));
  const { songs, report } = await importFolder({ files, known });
  const song = songs.find((s) => s.path === "Pack 000/Synthetic Song 00003");
  assert.equal(song.status, "unavailable"); assert.deepEqual(song.rules, known.find((s) => s.id === song.id).rules);
  assert.ok(report.problems.some((p) => p.path === song.path && /could not be opened/.test(p.message)));
  const later = await importFolder({ files: list("second"), known: songs });
  assert.equal(later.songs.find((s) => s.id === song.id).status, "ready");
});
