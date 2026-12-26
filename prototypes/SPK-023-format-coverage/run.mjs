// Reads every case and compares it with the documentation, and with YARG if its tool is given.
// Usage: node run.mjs [folder with YARG's ChartDump, and dotnet beside it]
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cases } from "./cases.mjs";
import { ReadError, readSng, readSong } from "./read.mjs";

const show = (notes) => notes.map(({ tick, type, frets }) => `${tick} ${type} ${[...frets].map(([fret, length]) => (length ? `${fret}:${length}` : fret)).join("+")}`).join("; ");
const list = (items, one) => items.map(one).join("; ");
const span = ({ kind, start, end }) => `${kind} ${start}-${end}`;
function actual(files) {
  try {
    const { chart, report } = readSong(files);
    return { chart, report, tracks: Object.fromEntries(chart.tracks.map((t) => [`${t.instrument} ${t.difficulty}`, show(t.notes)])), phraseTracks: Object.fromEntries(chart.tracks.map((t) => [`${t.instrument} ${t.difficulty}`, list(t.phrases, span)])), tempos: list(chart.tempos, (t) => `${t.tick} ${Number(t.bpm.toFixed(3))}`), signs: list(chart.timeSignatures, (t) => `${t.tick} ${t.top}/${t.bottom}`), sections: list(chart.sections, (s) => `${s.tick} ${s.name}`), offset: chart.offsetMs };
  } catch (error) { if (!(error instanceof ReadError)) return { crash: error.stack }; return { error: error.message }; }
}
const problems = [];
const fail = (item, part, expected, got) => problems.push(`${part}: ${item.format}, ${item.feature}\n    expected ${expected}\n    got      ${got}`);
const results = cases.map((item) => ({ item, got: actual(item.files) }));
let right = 0;
for (const { item, got } of results) {
  const { expected } = item, before = problems.length;
  if (expected.error) { if (!expected.error.test(got.error ?? "")) fail(item, "error", expected.error, got.error ?? got.crash ?? "read without an error"); }
  else if (!got.chart) fail(item, "reading", "a chart", got.error ?? got.crash);
  else {
    const wanted = { tracks: expected.tracks ?? { "lead expert": expected.notes }, tempos: "0 120", signs: "0 4/4", sections: "", offset: 0, report: [], ...expected };
    wanted.phraseTracks ??= Object.fromEntries(Object.keys(wanted.tracks).map((name) => [name, expected.phrases ?? ""]));
    const order = (value) => (value && typeof value === "object" && !Array.isArray(value) ? JSON.stringify(Object.entries(value).sort()) : JSON.stringify(value));
    for (const part of ["tracks", "phraseTracks", "tempos", "signs", "sections", "offset", "report"]) if (order(got[part]) !== order(wanted[part])) fail(item, part, order(wanted[part]), order(got[part]));
  }
  if (problems.length === before) right += 1;
}
console.log(`Part 1: ${right} of ${cases.length} cases as documented`);
for (const problem of problems.splice(0)) console.log(`  ${problem}`);

// Part 3: only the parts of ADR-0006, and no name of a format
const allowed = { chart: "offsetMs,resolution,sections,tempos,timeSignatures,tracks", track: "difficulty,instrument,notes,phrases", note: "frets,tick,type", phrase: "end,kind,start" };
const kinds = new Set(["star power", "solo", "trill lane", "tremolo lane", "big ending"]), types = new Set(["strum", "hopo", "tap"]);
let strange = 0;
for (const { got } of results.filter((r) => r.got.chart)) {
  const keys = (value) => Object.keys(value).sort().join();
  if (keys(got.chart) !== allowed.chart) strange += 1;
  for (const t of got.chart.tracks) { if (keys(t) !== allowed.track) strange += 1; for (const n of t.notes) if (keys(n) !== allowed.note || !types.has(n.type)) strange += 1; for (const p of t.phrases) if (keys(p) !== allowed.phrase || !kinds.has(p.kind)) strange += 1; }
}
console.log(`Part 3: ${strange} parts outside the model`);

const tool = process.argv[2];
if (tool) {
  const folder = mkdtempSync(join(tmpdir(), "strumfall-coverage-"));
  const run = (...args) => execFileSync(join(tool, "../dotnet/dotnet"), [join(tool, "ChartDump.dll"), ...args], { env: { ...process.env, DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1" }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 }).toString();
  try {
    const names = { FiveFretGuitar: "lead", FiveFretBass: "bass", FiveFretRhythm: "rhythm", FiveFretCoopGuitar: "coop" }, rawNames = { Guitar: "lead", Bass: "bass", Rhythm: "rhythm", GuitarCoop: "coop" };
    const lanes = { TrillLane: "trill lane", TremoloLane: "tremolo lane", BigRockEnding: "big ending" };
    const same = { yes: 0, decided: [], other: [], tool: 0 };
    cases.forEach((item, i) => {
      const at = join(folder, "in", String(i));
      mkdirSync(at, { recursive: true });
      let files = item.files, ini = null;
      if (item.format === "sng" && !item.expected.error) { const read = readSng(files.get("synthetic.sng")); files = new Map([...read.files].map(([name, get]) => [name, get()])); ini = `[song]\n${Object.entries(read.ini).map(([k, v]) => `${k} = ${v}`).join("\n")}\n`; }
      for (const [name, content] of files) { if (name.includes("/")) continue; writeFileSync(join(at, name), content); }
      if (ini) writeFileSync(join(at, "song.ini"), ini);
    });
    run("--batch", join(folder, "in"), join(folder, "out"));
    results.forEach(({ item, got }, i) => {
      if (item.yarg === "tool") { same.tool += 1; return; }
      const found = [];
      if (item.format === "sng") {
        const path = join(folder, `${i}.sng`);
        writeFileSync(path, item.files.get("synthetic.sng"));
        let theirs; try { theirs = JSON.parse(run("--sng", path)); } catch { theirs = { loaded: false, files: {} }; }
        if (!item.expected.error) {
          const mine = Object.fromEntries([...readSng(item.files.get("synthetic.sng")).files].map(([name, get]) => [name, createHash("sha256").update(get()).digest("hex")]));
          if (JSON.stringify(Object.entries(mine).sort()) !== JSON.stringify(Object.entries(theirs.files).sort())) found.push("files inside differ");
        } else { if (theirs.loaded) found.push("YARG opens it"); if (found.length) same.other.push(`${item.format}, ${item.feature}: ${found}`); else same.yes += 1; return; }
      }
      const file = join(folder, "out", String(i), "yarg-dump.json");
      const theirs = existsSync(file) ? JSON.parse(readFileSync(file)) : null;
      const tracks = Object.fromEntries((theirs?.normalizedTracks ?? []).filter((t) => names[t.instrument]).map((t) => [`${names[t.instrument]} ${t.difficulty}`, t]));
      if (!got.chart || !Object.keys(tracks).length) { if (Boolean(got.chart) !== Boolean(Object.keys(tracks).length)) found.push(got.chart ? "YARG reads nothing" : "YARG reads it"); }
      else {
        const add = (what, mine, other) => { if (mine !== other) found.push(`${what}: ours ${mine || "none"} | YARG ${other || "none"}`); };
        add("tracks", got.chart.tracks.map((t) => `${t.instrument} ${t.difficulty}`).sort().join(), Object.keys(tracks).sort().join());
        for (const track of got.chart.tracks) {
          const id = `${track.instrument} ${track.difficulty}`, other = tracks[id];
          if (!other) continue;
          const source = theirs.tracks.find((t) => rawNames[t.instrument] === track.instrument && t.difficulty === track.difficulty);
          const length = new Map(source.notes.map((n) => [`${n.tick} ${n.rawNote}`, n.length]));
          add(id, show(track.notes), other.notes.map((n) => `${n.tick} ${n.type.toLowerCase()} ${n.frets.map((f) => f % 7).sort((a, b) => a - b).map((f) => { const l = length.get(`${n.tick} ${f}`); return l ? `${f}:${l}` : f; }).join("+")}`).join("; "));
          const marked = (kind) => track.notes.filter(({ tick }) => track.phrases.some((p) => p.kind === kind && tick >= p.start && tick < p.end)).map(({ tick }) => tick).join();
          add(`${id} star power on`, marked("star power"), other.notes.filter((n) => n.isStarPower).map((n) => n.tick).join());
          add(`${id} solo on`, marked("solo"), other.notes.filter((n) => n.isSolo).map((n) => n.tick).join());
          const wide = (p) => `${lanes[p.type] ?? p.type} ${p.tick}-${p.tick + p.length}`;
          add(`${id} lanes`, list(track.phrases.filter((p) => /lane|ending/.test(p.kind)), span), source.phrases.filter((p) => lanes[p.type] || /Lane|Ending/.test(p.type)).map(wide).join("; "));
        }
        add("tempos", got.tempos, theirs.tempos.map((t) => `${t.tick} ${Number(t.beatsPerMinute.toFixed(3))}`).join("; "));
        add("time signatures", got.signs, theirs.timeSignatures.map((t) => `${t.tick} ${t.numerator}/${t.denominator}`).join("; "));
        add("sections", got.sections, theirs.sections.map((s) => `${s.tick} ${s.text}`).join("; "));
      }
      if (!found.length) same.yes += 1;
      else same[item.yarg === "decided" ? "decided" : "other"].push(`${item.format}, ${item.feature}\n      ${found.join("\n      ")}`);
    });
    console.log(`Part 2: ${same.yes} the same as YARG, ${same.decided.length} different as decided, ${same.other.length} other differences, ${same.tool} not comparable`);
    for (const line of same.other) console.log(`  ${line}`);
    console.log("  Decided:"); for (const line of same.decided) console.log(`  ${line}`);
  } finally { rmSync(folder, { recursive: true, force: true }); }
}
