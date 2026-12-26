// Measures every scene on computers that agents cannot reach, and saves the report with the hosted page.
// Each playing scene runs at the display's rate, then for two seconds at full speed, which shows how much room is left.
const FULL = [1920, 1080];
const cases = [
  ["Going well", "well", "round", 6, FULL], ["Star power", "star", "round", 6, FULL], ["About to fail", "fail", "round", 6, FULL], ["Open notes", "open", "round", 6, FULL],
  ["Going well, rectangular", "well", "block", 6, FULL], ["Open notes, rectangular", "open", "block", 6, FULL],
  ["Star power, 720p", "star", "round", 6, [1280, 720]], ["Star power, 1440p", "star", "round", 6, [2560, 1440]],
  ["Scrolling the song list", null, null, 6, null], ["One minute of play", "well", "round", 60, FULL],
];
const round = (value, digits = 2) => +value.toFixed(digits), nextFrame = () => new Promise(requestAnimationFrame), wait = (ms) => new Promise((done) => setTimeout(done, ms));
const spread = (values) => { const sorted = [...values].sort((a, b) => a - b), at = (part) => round(sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))]); return { median: at(0.5), p99: at(0.99), max: at(1) }; };

async function watch(seconds) {
  const gaps = []; let hidden = document.hidden, last = 0; const start = performance.now();
  for (let now = await nextFrame(); now - start < (seconds + 1) * 1000; now = await nextFrame()) { if (last && now - start > 1000) gaps.push(now - last); last = now; hidden ||= document.hidden; } // The first second is warm-up
  if (!gaps.length) throw new Error("No frames were drawn");
  const intervalMs = spread(gaps), total = gaps.reduce((sum, gap) => sum + gap, 0);
  return { fps: round((1000 * gaps.length) / total, 1), frames: gaps.length, intervalMs, latePercent: round((100 * gaps.filter((gap) => gap > intervalMs.median * 1.5).length) / gaps.length), below60: gaps.filter((gap) => gap > 17.5).length, visibility: hidden ? "hidden" : "visible" };
}
// Draws without waiting for the display. Reading a pixel forces the graphics card to finish. It is done once for every 30 frames, because the
// read itself can take over 10 ms in Firefox.
async function fullSpeed(game) {
  const gl = game.highway.renderer.getContext(), pixel = new Uint8Array(4), times = [], start = performance.now();
  while (performance.now() - start < 2000) {
    const before = performance.now(); for (let i = 0; i < 30; i += 1) { game.step(1 / 180); game.render(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    if (before - start > 500) times.push((performance.now() - before) / 30); await wait(0);
  }
  return times.length ? spread(times) : null;
}

export async function createTest({ box, frame, game, list, view, controls }) {
  const $ = (name) => box.querySelector(`[data-test=${name}]`), short = new URLSearchParams(location.search).has("short"); // For checking the page itself
  const gl = game.highway.renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
  const report = { test: "moving interface", version: "2, only the scene is multisampled", browser: navigator.userAgent, graphics: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), screen: [screen.width, screen.height, devicePixelRatio], cores: navigator.hardwareConcurrency };
  let db = null; const ready = Promise.race([Promise.resolve(globalThis.claude?.use?.("db") ?? null), wait(10000).then(() => null)]).catch(() => null).then((found) => { db = found; });
  const save = async () => { $("report").textContent = JSON.stringify(report, null, 2); if (!db) return false; try { await db.doc(`runs/${report.id}`).set(JSON.parse(JSON.stringify(report))); return true; } catch (error) { report.saveError = String(error.code ?? error.name); return false; } };
  const show = (name, r) => { const row = $("results").tBodies[0].insertRow(); for (const text of r.error ? [name, r.error, "", "", ""] : [name, r.fps.toFixed(1), `${r.latePercent}%`, `${r.intervalMs.max.toFixed(1)} ms`, r.fullSpeedMs ? `${r.fullSpeedMs.median} ms` : "–"]) row.insertCell().textContent = text; };

  $("start").onclick = async () => {
    const before = { ...view }; $("start").disabled = true; $("copy").hidden = true; $("status").textContent = "Starting.";
    Object.assign(report, { id: `r${Date.now()}`, at: new Date().toISOString(), finished: false, results: [] }); $("results").tBodies[0].replaceChildren(); $("results").hidden = false;
    try { await frame.requestFullscreen(); report.fullscreen = true; } catch { report.fullscreen = false; frame.scrollIntoView(); }
    await ready; await wait(1500); // The full-screen animation would disturb the first case
    controls.noFail(false); let saved = false, left = false;
    for (const [i, [name, moment, style, seconds, size]] of cases.entries()) {
      $("status").textContent = `Running ${i + 1} of ${cases.length}: ${name}`; let result;
      try {
        if (moment) {
          controls.open("hud"); controls.shape(style); controls.moment(moment); game.highway.resize(...size); result = await watch(short ? 1 : seconds);
          const canvas = game.highway.renderer.domElement; result.size = [canvas.width, canvas.height]; if (canvas.width !== size[0]) result.resized = true;
          game.stop(); await nextFrame(); result.fullSpeedMs = await fullSpeed(game);
        } else {
          controls.open("songs"); let steps = 0; const roll = setInterval(() => { steps += 1; list.move(steps % 40 ? 1 : -39); }, 160); try { result = await watch(short ? 1 : seconds); } finally { clearInterval(roll); }
        }
      } catch (error) { result = { error: String(error.message).slice(0, 200) }; }
      left ||= report.fullscreen && !document.fullscreenElement; report.results.push({ name, ...result }); show(name, result); saved = await save();
    }
    report.finished = true; report.leftFullscreen = left; saved = await save(); if (document.fullscreenElement) await document.exitFullscreen();
    controls.noFail(before.noFail); controls.shape(before.style); controls.moment(before.moment); controls.open(before.screen); await wait(300); game.resize();
    const again = left || report.results.some((r) => r.visibility === "hidden" || r.resized) ? "Finished, but the page was hidden or left full screen. Please run it again." : "Finished.";
    $("status").textContent = `${again} ${saved ? "The report is saved. Tell Claude that the test is done." : "The report could not be saved. Press Copy report and paste it to Claude."}`;
    $("copy").hidden = false; $("start").disabled = false; $("start").textContent = "Run it again"; box.scrollIntoView({ block: "center" });
  };
  $("copy").onclick = async () => { try { await navigator.clipboard.writeText($("report").textContent); $("copy").textContent = "Copied"; } catch { $("copy").textContent = "Open Report below and copy it"; } };
}
