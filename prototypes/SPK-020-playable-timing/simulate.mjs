// A made-up player with known delays. It hears each beat when the song reaches it plus a sound delay that the browser does not report, sees a
// note when the drawing reaches the line plus a display delay, and its presses arrive after an input delay. It also scatters like a person.
const options = Object.fromEntries(new URLSearchParams(location.search));
const [soundDelay, displayDelay, inputDelay, scatter] = ["sound", "display", "input", "scatter"].map((name, i) => Number(options[name] ?? [70, 25, 12, 8][i]));
let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const normal = () => Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());
let song = null;
let timer = null;
let page = null;
const press = (happened) => setTimeout(() => page.strum(happened), Math.max(0, happened - performance.now()));
globalThis.simulated = {
  beatMs: 400, beats: 16, unplug: options.unplug !== undefined,
  // Faults on purpose: no calibration, or notes moved the wrong way
  adjust: options.fault === "none" ? () => ({ sound: 0, picture: 0 }) : options.fault === "wrong-way" ? ({ sound, picture }) => ({ sound, picture: 2 * sound - picture }) : null,
  begin(now) { song = { ...now, next: 0 }; if (now.sound && !(now.picture && options.follow === "picture")) timer = setInterval(() => { const time = performance.now(); while (song.next < song.beats.length && song.songTimeAt(time) >= song.beats[song.next] - 5) { press(time + (song.beats[song.next] - song.songTimeAt(time)) + soundDelay + inputDelay + scatter * normal()); song.next += 1; } }, 4); else song.eyes = true; },
  frame(time, shown) { if (!song?.eyes) return; while (song.next < song.beats.length && shown >= song.beats[song.next] - 10) { press(time + (song.beats[song.next] - shown) + displayDelay + inputDelay + scatter * normal()); song.next += 1; } },
  end() { clearInterval(timer); song = null; },
};
page = await import("./page.mjs");
globalThis.ready = true;
