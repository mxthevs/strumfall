import { setSize } from "./scene.mjs";

const round = (value, digits = 2) => +value.toFixed(digits);
function spread(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (part) => round(sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))]);
  return { median: at(0.5), p99: at(0.99), max: at(1) };
}
const nextFrame = () => new Promise(requestAnimationFrame);

// Draws at the display's rate for the given seconds, then at full speed for two more
export async function measure(renderer, load, seconds, { stage = document.body, size = [1920, 1080] } = {}) {
  const { create } = await import(`./${renderer}.mjs`);
  setSize(...size);
  stage.querySelector("canvas")?.remove();
  const canvas = stage.appendChild(document.createElement("canvas"));
  const view = create(canvas, 300 * load, 2000 * load);
  await view.ready?.();
  const { gl } = view;
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const pending = [];
  const gpu = [];
  const script = [];
  const gaps = [];
  let last;
  let hidden = document.hidden;
  const start = performance.now();
  for (let now = await nextFrame(); now - start < (seconds + 1) * 1000; now = await nextFrame()) {
    const measuring = now - start > 1000; // The first second is warm-up
    if (measuring && last) gaps.push(now - last);
    last = now;
    hidden ||= document.hidden;
    const query = timer && measuring && pending.length < 8 ? gl.createQuery() : null;
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    const before = performance.now();
    view.render((now - start) / 1000);
    if (measuring) script.push(performance.now() - before);
    if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); pending.push(query); }
    while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const done = pending.shift();
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(done, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(done);
    }
  }
  // Full speed: draw without waiting for the display. Reading a pixel forces the GPU to finish.
  // At light load the GPU lowers its clock, so the paced GPU times above are not comparable.
  const pixel = new Uint8Array(4);
  const finish = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  const bursts = [];
  const burstStart = performance.now();
  let time = seconds + 1;
  while (performance.now() - burstStart < 2000) {
    const before = performance.now();
    for (let i = 0; i < 20; i += 1) { view.render(time); time += 1 / 180; finish(); }
    if (before - burstStart > 700) bursts.push((performance.now() - before) / 20);
    await new Promise((done) => setTimeout(done));
  }
  const interval = spread(gaps);
  const error = gl.getError();
  const drawn = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  gl.getExtension("WEBGL_lose_context")?.loseContext(); // Frees this scene before the next one
  return { renderer, load, frames: gaps.length, intervalMs: interval, meanMs: round(gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length, 3), missedPercent: round((100 * gaps.filter((gap) => gap > interval.median * 1.5).length) / gaps.length), over16_7ms: gaps.filter((gap) => gap > 17.5).length, scriptMs: spread(script), pacedGpuMs: spread(gpu), fullSpeedMs: spread(bursts), glError: error, visibility: hidden ? "hidden" : "visible", size: drawn };
}
