// Plays a dense song in the real game with a made-up player, and judges the diagnostic report (SPEC-001, AC-25, AC-26). A
// person or scripts/windows-picture-check.mjs presses Start. A private hosted copy brings it to computers without our
// server, and saves the result beside the page. Options in the address: seconds=20, busy=30 for extra work, in
// milliseconds, in every frame, and part=2000 for shorter parts of a saved result.

import { repeatMp3, repeatOpus } from "../../tests/audio/long-files";
import mp3Url from "../../tests/fixtures/audio/bass.mp3?url";
import opusUrl from "../../tests/fixtures/audio/guitar.opus?url";
import { makeDenseSong, STEMS as stems } from "../../tests/pages/playing/dense-song";
import { installPlayer, type PlayerWindow, type Script } from "../../tests/smoke/scripted-player";
import { judgeReport, type Kind } from "./judge-report";
import { recordClock } from "./record-clock";

type Database = { doc: (path: string) => { set: (value: object) => Promise<unknown> } };
type Host = { use?: (name: string) => Promise<Database | null> };

const query = new URLSearchParams(location.search);
const busy = Number(query.get("busy") ?? 0);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
function element<T extends HTMLElement>(id: string, kind: new () => T) {
  const found = document.getElementById(id);
  if (!(found instanceof kind)) throw new Error(`The page has no ${id}`);
  return found;
}
const length = element("length", HTMLSelectElement);
const resolution = element("resolution", HTMLSelectElement);
const rate = element("rate", HTMLSelectElement);
const disturb = element("disturb", HTMLInputElement);
const full = element("full", HTMLButtonElement);
const start = element("start", HTMLButtonElement);
const record = element("record", HTMLButtonElement);
const state = element("state", HTMLElement);
const result = element("result", HTMLElement);
const copy = element("copy", HTMLButtonElement);

/** The page of the game appears bit by bit. */
async function find<T extends HTMLElement>(kind: new () => T, selector: string, name?: string) {
  for (;;) {
    for (const each of document.querySelectorAll(`#app ${selector}`)) {
      if (each instanceof kind && (!name || (each.ariaLabel ?? each.textContent) === name)) return each;
    }
    await wait(20);
  }
}
const button = (name: string) => find(HTMLButtonElement, "button", name);
const change = (target: HTMLElement) => target.dispatchEvent(new Event("change", { bubbles: true }));
const playText = () => document.querySelector("#app .play-text")?.textContent ?? "";

/** Eight files at the chosen rate. The game converts them if the sound device has another one (F-11). */
async function makeFiles(seconds: number, chart: string) {
  const isMp3 = rate.value === "44100";
  const sound = await (await fetch(isMp3 ? mp3Url : opusUrl)).blob();
  const long = await (isMp3 ? repeatMp3 : repeatOpus)(sound, seconds);
  const files = new DataTransfer();
  files.items.add(new File([chart], "notes.chart"));
  for (const stem of stems) files.items.add(new File([long.file], `${stem}.${isMp3 ? "mp3" : "opus"}`));
  return files.files;
}

let hits = 0;
let script: Script = [];
let newest = 0;
async function prepare() {
  const mine = ++newest; // Another choice can come while this one is prepared
  start.disabled = true;
  record.disabled = true;
  state.textContent = "Preparing...";
  const seconds = Number(query.get("seconds") ?? length.value);
  const song = makeDenseSong(seconds);
  const files = await makeFiles(seconds, song.chart);
  if (mine !== newest) return;
  hits = song.hits;
  script = song.script;
  const input = await find(HTMLInputElement, "input[type=file]");
  input.files = files;
  change(input);
  (await button("Song without a name")).click();
  (await button("Lead guitar, Expert")).click();
  const volume = await find(HTMLInputElement, "input[type=range]");
  volume.value = "20";
  volume.dispatchEvent(new Event("input", { bubbles: true })); // Only for now: "change" would keep it
  await button("Play");
  if (mine !== newest) return;
  start.disabled = false;
  record.disabled = false;
  state.textContent = "Ready.";
}

/**
 * Extra work after every frame of the song, while `isWanted`. In Firefox, more than about 20 ms of it makes the audio
 * clock answer so late that the song pauses (SPEC-001, "Slow frames in Firefox").
 */
function disturbFrames(ms: number, isWanted: () => boolean) {
  const { port1, port2 } = new MessageChannel();
  port2.onmessage = () => {
    for (const end = performance.now() + ms; performance.now() < end; );
  };
  const frame = () => {
    if (document.querySelector("#app .stage") && isWanted()) port1.postMessage(null);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// The host refused a recording of about 400,000 characters
const longestPart = Number(query.get("part") ?? 50_000);

async function save(collection: "runs" | "clocks", text: string) {
  const host = (globalThis as { claude?: Host }).claude;
  const db = await host?.use?.("db").catch(() => null);
  if (!db) return "";
  try {
    const now = Date.now();
    for (let part = 0; part * longestPart < text.length; part++) {
      const piece = text.slice(part * longestPart, (part + 1) * longestPart);
      await db.doc(`${collection}/${now}-${part}`).set({ text: piece });
    }
    return " The result was saved.";
  } catch {
    return " The result could not be saved. Copy it.";
  }
}

function offer(text: string) {
  result.textContent = text;
  copy.hidden = false;
  copy.onclick = () => void navigator.clipboard.writeText(text).then(() => (copy.textContent = "Copied"));
}

async function follow(kind: Kind) {
  while (!/over|Paused|did not|cannot|could not|can be played/.test(playText())) await wait(100);
  if (document.fullscreenElement) await document.exitFullscreen();
  const open = await button("Diagnostic report");
  open.click();
  const report = (await find(HTMLTextAreaElement, "textarea")).value;
  const verdicts = judgeReport(report, hits, kind);
  const lines = verdicts.map(({ what, holds }) => `${holds ? "ok  " : "FAIL"} ${what}`);
  const text = `${lines.join("\n")}\n\n${report}`;
  offer(text);
  const allHold = verdicts.every(({ holds }) => holds);
  state.textContent = `Finished. ${allHold ? "Every limit holds." : "Not every limit holds."}${await save("runs", text)} Load the page again before another run.`;
  scrollTo(0, 0);
}

full.onclick = () => void document.documentElement.requestFullscreen().catch(() => (full.textContent = "Refused"));
start.onclick = () => {
  // The values of an earlier calibration on this computer apply to these presses too
  const sound = document.querySelector<HTMLInputElement>('#app input[type="number"]')?.valueAsNumber || 0;
  const own = globalThis as unknown as PlayerWindow;
  own.script = script.map(([at, ...keys]) => [at + sound / 1000, ...keys] as const) as unknown as Script;
  const play = [...document.querySelectorAll<HTMLButtonElement>("#app button")].find((each) => {
    return each.textContent === "Play";
  });
  play?.click(); // Directly on the click, or Safari stays silent (F-9)
  start.disabled = true;
  record.disabled = true;
  state.textContent = "Playing...";
  void navigator.wakeLock?.request("screen").catch(() => {}); // Nobody touches the computer for minutes
  const begun = performance.now();
  if (busy) disturbFrames(busy, () => true);
  else if (disturb.checked) {
    disturbFrames(30, () => performance.now() - begun > 15_000 && performance.now() - begun < 19_000);
  }
  const isFixed = resolution.value !== "automatic";
  if (!busy && !disturb.checked) void follow("steady");
  else void follow(isFixed ? "slowed at a fixed step" : "slowed");
};
record.onclick = async () => {
  start.disabled = true;
  record.disabled = true;
  state.textContent = "Recording the audio clock. Do not touch the computer.";
  void navigator.wakeLock?.request("screen").catch(() => {});
  const text = await recordClock(Number(query.get("seconds") ?? 80) / 2);
  if (text === null) {
    state.textContent = "The browser did not start the sound, so nothing was recorded. Load the page again.";
    return;
  }
  offer(text);
  state.textContent = `Recorded.${await save("clocks", text)} Load the page again before a run.`;
};
length.onchange = () => void prepare();
rate.onchange = () => void prepare();

installPlayer();
await import("../src/app/main").catch((error: Error) => {
  state.textContent = `The game did not start: ${error.message}`;
  throw error;
});
await prepare();
// Set last, because the game first reads what it kept
const choice = await find(HTMLSelectElement, "section[aria-labelledby=play-title] select");
const choose = () => {
  choice.value = resolution.value;
  change(choice);
};
resolution.onchange = choose;
choose();
