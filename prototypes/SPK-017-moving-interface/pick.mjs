// The guitar pick with the multiplier, drawn on one small canvas. As page elements with CSS glows, it made Edge pause for up to
// 0.25 seconds when the color changed. Here every number and glow is drawn once, at the start. Numbers do not move, as the owner prefers.
const OUTER = new Path2D("M52 111C27 90 2 56 2 30C2 8 26 1 52 1S102 8 102 30C102 56 77 90 52 111Z"), INNER = new Path2D();
// The inside, enlarged by 5% around its center for a thinner border
INNER.addPath(new Path2D("M52 104C30 84 9 53 9 31C9 13 30 8 52 8S95 13 95 31C95 53 74 84 52 104Z"), new DOMMatrix([1.05, 0, 0, 1.05, 52 * -0.05, 54 * -0.05]));
// Each look: light, middle, deep, and the color of the side
const LOOKS = { 1: ["#ffffff", "#d3d9db", "#8d969a", "#3b4043"], 2: ["#fff3a6", "#ffa51f", "#f04a00", "#6b1c00"], 3: ["#e2ffd0", "#3fe857", "#0b9a30", "#04401a"], 4: ["#fdf0ff", "#d07bff", "#8f2ff2", "#330a66"], star: ["#efffff", "#4fc8ff", "#0b7fe0", "#04305e"] };
const SCALE = 3, PAD = 14, WIDE = (104 + PAD * 2) * SCALE, HIGH = (112 + PAD * 2) * SCALE;
const FONT = "56px Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif", SMALL = FONT.replace("56px", "23px");

export function createPick(canvas) {
  const layer = () => { const c = document.createElement("canvas"); c.width = WIDE; c.height = HIGH; const x = c.getContext("2d"); x.setTransform(SCALE, 0, 0, SCALE, PAD * SCALE, PAD * SCALE); return x; };
  const fade = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [at, color] of stops) g.addColorStop(at, color); return g; };
  canvas.width = WIDE; canvas.height = HIGH; const out = canvas.getContext("2d");
  const rim = layer(); rim.fillStyle = "#c3cacc"; rim.fill(OUTER);
  const gold = layer(); gold.shadowColor = "#ffb400"; gold.shadowBlur = 6 * SCALE; gold.fillStyle = fade(gold, 0, 0, 73, 112, [[0, "#fff2b0"], [0.3, "#f3b41e"], [0.55, "#a86c06"], [0.75, "#ffd24d"], [1, "#b87a0a"]]); gold.fill(OUTER);
  const numbers = {};
  for (const [value, look] of [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ...["2", "4", "6", "8"].map((v) => [v, "star"])]) {
    const c = layer(), [light, middle, deep, side] = LOOKS[look]; c.font = FONT; const wide = c.measureText(value).width; c.font = SMALL; const x = c.measureText("x").width, left = 51 - (wide + x + 3) / 2, at = left + x + 3;
    c.fillStyle = "#000"; c.fillText("x", left, 65); c.fillStyle = "#c3cacc"; c.fillText("x", left, 63); c.font = FONT;
    c.save(); c.shadowColor = middle; c.shadowBlur = 9 * SCALE; c.fillStyle = deep; c.fillText(value, at, 63); c.fillText(value, at, 63); c.restore();
    for (let i = 5; i > 0; i -= 0.5) { c.fillStyle = i > 4 ? "#000" : side; c.fillText(value, at + i, 63 + i); }
    c.fillStyle = fade(c, 0, 17, 0, 64, [[0, light], [0.45, middle], [1, deep]]); c.fillText(value, at, 63); c.globalAlpha = 0.7; c.strokeStyle = light; c.lineWidth = 0.8; c.strokeText(value, at, 63);
    numbers[value + look] = c.canvas;
  }
  let shine = 0, level = 0, before = 0;
  return {
    draw({ value, look, gauge, perfect, time }) {
      const step = Math.min(0.05, Math.max(0, time - before)); before = time; shine += ((perfect ? 1 : 0) - shine) * Math.min(1, step * 9); level += (gauge - level) * Math.min(1, step * 18);
      out.setTransform(1, 0, 0, 1, 0, 0); out.clearRect(0, 0, WIDE, HIGH); out.drawImage(rim.canvas, 0, 0); out.globalAlpha = shine; out.drawImage(gold.canvas, 0, 0); out.globalAlpha = 1;
      out.setTransform(SCALE, 0, 0, SCALE, PAD * SCALE, PAD * SCALE); out.fillStyle = "#0c0e0f"; out.fill(INNER); out.save(); out.clip(INNER); out.globalAlpha = 0.3; out.fillStyle = LOOKS[look][2]; out.fillRect(0, 107 - 102 * level, 104, 102 * level); out.restore();
      out.setTransform(1, 0, 0, 1, 0, 0); out.drawImage(numbers[value + look], 0, 0);
    },
  };
}
