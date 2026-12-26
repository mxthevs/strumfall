// Serves the moving prototypes.
// Usage: node run.mjs                               opens at http://localhost:4182
//        node run.mjs --shots <folder>              checks alignment and saves pictures from Edge, without a window
//        node run.mjs --measure edge|firefox        measures frames in a visible window at 1920 x 1080 for about 40 seconds
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { openBrowser } from "../shared/windows-browser.mjs";

const { values } = parseArgs({ options: { shots: { type: "string" }, measure: { type: "string" } } });
const web = createServer((request, response) => {
  const path = request.url.split("?")[0], name = path === "/" ? "/index.html" : path;
  const file = name.includes("..") ? null : name.startsWith("/three/") ? new URL(`node_modules${name}`, import.meta.url) : /^\/\w+\.(mjs|html)$/.test(name) ? new URL(`.${name}`, import.meta.url) : null;
  if (!file || !existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader("content-type", name.endsWith(".html") ? "text/html" : "text/javascript"); // Local runs use the installed Three.js, so they need no network
  const body = readFileSync(file); response.end(name === "/index.html" ? body.toString().replaceAll("https://cdn.jsdelivr.net/npm/three@0.188.0/", "./three/") : body);
});
await new Promise((ready) => web.listen(values.shots || values.measure ? 0 : 4182, "127.0.0.1", ready));
const address = `http://localhost:${web.address().port}/`;
if (values.shots) {
  const problems = [];
  const browser = await openBrowser("edge", { headless: true, timeoutMs: 115000, onEvent: ({ method, params }) => { if (method === "Runtime.exceptionThrown") problems.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text); if (method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(params.type)) problems.push(params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 900)); } });
  const size = (width, height) => browser.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  const save = async (name, clip) => writeFileSync(`${values.shots}/${name}.png`, Buffer.from((await browser.send("Page.captureScreenshot", { format: "png", ...(clip && { clip }) })).data, "base64"));
  try {
    await browser.send("Runtime.enable"); await size(1280, 720); await browser.navigate(address);
    for (let i = 0; i < 40 && !(await browser.evaluate("Boolean(window.proto)")); i += 1) await sleep(250);
    if (problems.length) console.log("Problems:", problems.join("\n"));
    // Fill the window with the stage, and move time by hand so that pictures repeat
    await browser.evaluate(`(document.head.insertAdjacentHTML("beforeend", "<style>#stage{position:fixed!important;inset:0;z-index:9;width:100vw}.screen{transition:none!important}</style>"), true)`);
    const at = (moment, seconds) => browser.evaluate(`(() => { const g = proto.game; g.stop(); proto.moment("${moment === "whammy" ? "well" : moment}"); if ("${moment}" === "whammy") { g.state.time = 11.8; g.settle(); } for (let t = 0; t < ${seconds}; t += 1 / 60) { g.step(1 / 60); g.render(); } g.resize(); g.render(); return JSON.stringify({ streak: g.state.streak, rock: +g.state.rock.toFixed(2), star: +g.state.star.toFixed(1), active: g.state.active }); })()`);
    console.log("Fret centers and the thick line, as parts of the screen height:", await browser.evaluate(`JSON.stringify([-2, 0, 2].map((x) => proto.game.highway.project(x, 0, 0)).concat([[0, proto.game.highway.project(0, 0, -0.2)[1]], [0, proto.game.highway.project(0, 0, 0.2)[1]]]).map((p) => p.map((v) => +v.toFixed(4))))`));
    for (const [name, moment, seconds, style, pattern, streak] of [["m1", "fail", 1.2, "round", "thorns", 0], ["m2", "well", 1.2, "round", "thorns", 12], ["m3", "well", 1.2, "block", "thorns", 22], ["m4", "combo", 1.2, "round", "thorns", 412], ["star", "star", 1.1, "round", "thorns", 138]]) {
      await browser.evaluate(`(proto.open("hud"), proto.noFail(${name === "m3"}), proto.shape("${style}"), proto.carve("${pattern}"), true)`); await at(moment, 0); await browser.evaluate(`(proto.game.state.streak = ${streak}, (() => { for (let t = 0; t < ${seconds}; t += 1 / 60) { proto.game.step(1 / 60); proto.game.render(); } })(), true)`); await sleep(400); await save(name); await save(`${name}-panel`, { x: 890, y: 335, width: 350, height: 140, scale: 1.6 });
    }
    await browser.evaluate("(proto.noFail(false), true)");
    // Close-ups at 2560 x 1440, to compare the details with the references
    await size(2560, 1440); await browser.evaluate(`(proto.open("hud"), proto.carve("thorns"), true)`);
    for (const [name, moment, seconds, style] of [["near-round", "well", 1.05, "round"], ["near-star", "well", 3.05, "round"], ["near-block", "well", 1.05, "block"], ["near-block-star", "well", 3.05, "block"], ["near-whammy", "whammy", 0.75, "round"], ["near-whammy-block", "whammy", 0.75, "block"], ...["round", "block"].flatMap((style) => [["strum", 1.02], ["star", 3.72], ["whammy", 6.1], ["under", 7.75]].map(([name, seconds]) => [`open-${name}-${style}`, "open", seconds, style]))]) { await browser.evaluate(`(proto.shape("${style}"), true)`); await sleep(150); await at(moment, seconds); await sleep(300); await save(name, { x: 660, y: 560, width: 1240, height: 740, scale: 0.8 }); }
    await size(1280, 720);
    await browser.evaluate(`(proto.open("main"), true)`); await sleep(500); await save("main"); await save("logo", { x: 60, y: 40, width: 540, height: 200, scale: 2 }); await sleep(2500); await save("main-later");
    // The brightest point of the background over 60 seconds decides how readable white text is
    console.log("Lowest contrast of white text on the background:", await browser.evaluate(`(() => { const c = document.getElementById("liquid"), gl = c.getContext("webgl"), p = new Uint8Array(640 * 360 * 4); let top = 0; for (let t = 0; t < 60; t += 2) { proto.liquid.draw(20 + t); gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, p); for (let i = 1; i < p.length; i += 4) top = Math.max(top, p[i]); } const v = top / 255, l = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return (1.05 / (l + 0.05)).toFixed(1) + " to 1, brightest gray " + top; })()`));
    await browser.evaluate(`(proto.open("songs"), true)`); await sleep(300); await save("songs-start"); await sleep(3200); await save("songs-slide");
    await browser.evaluate(`(proto.list.go(18), true)`); await sleep(700); await save("songs-middle"); await browser.evaluate(`(proto.list.go(0), true)`); await sleep(900); await save("songs-top");
    await browser.evaluate(`(document.head.lastElementChild.remove(), proto.open("hud"), true)`);
    for (const [w, h] of [[400, 800], [720, 900], [1440, 1000]]) { await size(w, h); await sleep(700); await save(`page-${w}`); console.log(w, "sideways scroll:", await browser.evaluate("document.documentElement.scrollWidth > innerWidth")); }
    if (problems.length) console.log("Problems:", [...new Set(problems)].join("\n")); else console.log("No errors or warnings");
  } finally { await browser.close(); web.close(); }
} else if (values.measure) {
  const browser = await openBrowser(values.measure, { timeoutMs: 100000 });
  try {
    await browser.navigate(address); for (let i = 0; i < 40 && !(await browser.evaluate("Boolean(window.proto)")); i += 1) await sleep(250);
    await browser.focus(); await browser.evaluate(`(document.head.insertAdjacentHTML("beforeend", "<style>#stage{position:fixed!important;inset:0;z-index:9;width:min(100vw,177.78vh)}</style>"), true)`); await sleep(1200);
    await browser.evaluate("(proto.game.highway.resize(1920, 1080), true)");
    const watch = (seconds) => browser.evaluate(`new Promise((done) => { const gaps = []; let last = 0; const go = (now) => { if (last) gaps.push(now - last); last = now; if (gaps.reduce((a, b) => a + b, 0) < ${seconds * 1000}) requestAnimationFrame(go); else { gaps.sort((a, b) => a - b); const usual = gaps[gaps.length >> 1]; done({ fps: +(1000 * gaps.length / gaps.reduce((a, b) => a + b, 0)).toFixed(1), p99: +gaps[Math.floor(gaps.length * .99)].toFixed(1), longest: +gaps.at(-1).toFixed(1), late: gaps.filter((g) => g > usual * 1.5).length, frames: gaps.length }); } }; requestAnimationFrame(go); })`);
    console.log(values.measure, "canvas", await browser.evaluate(`document.querySelector("canvas").width + " x " + document.querySelector("canvas").height`));
    for (const moment of ["well", "star", "fail", "open"]) { await browser.evaluate(`(proto.moment("${moment}"), true)`); await sleep(700); console.log(moment, JSON.stringify(await watch(7))); }
    await browser.evaluate(`(proto.open("songs"), window.roll = setInterval(() => proto.list.move(proto.list.current().title.includes("40") ? -39 : 1), 160), true)`); await sleep(500); console.log("scrolling songs", JSON.stringify(await watch(5)));
    console.log("In front until the end:", browser.isInFront());
  } finally { await browser.close(); web.close(); }
} else console.log("Open http://localhost:4182");
