// Measures the library and the song list of the game with 5,000 synthetic songs in the installed Edge and Firefox
// (SPEC-007, AC-15, and SPEC-008, AC-12).
// Build the game first. Usage: node windows-library-check.mjs [edge|firefox] [restarts, default 5]
// For Edge and Firefox together, it takes about two minutes, because they must not disturb each other
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { serve } from "../../scripts/serve.mjs";
import { openBrowser, powershell, toWindows } from "./windows-browser.mjs";

const songs = 5000;
const browsers = process.argv[2] ? [process.argv[2]] : ["edge", "firefox"];
const restarts = Number(process.argv[3] ?? 5);
const NAME = "Synthetic Library";
const FILES = ["album.png", "notes.chart", "song.ini", "song.ogg"];

const chartOf = (n) => {
  const notes = Array.from({ length: 1000 }, (_, i) => `  ${i * 48} = N ${(i + n) % 5} 0`).join("\n");
  const sync = "[SyncTrack]\n{\n  0 = TS 4\n  0 = B 120000\n}";
  const events = `[Events]\n{\n  0 = E "section Synthetic ${n}"\n}`;
  return `[Song]\n{\n  Resolution = 192\n}\n${sync}\n${events}\n[ExpertSingle]\n{\n${notes}\n}\n`;
};
const folderOf = (n) => `Pack ${Math.floor(n / 100)}/Synthetic Song ${n}`;

/** An album picture of a usual size, with a soft pattern of its own color. */
function pictureOf(n) {
  const size = 500;
  const rows = Buffer.alloc((size * 3 + 1) * size); // Each row begins with the kind of its filter, which is none
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const at = y * (size * 3 + 1) + 1 + x * 3;
      rows[at + (n % 3)] = (x + y) >> 2;
      rows[at + ((n + 1) % 3)] = (x ^ y) >> 2;
    }
  }
  const chunk = (kind, data) => {
    const body = Buffer.concat([Buffer.from(kind, "latin1"), data]);
    const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const head = Buffer.from([0, 0, size >> 8, size & 255, 0, 0, size >> 8, size & 255, 8, 2, 0, 0, 0]);
  const start = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([start, chunk("IHDR", head), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}

/** Writes the songs on the Windows disk. tar on both sides is much faster than file by file. */
function makeLibrary(disk) {
  const work = mkdtempSync(join(tmpdir(), "strumfall-library-"));
  const sound = new Uint8Array(4000);
  const pictures = Array.from({ length: 3 }, (_, n) => pictureOf(n));
  for (let n = 0; n < songs; n += 1) {
    const folder = join(work, NAME, folderOf(n));
    mkdirSync(folder, { recursive: true });
    // Mixed, so that each order of the song list is another one
    const artist = `Test Fixture ${(n * 7919) % songs}`;
    const ini = `[song]\nname = Synthetic Song ${n}\nartist = ${artist}\nyear = ${1950 + (n % 70)}\n`;
    for (const [i, content] of [pictures[n % 3], chartOf(n), ini, sound].entries()) {
      writeFileSync(join(folder, FILES[i]), content);
    }
  }
  execFileSync("tar", ["-cf", join(disk, "songs.tar"), "-C", work, NAME]);
  execFileSync("/mnt/c/Windows/System32/tar.exe", ["-xf", "songs.tar"], { cwd: disk });
  rmSync(work, { recursive: true });
}

/** Runs in the page before the game. A pause is a time in which the page could do nothing else. */
function watchPage() {
  const watch = { start: 0, pauses: [], listed: null };
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (now - last > 30) watch.pauses.push([Math.round(now - last), Math.round(now - watch.start)]);
    last = now;
    const isListed = [...document.querySelectorAll("h2")].some((title) => title.textContent.startsWith("Songs ("));
    if (isListed) watch.listed ??= Math.round(now);
  }, 4);
  globalThis.watch = watch;
}

async function open(name, url, profile) {
  const browser = await openBrowser(name, { headless: true, timeoutMs: 150_000, profile, keepProfile: true });
  const source = `(${watchPage})()`;
  if (name === "edge") {
    await browser.send("Page.enable");
    await browser.send("Page.addScriptToEvaluateOnNewDocument", { source });
  } else await browser.send("script.addPreloadScript", { functionDeclaration: String(watchPage) });
  await browser.navigate(`${url}/library`);
  return browser;
}

const waitForSongs = `(async () => {
  const listed = () => Number(document.querySelector(".library-songs h2")?.textContent.match(/\\d+/)?.[0] ?? 0);
  while (listed() < ${songs}) await new Promise((done) => setTimeout(done, 10));
  return { listed: watch.listed, rows: listed() };
})()`;

/** From the press of a key to the next picture that shows its result, for the song list (SPEC-008, AC-12). */
const measureList = `(async () => {
  const status = () => document.querySelector(".hints [role=status]")?.textContent ?? "";
  while (!status().includes("of ${songs}")) await new Promise((done) => setTimeout(done, 10));
  await new Promise((done) => setTimeout(done, 500));
  const list = document.querySelector("[role=listbox]");
  const field = document.querySelector("input[type=search]");
  const press = (key) => list.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const type = (text) => {
    field.value = text;
    field.dispatchEvent(new InputEvent("input", { bubbles: true }));
  };
  const time = async (act) => {
    const before = document.querySelector(".moving-rows").textContent + status();
    const start = performance.now();
    act();
    while (document.querySelector(".moving-rows")?.textContent + status() === before) {
      if (performance.now() - start > 3000) return "nothing happened";
      await new Promise((done) => setTimeout(done));
    }
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    return Math.round(performance.now() - start);
  };
  const several = async (acts) => {
    const times = [];
    for (const act of acts) {
      times.push(await time(act));
      await new Promise((done) => setTimeout(done, 400)); // The list still glides after a change
    }
    return times;
  };
  // The time includes opening the list of names
  const sort = (name) => async () => {
    document.querySelector(".song-options .choice-value").click();
    let names = [];
    while (!names.length) {
      await new Promise((done) => setTimeout(done));
      names = [...document.querySelectorAll(".choice-list [role=option]")];
    }
    names.find((each) => each.textContent === name).click();
  };
  return {
    keys: await several(["ArrowDown", "PageDown", "ArrowRight", "Home", "End"].map((key) => () => press(key))),
    search: await several(["4", "49", "499", ""].map((text) => () => type(text))),
    order: await several([sort("Year"), sort("Artist"), sort("Title")]),
  };
})()`;

/** Without loading the page again. */
const goToSongs = `(async () => {
  const press = async (name) => {
    const find = () => [...document.querySelectorAll("button")].find((each) => each.textContent.trim() === name);
    while (!find()) await new Promise((done) => setTimeout(done, 10));
    find().click();
  };
  await press("Back");
  await press("Songs");
  while (!document.querySelector("[role=listbox]")) await new Promise((done) => setTimeout(done, 10));
  return null;
})()`;

/**
 * How even the pictures come while the list moves (SPEC-008, AC-12): with a key held down, with the wheel, and with a stop
 * at every song that is long enough for its picture to appear, also behind the details.
 */
const measureFrames = `(async () => {
  const list = document.querySelector("[role=listbox]");
  const press = (key) => list.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const turn = () => list.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
  const record = async (act, every, ms) => {
    const gaps = [];
    const begin = performance.now();
    let last = await new Promise((done) => requestAnimationFrame(done));
    let next = 0;
    while (performance.now() - begin < ms) {
      if (performance.now() - begin >= next) {
        act?.();
        next += every;
      }
      const now = await new Promise((done) => requestAnimationFrame(done));
      gaps.push(now - last);
      last = now;
    }
    const sorted = gaps.toSorted((a, b) => a - b);
    const at = (share) => Number(sorted[Math.floor((sorted.length - 1) * share)].toFixed(1));
    return { perSecond: Math.round((gaps.length * 1000) / ms), median: at(0.5), p99: at(0.99), longest: at(1), above17: gaps.filter((gap) => gap > 17.5).length };
  };
  press("Home");
  await new Promise((done) => setTimeout(done, 1000));
  return {
    resting: await record(null, 0, 3000),
    key: await record(() => press("ArrowDown"), 33, 6000),
    wheel: await record(turn, 50, 6000),
    stops: await record(() => press("ArrowDown"), 400, 6000),
    pictures: Boolean(document.querySelector("img.cover")) && Boolean(document.querySelector(".backdrop canvas")),
  };
})()`;

/** Starts the clock, and gives the line with the result of the game. */
const startClock = `(watch.pauses = [], watch.start = performance.now(), watch.steps = {}, (async () => {
  const status = () => [...document.querySelectorAll("[aria-live]")].map((line) => line.textContent).join(" ");
  while (/Done\\./.test(status())) await new Promise((done) => setTimeout(done, 4));
  while (!/Done\\./.test(status())) {
    const step = status().trim();
    if (step) watch.steps[step] ??= Math.round(performance.now() - watch.start);
    await new Promise((done) => setTimeout(done, 4));
  }
  const ms = Math.round(performance.now() - watch.start);
  watch.result = { ms, steps: watch.steps, says: status().trim() };
})(), null)`;
const result = `(async () => {
  while (!watch.result) await new Promise((done) => setTimeout(done, 20));
  await new Promise((done) => setTimeout(done, 500)); // The list may still be growing
  const longestPauses = watch.pauses.sort(([a], [b]) => b - a).slice(0, 4).map(([ms, end]) => ms + " ms until " + end);
  const result = { ...watch.result, longestPauses };
  watch.result = null;
  return result;
})()`;

async function drop(browser, folder) {
  await browser.evaluate(startClock);
  const data = { items: [], files: [toWindows(folder)], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"]) {
    await browser.send("Input.dispatchDragEvent", { type, x: 200, y: 200, data });
  }
  return browser.evaluate(result);
}

/** Firefox cannot choose a folder under automation, so every file is named, and the page is told its path. */
async function choose(browser, folder) {
  const paths = Array.from({ length: songs }, (_, n) => FILES.map((file) => `${folderOf(n)}/${file}`)).flat();
  await browser.evaluate(`(() => {
    const input = document.querySelector("input[type=file]");
    input.webkitdirectory = false;
    const paths = Array.from({ length: ${songs} }, (_, n) => ${JSON.stringify(FILES)}.map((file) =>
      "${NAME}/Pack " + Math.floor(n / 100) + "/Synthetic Song " + n + "/" + file)).flat();
    input.addEventListener("change", () => {
      [...input.files].forEach((file, i) => Object.defineProperty(file, "webkitRelativePath", { value: paths[i] }));
      watch.start = performance.now();
      watch.pauses = [];
    }, { capture: true, once: true });
    return null;
  })()`);
  await browser.evaluate(startClock);
  const { result: input } = await browser.send("script.evaluate", {
    expression: "document.querySelector('input[type=file]')",
    target: { context: browser.context },
    awaitPromise: false,
  });
  const base = toWindows(folder);
  const files = paths.map((path) => `${base}\\${path.replaceAll("/", "\\")}`);
  const element = { sharedId: input.sharedId };
  await browser.send("input.setFiles", { context: browser.context, element, files });
  return browser.evaluate(result);
}

const add = { edge: drop, firefox: choose };

async function measure(name, url, folder) {
  let browser = await open(name, url);
  const { profile } = browser;
  try {
    console.log(`\n${name}`);
    console.log("import:", JSON.stringify(await add[name](browser, folder)));
    console.log("the same folder again:", JSON.stringify(await add[name](browser, folder)));
    // In the same session, because the folder can be opened now, and its pictures are part of the work
    await browser.evaluate(goToSongs);
    console.log("frames of the song list, in ms:", JSON.stringify(await browser.evaluate(measureFrames)));
    const times = [];
    for (let i = 0; i < restarts; i += 1) {
      await browser.close();
      browser = await open(name, url, profile);
      const { listed, rows } = await browser.evaluate(waitForSongs);
      times.push(rows === songs ? listed : `${rows} songs after ${listed}`);
    }
    console.log(`listed after a restart, in ms: ${times.join(", ")}`);
    await browser.navigate(`${url}/songs`);
    console.log("song list, in ms:", JSON.stringify(await browser.evaluate(measureList)));
  } finally {
    await browser.close();
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  }
}

// Chromium does not remember folders inside AppData, where the temporary folder is
const home = execFileSync("wslpath", ["-u", powershell("$env:USERPROFILE")])
  .toString()
  .trim();
const disk = mkdtempSync(`${home}/strumfall-library-`);
const server = await serve();
try {
  makeLibrary(disk);
  for (const name of browsers) await measure(name, server.url, join(disk, NAME));
} finally {
  server.close();
  rmSync(disk, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
