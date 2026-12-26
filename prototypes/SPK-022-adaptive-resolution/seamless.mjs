// The follow-up: three ways to change the resolution, compared blind. See the report.
import { available, pixels } from "./adapt.mjs";
import { chooseSize, fullSpeed, longest, newGame, prepare, report, save } from "./page.mjs";

const query = new URLSearchParams(location.search);
const nextFrame = () => new Promise(requestAnimationFrame);
const digits = (value) => Number(value.toFixed(1));
const tell = (text) => { document.getElementById("over").textContent = text; };
const shuffled = (list) => list.map((value) => [Math.random(), value]).sort(([a], [b]) => a - b).map(([, value]) => value);

const answer = () => new Promise((done) => {
  const press = ({ key }) => { const said = { 1: "blinked", 2: "only sharper or softer", 3: "nothing seen" }[key]; if (said) { removeEventListener("keydown", press); done(said); } };
  addEventListener("keydown", press);
});
function isEmpty(game) { // Reads a few rows of what this frame will show
  const gl = game.highway.renderer.getContext(), { width, height } = gl.canvas;
  const row = new Uint8Array(width * 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return [0.2, 0.4, 0.6, 0.8].every((share) => { gl.readPixels(0, Math.floor(height * share), width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row); return row.every((value, i) => i % 4 === 3 || value < 3); });
}

async function round(way, sizes, check) {
  const game = newGame({ early: true });
  const top = sizes.at(-1);
  prepare(game, top);
  if (way === "kept") for (const size of sizes) { game.highway.keep(...size); for (let i = 0; i < 3; i += 1) { game.step(1 / 60); game.render(); } }
  const set = (size) => (way === "kept" ? game.highway.keep(...size) : game.highway.resize(...size));
  game.moment("well");
  let index = sizes.length - 1, last = null, empty = 0;
  const changes = [], gaps = [];
  const begin = await nextFrame();
  for (let now = await nextFrame(); now - begin < 11000; now = await nextFrame()) {
    if (last !== null) gaps.push([now - begin, now - last]);
    const due = changes.length < 8 && now - begin >= 2000 + changes.length * 1000;
    if (due) { index = index === 0 ? sizes.length - 1 : index - 1; changes.push({ height: sizes[index][1], at: now - begin }); }
    if (due && way !== "after") set(sizes[index]);
    game.step(Math.min(0.05, (now - (last ?? now)) / 1000));
    game.render();
    if (due && way === "after") set(sizes[index]);
    if (due && check && isEmpty(game)) empty += 1;
    last = now;
  }
  const result = { way, changes: changes.map(({ height, at }) => ({ height, longestGapMs: digits(Math.max(...gaps.filter(([time]) => time >= at && time < at + 500).map(([, gap]) => gap))) })) };
  if (check) result.emptyFrames = empty;
  // What enlarging costs, at the smallest size
  set(sizes[0]);
  result.smallestMs = Number((await fullSpeed(game, 300)).toFixed(2));
  return result;
}

export async function seamless({ check = false } = {}) {
  const first = newGame({ early: true });
  await nextFrame();
  prepare(first, available(longest())[0]);
  report.choice = await chooseSize(first);
  const sizes = available(longest()).filter((size) => pixels(size) <= pixels(report.choice.size));
  report.rounds = [];
  if (sizes.length < 2) throw new Error("Only one size is available");
  for (const way of [...shuffled(["after", "before", "kept"]), ...shuffled(["after", "before", "kept"])]) {
    tell(`Round ${report.rounds.length + 1} of 6. Watch for blinks.`);
    const result = await round(way, sizes, check);
    if (!check) { tell("Did the picture blink? Press 1: it blinked. 2: it only got sharper or softer. 3: I saw nothing."); result.said = await answer(); }
    report.rounds.push(result);
    await save();
  }
  report.finished = true;
  await save();
  tell("");
  return report;
}
globalThis.seamless = seamless;
