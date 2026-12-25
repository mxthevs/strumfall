// Draws every mockup on a 1280 x 720 canvas. All artwork is original and made in code.
"use strict";
const FRETS = ["#1fc04f", "#e5302d", "#f4cd1a", "#2d7bf0", "#ff8518"];
const LIGHT = "#ffe7b8", STAR = "#63ecff";
const HEAVY = "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif";
const PLAIN = "Bahnschrift, 'Avenir Next Condensed', 'Roboto Condensed', 'Arial Narrow', sans-serif";
const HAND = "'Segoe Print', 'Bradley Hand', 'Marker Felt', 'Comic Sans MS', cursive";
const TAU = Math.PI * 2;

const STATES = {
  normal: { mult: 4, streak: 112, lamps: 3, rock: 0.68, active: false, score: "48,250", stars: 3 },
  star: { mult: 8, streak: 164, lamps: 5, rock: 0.92, active: true, score: "71,900", stars: 4 },
  danger: { mult: 1, streak: 3, lamps: 1, rock: 0.1, active: false, score: "12,480", stars: 1 },
};
const SONGS = [["Tempo Ladder 160", "3:42", 4], ["Open Note Study", "2:58", 3], ["Long Sustain Test", "4:15", 2], ["Synthetic Shuffle 04", "3:07", 5],
  ["Triplet Grid 09", "2:31", 4], ["Hammer-On Drill", "3:50", 6], ["Click Track Suite", "6:04", 3]];
const PICK = 3;
const MENU = ["Play", "Add music", "Customize", "Calibrate", "Settings"];

// Repeatable random numbers, so every drawing is identical
function random(seed) { return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }
function shade(hex, by) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v) => Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by));
  return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}
function linear(c, x0, y0, x1, y1, ...stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
function radial(c, x, y, r, ...stops) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
function box(c, x, y, w, h, r, fill, stroke, width = 2) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function oval(c, x, y, rx, ry, fill, stroke, width = 2) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function poly(c, points, fill) { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); }
function text(c, value, x, y, size, { font = PLAIN, fill = LIGHT, align = "left", weight = "", glow = 0, glowColor, max } = {}) {
  c.save(); c.font = `${weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = "alphabetic"; c.fillStyle = fill;
  if (glow) { c.shadowColor = glowColor ?? fill; c.shadowBlur = glow; }
  c.fillText(value, x, y, max); c.restore();
}
function starShape(c, x, y, r, fill, stroke, width = 2) {
  c.beginPath();
  for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}
function glow(c, x, y, r, color, alpha = 1) { c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = alpha; c.fillStyle = radial(c, x, y, r, color, "transparent"); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }

/* ---------- The venue ---------- */
function crowd(c, base, height, color, seed, hands, from = 0, to = 1280) {
  const next = random(seed);
  c.fillStyle = color;
  for (let x = from; x < to; x += 26 + next() * 16) {
    const y = base - next() * height, r = 11 + next() * 5;
    oval(c, x, y, r, r * 1.2, color);
    c.beginPath(); c.roundRect(x - r * 1.9, y + r * 1.1, r * 3.8, 220, r * 1.4); c.fill();
    if (next() < hands) {
      const side = next() < 0.5 ? -1 : 1, top = y - 42 - next() * 26;
      c.strokeStyle = color; c.lineCap = "round"; c.lineWidth = 8;
      c.beginPath(); c.moveTo(x + side * r * 1.5, y + 24); c.quadraticCurveTo(x + side * r * 2.3, y - 8, x + side * r * 1.7, top); c.stroke();
      c.lineWidth = 4; for (const d of [-5, 5]) { c.beginPath(); c.moveTo(x + side * r * 1.7 + d * 0.5, top); c.lineTo(x + side * r * 1.7 + d, top - 12); c.stroke(); }
    }
  }
}
function beam(c, x, y, tx, ty, spread, color, alpha) {
  c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = alpha;
  poly(c, [[x - 6, y], [x + 6, y], [tx + spread, ty], [tx - spread, ty]], linear(c, x, y, tx, ty, color, "transparent")); c.restore();
}
function cabinet(c, x, y, w, h) {
  box(c, x, y, w, h, 5, linear(c, x, y, x, y + h, "#1c2422", "#0c1110"), "#33403c", 2);
  box(c, x + 8, y + 8, w - 16, h - 16, 3, "#131a18");
  const r = Math.min(w, h) * 0.2;
  for (const [i, j] of [[0.29, 0.29], [0.71, 0.29], [0.29, 0.71], [0.71, 0.71]]) { oval(c, x + w * i, y + h * j, r, r, radial(c, x + w * i, y + h * j, r, "#0a0e0d", "#222c29", "#101614"), "#2b3632", 1.5); }
}
function venue(c, state, { quiet = false } = {}) {
  c.fillStyle = linear(c, 0, 0, 0, 720, "#04100f", "#0b2320", "#1a1410", "#060606"); c.fillRect(0, 0, 1280, 720);
  const warm = state.active ? "#35c9de" : state.rock < 0.25 ? "#a02a18" : "#e2862f";
  glow(c, 640, 300, 560, warm, quiet ? 0.18 : 0.34);
  c.fillStyle = linear(c, 0, 330, 0, 440, "#2a1d12", "#0d0906"); c.fillRect(0, 336, 1280, 120);
  for (const x of [120, 238, 926, 1044]) { cabinet(c, x, 238, 112, 104); cabinet(c, x, 134, 112, 104); }
  const lamps = [[70, 640], [250, 420], [430, 900], [850, 380], [1030, 860], [1210, 640]];
  lamps.forEach(([x, tx], i) => beam(c, x, 24, tx, 560, 120, i % 2 ? "#2fa79a" : warm, quiet ? 0.13 : 0.27));
  if (!quiet) lamps.forEach(([x], i) => { box(c, x - 13, 6, 26, 24, 5, "#1b2321"); glow(c, x, 30, 46, i % 2 ? "#6fe0d2" : warm, 0.8); });
  crowd(c, 590, 44, "#1c302c", 11, state.rock); crowd(c, 680, 50, "#0c1715", 29, state.rock * 0.8);
  c.fillStyle = linear(c, 0, 430, 0, 720, "rgba(3,6,6,0)", "rgba(3,6,6,.72)"); c.fillRect(0, 430, 1280, 290);
}

/* ---------- The highway ---------- */
const NOTES = [[0, 0.115], [1, 0.115], [2, 0.115], [3, 0.25, 0, 1], [4, 0.33, 0, 1], [2, 0.42, 0.24], [1, 0.42, 0.24], [0, 0.6], [3, 0.72], [4, 0.72], [2, 0.86, 0, 1], [1, 0.95]];
function highway(c, state, { style = "round", cx = 640, hy = 56, by = 612, hw = 262, k = 3.3, bare = false, far = 1.12 } = {}) {
  const at = (x, z) => { const s = 1 / (1 + k * z); return [cx + x * hw * s, hy + (by - hy) * s, s]; };
  const quad = (x0, x1, z0, z1, fill) => poly(c, [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)], fill);
  const near = -0.09, lane = (i) => -0.8 + i * 0.4;
  const layer = document.createElement("canvas"); layer.width = c.canvas.width; layer.height = c.canvas.height;
  const main = c; c = layer.getContext("2d"); c.setTransform(main.getTransform());
  const top = at(0, far)[1];
  quad(-1, 1, near, far, linear(c, 0, top, 0, 720, "#101615", "#1b2220", "#0c100f"));
  // The motif: ripples spreading from where a string is struck
  c.save(); c.beginPath(); [at(-1, near), at(1, near), at(1, far), at(-1, far)].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.clip();
  for (const [ox, oz, tint] of [[-0.35, 0.12, "#2f8f83"], [0.45, 0.5, "#a3622a"], [-0.4, 0.95, "#2f8f83"]]) {
    for (let r = 0.12; r < 1.3; r += 0.13) {
      c.beginPath();
      for (let a = 0; a <= 64; a += 1) { const t = (a / 64) * TAU, wave = r + 0.018 * Math.sin(t * 5 + r * 9); const [x, y] = at(ox + Math.cos(t) * wave, Math.max(near, oz + Math.sin(t) * wave * 0.26)); a ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = tint; c.globalAlpha = 0.42 * (1 - r / 1.35); c.lineWidth = 2.6; c.stroke();
    }
  }
  c.restore();
  if (state.active) quad(-1, 1, near, far, linear(c, 0, top, 0, 700, "rgba(70,225,255,.34)", "rgba(40,150,190,.16)"));
  for (let z = -0.02, i = 0; z < far; z += 0.1525, i += 1) quad(-1, 1, z, z + (i % 4 ? 0.003 : 0.008), i % 4 ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.5)");
  if (!bare) for (let i = 0; i < 5; i += 1) quad(lane(i) - 0.008, lane(i) + 0.008, near, far, "rgba(226,236,232,.42)");
  for (const side of [-1, 1]) {
    quad(side, side * 1.055, near, far, linear(c, 0, top, 0, 700, "#5d6965", "#dfe7e3", "#76827e"));
    quad(side * 1.055, side * 1.085, near, far, state.active ? STAR : "#2a3330");
  }
  if (!bare) {
    const bar = (l, z, length, held) => {
      const w = style === "round" ? 0.062 : 0.022, color = FRETS[l];
      c.save(); if (held || style !== "round") { c.shadowColor = color; c.shadowBlur = held ? 26 : 14; }
      // Three layers make the tube look round, whatever its angle
      for (const [part, tone] of [[1, -0.5], [0.72, 0], [0.26, held ? 0.75 : 0.5]]) { quad(lane(l) - w * part, lane(l) + w * part, z, z + length, shade(color, tone)); c.shadowBlur = 0; }
      c.restore();
    };
    for (let i = 0; i < 5; i += 1) target(c, at(lane(i), 0), hw, FRETS[i], style, i === 4);
    bar(4, 0, 0.17, true);
    const [fx, fy] = at(lane(4), 0); flame(c, fx, fy, FRETS[4]);
    [...NOTES].reverse().forEach(([l, z, length, hopo]) => { if (length) bar(l, z, length); });
    [...NOTES].reverse().forEach(([l, z, , hopo]) => (style === "round" ? gem : block)(c, at(lane(l), z), hw, state.active ? "#38cfe6" : FRETS[l], hopo, z > 0.55 && z < 0.75));
  }
  c.globalCompositeOperation = "destination-in"; c.fillStyle = linear(c, 0, top, 0, top + 130, "transparent", "#000"); c.fillRect(0, top - 2, 1280, 720);
  main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.drawImage(layer, 0, 0); main.restore();
  return at;
}
function target(c, [x, y], hw, color, style, held) {
  const r = hw * 0.18;
  if (style === "round") {
    oval(c, x, y + 7, r, r * 0.42, "#050807"); oval(c, x, y, r, r * 0.42, linear(c, 0, y - 20, 0, y + 20, shade(color, 0.35), shade(color, -0.4)));
    oval(c, x, y, r * 0.8, r * 0.32, linear(c, 0, y - 16, 0, y + 16, "#8b9692", "#f4f8f6", "#626d69")); oval(c, x, y, r * 0.6, r * 0.23, "#0c1110");
    oval(c, x, y - (held ? 0 : 5), r * 0.42, r * 0.17, held ? shade(color, 0.6) : linear(c, 0, y - 12, 0, y + 6, "#76817d", "#28302d"));
  } else {
    box(c, x - r, y - 15, r * 2, 30, 5, "#0a0e0d", color, 5); box(c, x - r + 8, y - 8, r * 2 - 16, 16, 3, held ? shade(color, 0.5) : "#1a2220");
  }
}
function flame(c, x, y, color) {
  glow(c, x, y - 8, 92, color, 0.9);
  c.save(); c.globalCompositeOperation = "lighter";
  for (const [dx, h, w, fill] of [[-15, 54, 15, color], [14, 62, 16, color], [0, 88, 21, shade(color, 0.35)], [0, 48, 11, "#fff6d8"]]) {
    c.beginPath(); c.moveTo(x + dx - w, y); c.bezierCurveTo(x + dx - w, y - h * 0.5, x + dx + w * 0.2, y - h * 0.55, x + dx + w * 0.1, y - h); c.bezierCurveTo(x + dx + w * 0.7, y - h * 0.6, x + dx + w * 1.2, y - h * 0.35, x + dx + w, y);
    c.closePath(); c.fillStyle = linear(c, 0, y, 0, y - h, fill, "transparent"); c.fill();
  }
  const next = random(5); for (let i = 0; i < 16; i += 1) oval(c, x + (next() - 0.5) * 110, y - next() * 100, 1.7, 1.7, shade(color, 0.6)); c.restore();
}
function gem(c, [x, y, s], hw, color, hopo, star) {
  const r = hw * 0.182 * s, q = 0.4;
  oval(c, x, y + r * 0.2, r * 1.03, r * q, "rgba(0,0,0,.6)"); oval(c, x, y + r * 0.08, r, r * q, linear(c, 0, y - r * q, 0, y + r * q, "#ffffff", "#8f9a96"));
  const lift = r * 0.09;
  if (star) { c.save(); c.translate(x, y - lift); c.scale(1, 0.5); starShape(c, 0, 0, r * 1.36, linear(c, 0, -r, 0, r, shade(color, 0.45), shade(color, -0.2)), "#fff", Math.max(0.6, 2.6 * s)); c.restore(); }
  else { oval(c, x, y - lift, r * 0.9, r * q * 0.88, linear(c, 0, y - r * q, 0, y + r * q * 0.8, shade(color, 0.35), color, shade(color, -0.5))); }
  if (!hopo) oval(c, x, y - lift * 2, r * 0.52, r * q * 0.54, "#0d1211");
  else glow(c, x, y - lift * 2, r * 0.95, "#ffffff", 0.7);
  oval(c, x, y - lift * 3.2, r * 0.38, r * q * 0.42, linear(c, 0, y - lift * 3.2 - r * 0.16, 0, y - lift * 3.2 + r * 0.16, "#ffffff", hopo ? "#ffffff" : "#aab4b0"));
}
function block(c, [x, y, s], hw, color, hopo, star) {
  const r = hw * 0.182 * s * (hopo ? 0.72 : 1), h = hw * 0.105 * s;
  box(c, x - r, y - h * 0.35, r * 2, h, h * 0.2, "rgba(0,0,0,.6)"); box(c, x - r, y - h * 0.8, r * 2, h, h * 0.22, linear(c, 0, y - h * 0.8, 0, y + h * 0.2, "#f7faf9", "#7d8985"));
  c.save(); c.shadowColor = color; c.shadowBlur = 14 * s; box(c, x - r * 0.84, y - h * 0.72, r * 1.68, h * 0.8, h * 0.12, linear(c, 0, y - h * 0.8, 0, y, shade(color, hopo ? 0.65 : 0.35), shade(color, -0.25))); c.restore();
  if (star) starShape(c, x, y - h * 0.32, h * 0.34, "#fff");
}

/* ---------- Parts shared by the HUD options ---------- */
const rockColor = (v) => (v < 0.3 ? "#ff4a36" : v < 0.6 ? "#f5c933" : "#4fdc7c");
function starsRow(c, x, y, count, r = 11) { for (let i = 0; i < 5; i += 1) starShape(c, x + i * r * 2.4, y, r, i < count ? LIGHT : "rgba(255,255,255,.1)", i < count ? null : "rgba(255,255,255,.35)"); }
function progress(c, x, y, w) { box(c, x, y, w, 5, 2.5, "rgba(255,255,255,.22)"); box(c, x, y, w * 0.56, 5, 2.5, LIGHT); oval(c, x + w * 0.56, y + 2.5, 6, 6, "#fff"); }
function warn(c, state, x, y) { if (state.rock < 0.25) text(c, "The crowd is turning on you", x, y, 24, { align: "center", fill: "#ff8b78", glow: 12, glowColor: "#ff2a10" }); }

/* ---------- HUD A: the amp rig ---------- */
function hudAmp(c, state, style) {
  venue(c, state); highway(c, state, { style });
  const tolex = (x, y, w, h) => {
    box(c, x + 6, y + 12, w, h, 14, "rgba(0,0,0,.55)"); box(c, x, y, w, h, 14, linear(c, 0, y, 0, y + h, "#6b2219", "#3a100c"));
    const next = random(77); c.fillStyle = "rgba(0,0,0,.2)"; for (let i = 0; i < 520; i += 1) c.fillRect(x + 6 + next() * (w - 12), y + 6 + next() * (h - 12), 2, 2);
    box(c, x + 9, y + 9, w - 18, h - 18, 8, null, "#e9d6a6", 3);
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) box(c, x + i * (w - 26) - 2, y + j * (h - 26) - 2, 30, 30, 8, linear(c, x, y + j * h - 20, x, y + j * h + 26, "#d5dcd9", "#67716d"));
  };
  // Left: the head, with score, multiplier, and streak
  tolex(58, 420, 270, 250);
  box(c, 82, 444, 222, 50, 5, linear(c, 0, 444, 0, 494, "#f0dfb2", "#bfa66b")); text(c, state.score, 292, 482, 38, { font: HEAVY, fill: "#2a120c", align: "right" }); text(c, "Score", 92, 478, 17, { fill: "#4a2a1a" });
  const hot = state.active ? STAR : state.mult > 1 ? "#ffb347" : "#8a6a48";
  box(c, 82, 504, 142, 142, 8, "#120b08", "#0a0504", 4); glow(c, 153, 575, 100, hot, state.mult > 1 ? 0.55 : 0.15);
  text(c, `${state.mult}×`, 153, 610, 98, { font: HEAVY, fill: shade(state.active ? "#63ecff" : "#ffb347", 0.35), align: "center", glow: 24, glowColor: hot });
  text(c, "Streak", 266, 524, 17, { align: "center" }); text(c, state.streak, 266, 560, 34, { font: HEAVY, align: "center", fill: "#fff" });
  for (let i = 0; i < 10; i += 1) { const on = i < (state.streak > 30 ? 10 : state.streak % 10), x = 240 + (i % 5) * 13, y = 590 + Math.floor(i / 5) * 24; oval(c, x, y, 5, 5, on ? hot : "#2c1a14", "#120805"); if (on) glow(c, x, y, 14, hot, 0.6); }
  // Right: the meter, with six valves for star power
  for (let i = 0; i < 6; i += 1) {
    const x = 983 + i * 40, on = i < state.lamps, y = 418;
    box(c, x - 13, y - 14, 26, 18, 3, "#23211d"); if (on) glow(c, x, y - 48, 54, STAR, state.active ? 1 : 0.65);
    c.beginPath(); c.moveTo(x - 14, y - 14); c.lineTo(x - 14, y - 62); c.quadraticCurveTo(x - 14, y - 82, x, y - 86); c.quadraticCurveTo(x + 14, y - 82, x + 14, y - 62); c.lineTo(x + 14, y - 14); c.closePath();
    c.fillStyle = on ? linear(c, 0, y - 86, 0, y - 14, "#e9fdff", "#3bd3ee") : "rgba(170,195,190,.16)"; c.fill(); c.strokeStyle = on ? "#fff" : "rgba(210,225,220,.45)"; c.lineWidth = 1.5; c.stroke();
    box(c, x - 6, y - 58, 12, 34, 2, on ? "#f4ffff" : "#38423f");
  }
  tolex(952, 420, 270, 250);
  const mx = 1087, my = 628, R = 142;
  box(c, 976, 444, 222, 202, 10, linear(c, 0, 444, 0, 646, "#fff3cf", "#dcc48c"), "#1c0b07", 4);
  c.save(); c.beginPath(); c.roundRect(978, 446, 218, 198, 9); c.clip();
  [["#d63a27", 0, 0.3], ["#e6b428", 0.3, 0.6], ["#2f9d55", 0.6, 1]].forEach(([color, a, b]) => { c.beginPath(); c.arc(mx, my, R - 18, Math.PI * (1.19 + a * 0.62), Math.PI * (1.19 + b * 0.62) - 0.02); c.strokeStyle = color; c.lineWidth = 22; c.stroke(); });
  for (let i = 0; i <= 10; i += 1) { const a = Math.PI * (1.19 + i * 0.062), l = i % 5 ? 10 : 17; c.beginPath(); c.moveTo(mx + Math.cos(a) * (R - 34), my + Math.sin(a) * (R - 34)); c.lineTo(mx + Math.cos(a) * (R - 34 - l), my + Math.sin(a) * (R - 34 - l)); c.strokeStyle = "#2a120c"; c.lineWidth = 2; c.stroke(); }
  const a = Math.PI * (1.19 + state.rock * 0.62); c.strokeStyle = "rgba(0,0,0,.22)"; c.lineWidth = 6; c.beginPath(); c.moveTo(mx + 4, my + 4); c.lineTo(mx + 4 + Math.cos(a) * (R - 10), my + 5 + Math.sin(a) * (R - 10)); c.stroke();
  c.strokeStyle = "#1a0b07"; c.lineWidth = 5; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + Math.cos(a) * (R - 10), my + Math.sin(a) * (R - 10)); c.stroke(); oval(c, mx, my, 21, 21, "#1a0b07");
  text(c, "Boo", 996, 632, 22, { fill: "#8d1f12" }); text(c, "Rock", 1180, 632, 22, { fill: "#1d6b39", align: "right" }); c.restore();
  if (state.rock < 0.25) glow(c, mx, 540, 190, "#ff2a10", 0.6);
  text(c, "2:04", 640, 44, 20, { align: "center" }); progress(c, 500, 54, 280); starsRow(c, 588, 82, state.stars); warn(c, state, 640, 130);
}

/* ---------- HUD B: everything on the neck ---------- */
function hudNeck(c, state, style) {
  venue(c, state, { quiet: true });
  const at = highway(c, state, { style, by: 566, hw: 268, hy: 40 });
  const rail = (side, count, on, color, name) => {
    for (let i = 0; i < count; i += 1) {
      const z0 = 0.012 + i * (0.52 / count), z1 = z0 + (0.52 / count) * 0.8, lit = i < on, pts = [at(side * 1.11, z0), at(side * 1.21, z0), at(side * 1.21, z1), at(side * 1.11, z1)];
      c.save(); if (lit) { c.shadowColor = color; c.shadowBlur = 18; } poly(c, pts, lit ? color : "rgba(190,210,204,.17)"); c.restore();
    }
    const [x, y] = at(side * 1.3, 0.0); text(c, name, x + side * 6, y - 6, 21, { align: side < 0 ? "right" : "left", fill: on ? color : "#9aa5a1" });
  };
  rail(-1, 12, Math.max(1, Math.round(state.rock * 12)), rockColor(state.rock), "Crowd"); rail(1, 6, state.lamps, STAR, state.active ? "Star power on" : state.lamps >= 3 ? "Star power ready" : "Star power");
  // The bridge plate at the base of the neck
  const color = state.active ? STAR : state.mult > 1 ? LIGHT : "#9aa5a1";
  c.beginPath(); c.moveTo(338, 612); c.quadraticCurveTo(640, 636, 942, 612); c.lineTo(960, 640); c.quadraticCurveTo(640, 668, 320, 640); c.closePath(); c.fillStyle = linear(c, 0, 610, 0, 662, "#eef3f1", "#5f6a66"); c.fill();
  oval(c, 640, 648, 70, 62, linear(c, 0, 588, 0, 712, "#f3f7f5", "#515b57")); oval(c, 640, 648, 60, 53, "#0b100f"); glow(c, 640, 648, 90, color, 0.5);
  c.lineWidth = 7; c.strokeStyle = "rgba(255,255,255,.14)"; c.beginPath(); c.ellipse(640, 648, 54, 47, 0, 0, TAU); c.stroke(); c.strokeStyle = color; c.beginPath(); c.ellipse(640, 648, 54, 47, 0, -Math.PI / 2, -Math.PI / 2 + TAU * (state.streak > 30 ? 1 : 0.3)); c.stroke();
  text(c, `${state.mult}×`, 640, 671, 62, { font: HEAVY, align: "center", fill: "#fff", glow: 14, glowColor: color });
  text(c, state.streak, 540, 690, 34, { font: HEAVY, align: "right", fill: "#fff" }); text(c, "streak", 540, 711, 17, { align: "right" }); text(c, state.score, 740, 690, 34, { font: HEAVY, fill: "#fff" }); text(c, "score", 740, 711, 17);
  progress(c, 520, 26, 240); starsRow(c, 588, 54, state.stars); warn(c, state, 640, 104);
}

/* ---------- HUD C: the stage is the display ---------- */
function hudStage(c, state, style) {
  c.fillStyle = linear(c, 0, 0, 0, 720, "#050b0c", "#10201f", "#120d0a", "#050505"); c.fillRect(0, 0, 1280, 720);
  const color = state.active ? STAR : "#ffb65a"; glow(c, 640, 330, 520, color, 0.3);
  const wall = (x, draw) => { box(c, x, 150, 296, 218, 6, "#0a0f0f", "#4c5955", 6); c.save(); c.beginPath(); c.roundRect(x + 5, 155, 286, 208, 4); c.clip(); c.fillStyle = linear(c, 0, 150, 0, 370, state.active ? "#0b4a58" : "#4a210d", "#120a07"); c.fillRect(x, 150, 296, 218); draw(x); c.fillStyle = "rgba(0,0,0,.2)"; for (let y = 156; y < 364; y += 4) c.fillRect(x, y, 296, 1.4); c.restore(); };
  wall(84, (x) => { text(c, state.score, x + 148, 240, 68, { font: HEAVY, align: "center", fill: "#fff", glow: 20, glowColor: color }); text(c, `${state.streak} note streak`, x + 148, 284, 26, { align: "center" }); starsRow(c, x + 100, 322, state.stars, 12); });
  wall(900, (x) => { text(c, `${state.mult}×`, x + 148, 332, 190, { font: HEAVY, align: "center", fill: state.mult > 1 ? "#fff" : "#a58f7c", glow: 34, glowColor: color }); });
  // Truss with six spotlights: star power
  c.strokeStyle = "#75827e"; c.lineWidth = 4; for (const y of [30, 62]) { c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke(); } c.lineWidth = 2; for (let x = 0; x < 1280; x += 32) { c.beginPath(); c.moveTo(x, 62); c.lineTo(x + 16, 30); c.lineTo(x + 32, 62); c.stroke(); }
  for (let i = 0; i < 6; i += 1) { const x = 340 + i * 120, on = i < state.lamps; if (on) beam(c, x, 98, 640 + (x - 640) * 0.55, 600, 90, STAR, state.active ? 0.62 : 0.34); poly(c, [[x - 15, 66], [x + 15, 66], [x + 23, 104], [x - 23, 104]], linear(c, x - 20, 0, x + 20, 0, "#2c3532", "#8b9793", "#2c3532")); oval(c, x, 104, 23, 8, on ? "#eaffff" : "#161c1a", "#98a49f"); if (on) glow(c, x, 106, 60, STAR, 0.9); }
  progress(c, 500, 134, 280);
  c.fillStyle = linear(c, 0, 380, 0, 470, "#3a2716", "#0c0806"); c.fillRect(0, 384, 1280, 90);
  // The crowd shows how well it is going: hands, light, and one word
  const mood = rockColor(state.rock); glow(c, 160, 640, 300, mood, 0.62); glow(c, 1120, 640, 300, mood, 0.62);
  for (const [from, to, seed] of [[0, 400, 7], [890, 1290, 19]]) { crowd(c, 560, 36, "#29443d", seed, state.rock, from, to); crowd(c, 640, 40, "#13221f", seed + 5, state.rock, from, to); }
  highway(c, state, { style, hy: 78 });
  const word = state.rock < 0.3 ? "Booing" : state.rock < 0.6 ? "Restless" : state.rock < 0.85 ? "Cheering" : "Going wild";
  text(c, word, 60, 694, 34, { font: HEAVY, fill: mood, glow: 14 }); box(c, 60, 703, 210, 6, 3, "rgba(255,255,255,.2)"); box(c, 60, 703, 210 * state.rock, 6, 3, mood); warn(c, state, 640, 172);
}

/* ---------- Menu parts ---------- */
function wordmark(c, x, y, size, color = "#fff") {
  c.save(); c.translate(x, y); c.transform(1, 0, -0.12, 1, 0, 0); c.font = `${size}px ${HEAVY}`; c.fillStyle = color; const w = c.measureText("STRUMFALL").width; c.fillText("STRUMFALL", 0, 0);
  FRETS.forEach((f, i) => { const sx = w * (0.1 + i * 0.045), h = size * [0.42, 0.72, 0.55, 0.9, 0.34][i]; c.fillStyle = linear(c, 0, size * 0.05, 0, h, f, "transparent"); c.fillRect(sx, size * 0.05, size * 0.05, h); }); c.restore(); return w;
}
function hints(c, y, list, right = 1230) {
  let x = right; for (const [i, label] of [...list].reverse()) { c.font = `22px ${PLAIN}`; x -= c.measureText(label).width; text(c, label, x, y + 8, 22, { fill: "#fff" }); x -= 24; oval(c, x, y + 3, 16, 9, "#050807"); oval(c, x, y, 16, 9, FRETS[i], "#fff", 2); x -= 44; }
}
function cover(c, x, y, s) {
  c.save(); c.beginPath(); c.rect(x, y, s, s); c.clip(); c.fillStyle = "#0f5c55"; c.fillRect(x, y, s, s); oval(c, x + s * 0.62, y + s * 0.36, s * 0.26, s * 0.26, "#ffb65a");
  for (let i = 0; i < 9; i += 1) { c.beginPath(); for (let t = 0; t <= 40; t += 1) { const px = x + (t / 40) * s, py = y + s * (0.5 + i * 0.06) + Math.sin(t * 0.32 + i * 0.8) * s * 0.035; t ? c.lineTo(px, py) : c.moveTo(px, py); } c.lineTo(x + s, y + s); c.lineTo(x, y + s); c.closePath(); c.fillStyle = i % 2 ? "#0b3f3c" : "#e4572e"; c.fill(); } c.restore();
}
function rating(c, x, y, n, on = LIGHT, off = "rgba(255,255,255,.2)", r = 5) { for (let i = 0; i < 6; i += 1) oval(c, x + i * r * 2.9, y, r, r, i < n ? on : off); }

/* ---------- Menu A: big type over stage lights ---------- */
function lights(c) {
  c.fillStyle = linear(c, 0, 0, 1280, 720, "#07302f", "#0d5650", "#8a3215", "#2a0d08"); c.fillRect(0, 0, 1280, 720);
  const next = random(41); for (let i = 0; i < 34; i += 1) { const x = next() * 1280, y = next() * 640, r = 30 + next() * 90; c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.07 + next() * 0.13; oval(c, x, y, r, r, next() < 0.5 ? "#ffb65a" : "#4fd6c4"); c.restore(); }
  c.fillStyle = linear(c, 0, 0, 1280, 0, "rgba(0,0,0,.55)", "rgba(0,0,0,.05)"); c.fillRect(0, 0, 1280, 720);
}
function slant(c, x, y, draw) { c.save(); c.translate(x, y); c.transform(1, 0, -0.12, 1, 0, 0); draw(); c.restore(); }
function bigMain(c) {
  lights(c); wordmark(c, 74, 150, 104);
  MENU.forEach((name, i) => { const y = 300 + i * 78; if (!i) slant(c, 60, y, () => { c.fillStyle = LIGHT; c.fillRect(-90, -68, 640, 82); }); slant(c, 84, y, () => text(c, name.toUpperCase(), 0, 0, i ? 60 : 78, { font: HEAVY, fill: i ? "#fff" : "#2a0d08" })); });
  text(c, "Now playing", 1230, 540, 20, { align: "right" }); text(c, SONGS[PICK][0], 1230, 574, 32, { font: HEAVY, align: "right", fill: "#fff" });
  c.fillStyle = "rgba(0,0,0,.72)"; c.fillRect(0, 652, 1280, 68); text(c, "7 songs in your library", 60, 694, 22); hints(c, 686, [[0, "Select"], [1, "Back"], [2, "Search"]]);
}
function bigSongs(c) {
  lights(c); wordmark(c, 850, 62, 40);
  SONGS.forEach(([name, time, n], i) => {
    const d = i - PICK, y = 352 + d * 80 + Math.sign(d) * 14, on = !d;
    if (on) slant(c, 40, y, () => { c.fillStyle = LIGHT; c.fillRect(-90, -58, 830, 84); });
    c.save(); c.globalAlpha = on ? 1 : 1 - Math.abs(d) * 0.18; slant(c, 64, y, () => { text(c, name.toUpperCase(), 0, on ? 2 : 0, on ? 54 : 38, { font: HEAVY, fill: on ? "#2a0d08" : "#fff" }); text(c, time, 640, 0, 26, { align: "right", fill: on ? "#2a0d08" : "#fff" }); }); c.restore();
  });
  cover(c, 850, 96, 300); text(c, "Test Fixture", 850, 434, 26); text(c, "Lead guitar", 850, 484, 36, { font: HEAVY, fill: "#fff" }); text(c, "Expert", 1150, 484, 36, { font: HEAVY, fill: "#fff", align: "right" });
  rating(c, 857, 512, SONGS[PICK][2], LIGHT, undefined, 7); text(c, "Best 48,250", 850, 560, 24); starsRow(c, 1046, 552, 4, 10);
  c.fillStyle = "rgba(0,0,0,.72)"; c.fillRect(0, 652, 1280, 68); text(c, "Song 4 of 7", 60, 694, 22); hints(c, 686, [[0, "Play"], [1, "Back"], [2, "Sort"], [3, "Instrument"], [4, "Difficulty"]]);
}

/* ---------- Menu B: backstage ---------- */
function flightCase(c, x, y, w, h, name, on) {
  box(c, x + 8, y + 10, w, h, 8, "rgba(0,0,0,.55)"); box(c, x, y, w, h, 8, on ? linear(c, 0, y, 0, y + h, "#c8452a", "#8c2817") : linear(c, 0, y, 0, y + h, "#27312f", "#161d1c"), linear(c, 0, y, 0, y + h, "#e9efec", "#707b77"), 7);
  for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) oval(c, x + 6 + i * (w - 12), y + 6 + j * (h - 12), 15, 15, radial(c, x + 2 + i * (w - 12), y + 2 + j * (h - 12), 17, "#ffffff", "#77827e"));
  for (const p of [0.8, 0.9]) { box(c, x + w * p - 15, y + h * 0.3, 30, h * 0.4, 4, linear(c, 0, y, 0, y + h, "#dfe6e3", "#6c7773"), "#2a312f"); oval(c, x + w * p, y + h * 0.5, 7, 7, "#3a4340"); }
  c.save(); c.globalAlpha = on ? 1 : 0.8; text(c, name.toUpperCase(), x + 40, y + h * 0.5 + 19, 54, { font: HEAVY, fill: on ? "#fff6df" : "#d5ddda" }); c.restore();
}
function tape(c, x, y, w, angle) { c.save(); c.translate(x, y); c.rotate(angle); c.fillStyle = "#1b1b1a"; c.fillRect(-w / 2, -14, w, 28); c.fillStyle = "rgba(255,255,255,.07)"; for (let i = -w / 2; i < w / 2; i += 4) c.fillRect(i, -14, 1.4, 28); c.restore(); }
function backMain(c) {
  c.fillStyle = linear(c, 0, 0, 0, 720, "#3b4a45", "#26302d", "#121716"); c.fillRect(0, 0, 1280, 720);
  c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 3; for (let y = 0; y < 560; y += 46) { c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke(); for (let x = (y / 46) % 2 ? 0 : 60; x < 1280; x += 120) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 46); c.stroke(); } }
  c.fillStyle = linear(c, 0, 556, 0, 720, "#1b1a18", "#0a0a09"); c.fillRect(0, 556, 1280, 164);
  poly(c, [[930, 60], [1010, 60], [1280, 640], [560, 640]], linear(c, 0, 60, 0, 640, "rgba(255,214,140,.5)", "rgba(255,214,140,.04)")); box(c, 936, 0, 68, 60, 8, "#0c0f0e"); glow(c, 970, 62, 130, "#ffd68c", 0.9);
  wordmark(c, 770, 178, 92); MENU.forEach((name, i) => flightCase(c, 70 - (i % 2) * 16, 70 + i * 112, 560, 100, name, !i));
  // A guitar leaning on the wall, reduced to a few shapes
  c.save(); c.translate(985, 566); c.scale(0.84, 0.84); c.rotate(0.12); box(c, -13, -330, 26, 250, 4, linear(c, -13, 0, 13, 0, "#3a2114", "#7c4a2a", "#3a2114")); poly(c, [[-15, -330], [15, -330], [27, -398], [-9, -412]], "#a3331d");
  c.beginPath(); c.moveTo(-36, -128); c.bezierCurveTo(-92, -150, -84, -66, -56, -46); c.bezierCurveTo(-104, -22, -98, 66, 0, 64); c.bezierCurveTo(98, 66, 104, -22, 56, -46); c.bezierCurveTo(84, -76, 70, -130, 34, -112); c.quadraticCurveTo(16, -96, 0, -96); c.quadraticCurveTo(-18, -98, -36, -128); c.closePath(); c.fillStyle = linear(c, -90, -120, 90, 60, "#e4572e", "#8c2817"); c.fill(); c.strokeStyle = "#f3dfb4"; c.lineWidth = 4; c.stroke();
  for (const y of [-58, -18]) box(c, -28, y, 56, 16, 4, "#12100e", "#c9d1ce", 2); box(c, -30, 20, 60, 10, 3, "#d9e0dd"); c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 1; for (let i = -2; i <= 2; i += 1) { c.beginPath(); c.moveTo(i * 4, -330); c.lineTo(i * 6, 22); c.stroke(); } c.restore();
  hints(c, 686, [[0, "Select"], [1, "Back"], [2, "Search"]]);
}
function backSongs(c) {
  const next = random(9); for (let i = 0; i < 9; i += 1) { c.fillStyle = shade("#4a2f1c", -0.25 + next() * 0.3); c.fillRect(0, i * 82, 1280, 80); c.strokeStyle = "rgba(0,0,0,.16)"; c.lineWidth = 2; for (let j = 0; j < 5; j += 1) { const y = i * 82 + 10 + next() * 60; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(400, y + next() * 14 - 7, 800, y - next() * 14 + 7, 1280, y); c.stroke(); } c.fillStyle = "#150c07"; c.fillRect(0, i * 82 + 80, 1280, 3); }
  c.fillStyle = radial(c, 460, 300, 900, "rgba(255,206,130,.3)", "rgba(0,0,0,.3)", "rgba(0,0,0,.82)"); c.fillRect(0, 0, 1280, 720);
  c.strokeStyle = "#0b0b0a"; c.lineWidth = 13; c.beginPath(); c.moveTo(1290, 120); c.bezierCurveTo(1150, 40, 800, 10, 770, 170); c.bezierCurveTo(740, 350, 830, 560, 700, 740); c.stroke(); c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 3; c.stroke();
  c.save(); c.translate(390, 350); c.rotate(-0.025); c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(-300, -308, 624, 640); c.fillStyle = linear(c, 0, -320, 0, 320, "#fbf6e6", "#e6dcc0"); c.fillRect(-312, -320, 624, 640);
  text(c, "SETLIST", 0, -252, 52, { font: HAND, weight: "bold", align: "center", fill: "#1b1b1a" });
  SONGS.forEach(([name, time], i) => { const y = -182 + i * 68; if (i === PICK) { c.save(); c.globalCompositeOperation = "multiply"; c.fillStyle = "#ffd94a"; poly(c, [[-296, y - 36], [292, y - 42], [296, y + 16], [-290, y + 20]], "#ffd94a"); c.restore(); } text(c, name, -276, y, 32, { font: HAND, weight: "bold", fill: "#1b1b1a", max: 470 }); text(c, time, 280, y, 25, { font: HAND, align: "right", fill: "#6a2417" }); }); c.restore();
  tape(c, 98, 48, 130, -0.7); tape(c, 672, 34, 130, 0.65); tape(c, 100, 668, 120, 0.7); tape(c, 694, 640, 120, -0.72);
  c.save(); c.translate(1010, 262); c.rotate(0.05); c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(-142, -178, 304, 376); c.fillStyle = "#f7f4ea"; c.fillRect(-152, -190, 304, 376); cover(c, -134, -172, 268); text(c, SONGS[PICK][0], 0, 138, 25, { font: HAND, weight: "bold", align: "center", fill: "#1b1b1a", max: 280 }); c.restore();
  box(c, 846, 494, 340, 128, 8, "#151413", "#4a4742", 3); text(c, "Lead guitar, Expert", 868, 534, 28, { fill: "#fff" }); rating(c, 875, 560, SONGS[PICK][2], LIGHT, undefined, 6); text(c, "Best 48,250", 868, 602, 24); starsRow(c, 1052, 594, 4, 10);
  c.fillStyle = linear(c, 0, 640, 0, 720, "transparent", "rgba(0,0,0,.9)"); c.fillRect(0, 640, 1280, 80); hints(c, 690, [[0, "Play"], [1, "Back"], [2, "Sort"], [3, "Instrument"], [4, "Difficulty"]]);
}

/* ---------- Menu C: the neck is the menu ---------- */
function plates(c, items, pick, big) {
  const at = highway(c, STATES.normal, { bare: true, hy: -30, by: 560, hw: 390, k: 2.6, cx: big ? 640 : 470, far: 1.2 });
  const spots = items.map((item, i) => ({ item, z: (i - pick) * (big ? 0.2 : 0.17), on: i === pick })).filter(({ z }) => z > -0.1).reverse();
  for (const { item, z, on } of spots) {
    const [x, y, s] = at(0, z), w = 366 * s * 2, h = 82 * s; c.save(); c.globalAlpha = Math.min(1, 1.25 - z);
    if (on) { c.shadowColor = LIGHT; c.shadowBlur = 40; } box(c, x - w / 2, y - h / 2, w, h, 10 * s, on ? linear(c, 0, y - h / 2, 0, y + h / 2, "#fff6df", "#e8c987") : linear(c, 0, y - h / 2, 0, y + h / 2, "#34433f", "#18201e"), on ? "#fff" : "#7d8a86", 3 * s); c.shadowBlur = 0;
    text(c, item[0], big ? x : x - w * 0.46, y + 17 * s, 48 * s, { font: HEAVY, align: big ? "center" : "left", fill: on ? "#231409" : "#fff", max: w * 0.76 }); if (!big) text(c, item[1], x + w * 0.46, y + 12 * s, 32 * s, { align: "right", fill: on ? "#231409" : LIGHT }); c.restore();
  }
}
function neckBack(c) { c.fillStyle = linear(c, 0, 0, 0, 720, "#062422", "#0d3b37", "#1c1109", "#070505"); c.fillRect(0, 0, 1280, 720); glow(c, 640, 60, 560, "#ffb65a", 0.42); for (const [x, t] of [[120, 420], [1160, 860], [360, 250], [920, 1030]]) beam(c, x, -20, t, 640, 130, "#3fc2b2", 0.2); }
function neckMain(c) { neckBack(c); plates(c, MENU.map((m) => [m]), 0, true); wordmark(c, 60, 110, 74); c.fillStyle = linear(c, 0, 630, 0, 720, "transparent", "#050505"); c.fillRect(0, 630, 1280, 90); hints(c, 690, [[0, "Select"], [1, "Back"], [2, "Search"]]); text(c, "Strum to move", 50, 698, 22); }
function neckSongs(c) {
  neckBack(c); plates(c, SONGS, PICK, false); cover(c, 940, 80, 270); text(c, SONGS[PICK][0], 940, 396, 31, { font: HEAVY, fill: "#fff", max: 290 }); text(c, "Test Fixture", 940, 428, 24); text(c, "Lead guitar, Expert", 940, 478, 28, { fill: "#fff" }); rating(c, 947, 504, SONGS[PICK][2], LIGHT, undefined, 7); text(c, "Best 48,250", 940, 550, 24); starsRow(c, 1092, 542, 4, 10);
  c.fillStyle = linear(c, 0, 630, 0, 720, "transparent", "#050505"); c.fillRect(0, 630, 1280, 90); hints(c, 690, [[0, "Play"], [1, "Back"], [2, "Sort"], [3, "Instrument"], [4, "Difficulty"]]); wordmark(c, 40, 60, 38);
}

const OPTIONS = {
  hud: [{ id: "A", name: "Amp rig", draw: hudAmp }, { id: "B", name: "On the neck", draw: hudNeck }, { id: "C", name: "Stage show", draw: hudStage }],
  main: [{ id: "A", name: "Big type", draw: bigMain }, { id: "B", name: "Backstage", draw: backMain }, { id: "C", name: "Neck menu", draw: neckMain }],
  songs: [{ id: "A", name: "Big type", draw: bigSongs }, { id: "B", name: "Backstage", draw: backSongs }, { id: "C", name: "Neck menu", draw: neckSongs }],
};
