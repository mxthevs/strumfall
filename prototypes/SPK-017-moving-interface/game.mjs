// A made-up song that plays itself, and the display beside the neck. This is not the real scoring or hit detection.
import { createHighway, OPEN } from "./highway.mjs";
import { createPick } from "./pick.mjs";

const LOOP = 64, BEAT = 0.5;
// Eight seconds that show every case of open notes: strummed, pulled off to, with star power, together with a fret, held, and held below other notes
const O = OPEN, openPart = [
  [0, [O]], [0.25, [O]], [0.5, [1]], [0.75, [O], { hopo: true }], [1, [O]], [1.25, [O]], [1.5, [2]], [1.75, [O], { hopo: true }],
  [2, [O], { star: true }], [2.5, [O, 2], { star: true }], [3, [O], { star: true }], [3.25, [1], { star: true }], [3.5, [O], { star: true, hopo: true }],
  [4, [O], { len: 1.7 }], [6, [O], { len: 1.6, steady: true }], [6.5, [1]], [6.75, [2]], [7, [3]], [7.25, [2]],
];
function song() {
  let seed = 20; const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const notes = []; let t = 0, lane = 2;
  while (t < LOOP - 3) {
    const bar = Math.floor(t / 2), star = bar % 6 === 3 || bar % 6 === 4;
    if (bar % 16 === 8) { for (const [at, lanes, more] of openPart) notes.push({ t: bar * 2 + at, lanes, len: 0, ...more }); t = bar * 2 + 8; continue; }
    if (bar % 4 === 1 && t % 2 === 0) { const low = Math.floor(next() * 4), wide = next() < 0.4 && low < 3; notes.push({ t, lanes: wide ? [low, low + 2] : [low, low + 1], len: 1.25, star }); t += 2; continue; }
    if (bar % 4 === 3 && t % 2 === 1) { for (const l of next() < 0.5 ? [0, 1, 2, 3, 4, 3, 2, 1] : [4, 3, 2, 1, 0, 1, 2, 3]) { notes.push({ t, lanes: [l], len: 0, star, hopo: t % 0.5 !== 0 }); t += 0.125; } continue; }
    if (bar % 8 === 6 && t % 2 === 0) { notes.push({ t, lanes: [Math.floor(next() * 5)], len: 1.6, star }); t += 2; continue; }
    lane = Math.max(0, Math.min(4, lane + [-2, -1, 1, 2][Math.floor(next() * 4)]));
    const chord = next() < 0.3 && lane < 4; notes.push({ t, lanes: chord ? [lane, lane + 1] : [lane], len: 0, star }); t += next() < 0.35 ? 0.25 : 0.5;
  }
  return notes;
}

export function createGame(stage) {
  const $ = (name) => stage.querySelector(`[data-hud=${name}]`);
  const canvas = stage.querySelector("canvas"), highway = createHighway(canvas), notes = song(), pick = createPick($("pick"));
  const s = { time: 0, streak: 0, score: 0, rock: 0.7, star: 0, active: false, struggling: false, speed: 13, missed: 0, noFail: false, whammy: false };
  const pressed = [0, 0, 0, 0, 0], struck = [0, 0, 0, 0, 0, 0], burning = [0, 0, 0, 0, 0, 0], held = [0, 0, 0, 0, 0], shown = {};
  let running = false, before = 0, gaps = [], clock = 0;
  const set = (name, value, apply) => { if (shown[name] !== value) { shown[name] = value; apply($(name), value); } };
  const words = (name, value) => set(name, value, (e, v) => { e.textContent = v; });

  function say(message) { const e = $("message"); e.textContent = message; e.classList.remove("go"); void e.offsetWidth; e.classList.add("go"); }
  const multiplier = () => Math.min(4, 1 + Math.floor(s.streak / 10)) * (s.active ? 2 : 1);
  function hit(note) {
    s.streak += 1; s.score += 50 * note.lanes.length * multiplier(); s.rock = Math.min(1, s.rock + (s.active ? 0.02 : 0.008)); if (note.star && !s.active) s.star = Math.min(6, s.star + 0.22);
    if (note.lanes[0] === OPEN && note.lanes.length === 1) pressed.fill(0); // An open note is played with all frets released
    for (const lane of note.lanes) { struck[lane] = 1; if (lane !== OPEN) pressed[lane] = Math.max(pressed[lane], note.len || 0.1); highway.burst(lane, s.active, note.len ? 14 : 9); }
    if (s.streak === 50 || s.streak % 100 === 0) say(`${s.streak} note streak!`);
    if (s.star >= 6) activate();
  }
  function miss() { s.streak = 0; s.rock = Math.max(0.05, s.rock - 0.055); s.missed += 1; }
  const danger = () => s.rock < 0.2 && !s.noFail;
  function activate() { if (!s.active && s.star >= 3) s.active = true; }
  const settle = () => { for (const note of notes) { note.done = note.t < s.time ? 0 : -1; note.hit = note.t < s.time; } };
  // Prepares a moment worth looking at
  function moment(name) {
    Object.assign(s, { active: false, struggling: false, missed: 0 }, { well: { missed: 1, streak: 91, score: 38172, rock: 0.72, star: 3.4, time: 4 }, star: { streak: 138, score: 71900, rock: 0.9, star: 6, time: 1.4 }, fail: { missed: 1, streak: 6, score: 12480, rock: 0.3, star: 1, time: 8 }, open: { missed: 1, streak: 44, score: 21950, rock: 0.75, star: 2, time: 14.6 }, combo: { streak: 412, score: 248250, rock: 1, star: 4, time: LOOP - 5 } }[name]);
    settle();
    pressed.fill(0); burning.fill(0);
    if (name === "star") s.active = true; if (name === "fail") s.struggling = true; $("message").classList.remove("go");
  }

  function step(dt) {
    const from = s.time; s.time += dt; const round = Math.floor(s.time / LOOP); struck.fill(0);
    for (let i = 0; i < 5; i += 1) pressed[i] = Math.max(0, pressed[i] - dt); burning.fill(0);
    for (const note of notes) {
      const wait = note.t - (s.time - round * LOOP); if (wait > 0 && wait < 0.07) for (const lane of note.lanes) if (lane !== OPEN) pressed[lane] = Math.max(pressed[lane], wait);
      if (s.time - round * LOOP >= note.t && note.done !== round) { note.done = round; note.hit = !(s.struggling && Math.random() < (s.rock > 0.13 ? 0.7 : 0.1)); if (note.hit) hit(note); else miss(); }
      if (note.hit && note.done === round && note.len && s.time - round * LOOP < note.t + note.len) { for (const lane of note.lanes) burning[lane] = 1; s.score += dt * 100 * multiplier(); }
    }
    if (Math.floor((from + 3) / LOOP) !== Math.floor((s.time + 3) / LOOP)) { if (!s.missed) say("Full combo!"); s.missed = 0; }
    if (s.active) { s.star = Math.max(0, s.star - dt * 0.42); if (!s.star) s.active = false; }
  }
  function visible() {
    const list = [], round = Math.floor(s.time / LOOP);
    for (const k of [round - 1, round, round + 1]) for (const note of notes) {
      const z = -(note.t + k * LOOP - s.time) * s.speed, end = z - note.len * s.speed; if (z < -34 || end > 4.6) continue;
      const passed = note.done >= k && k >= 0, held = passed && note.hit; if (held && (!note.len || end > 0)) continue; if (k < 0) continue;
      list.push({ lanes: note.lanes, z, length: held ? -end : note.len * s.speed, hopo: note.hopo, star: note.star, held, missed: passed && !note.hit });
    }
    return list.sort((a, b) => a.z - b.z);
  }
  function display() {
    const position = (s.time % LOOP) / LOOP, m = multiplier(), next = [10000, 30000, 80000, 160000, 240000];
    words("score", Math.floor(s.score / 10) * 10 >= 0 ? (Math.floor(s.score / 10) * 10).toLocaleString("en-US") : ""); words("streak", String(s.streak));
    next.forEach((n, i) => { const low = i ? next[i - 1] : 0; set(`star${i}`, Math.round(Math.max(0, Math.min(1, (s.score - low) / (n - low))) * 100), (e, v) => { e.style.setProperty("--full", `${100 - v}%`); e.classList.toggle("done", v === 100); }); });
    const bar = (name, v) => set(name, Math.round(v * 400) / 400, (e, x) => { e.style.transform = `scaleX(${x})`; }); bar("progress", position);
    pick.draw({ value: String(m), look: s.active ? "star" : String(m), gauge: s.streak >= 30 ? 1 : (s.streak % 10) / 10, perfect: !s.missed, time: s.time });
    set("panel", danger() ? "danger" : "", (e, v) => { e.className = v; });
  }
  function frame(now) {
    if (!running) return; requestAnimationFrame(frame);
    const gap = now - before; before = now; if (gap > 0 && gap < 1000) { gaps.push(gap); clock += gap; }
    step(Math.min(0.05, gap / 1000)); render(); display();
    if (clock > 1000) { const sorted = [...gaps].sort((a, b) => a - b); stage.dispatchEvent(new CustomEvent("speed", { detail: { fps: Math.round(1000 * gaps.length / clock), worst: sorted[Math.floor(sorted.length * 0.99)] } })); gaps = []; clock = 0; }
  }
  // The song bends its longest notes by itself, so the effect shows without a whammy bar
  const auto = () => { const t = s.time % LOOP; return notes.some((n) => n.len > 1.5 && !n.steady && n.hit && t > n.t + 0.35 && t < n.t + n.len - 0.1); };
  const render = () => { const phase = (s.time % BEAT) / BEAT; highway.draw(visible(), { time: s.time, travel: s.time * s.speed, beat: Math.exp(-phase * 5), active: s.active, danger: danger(), whammy: s.whammy || auto(), rock: s.rock, star: s.star, ready: s.star >= 3, pressed: pressed.map((p, i) => p || held[i]), struck, burning }); };
  // Below 1920 pixels, the highway is drawn with up to twice the detail and scaled down, which smooths thin lines
  const resize = () => { const own = canvas.clientWidth * devicePixelRatio, w = Math.max(320, Math.min(2560, Math.round(own * Math.max(1, Math.min(2, 1920 / own))))); highway.resize(w, Math.round(w * 9 / 16)); if (!running) render(); };
  new ResizeObserver(resize).observe(canvas); moment("well");
  return {
    state: s, held, highway, settle, moment, activate, step, render: () => { render(); display(); }, resize,
    start() { if (running) return; running = true; before = performance.now(); gaps = []; clock = 0; requestAnimationFrame(frame); }, stop() { running = false; },
  };
}
