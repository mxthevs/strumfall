// Serves the mockups. Usage: node serve.mjs            opens at http://localhost:4181
//                            node serve.mjs --shots <folder>   saves pictures of every option from Edge instead
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { parseArgs } from "node:util";
import { openBrowser } from "../shared/windows-browser.mjs";

const { values } = parseArgs({ options: { shots: { type: "string" } } });
const types = { "/": ["index.html", "text/html"], "/draw.js": ["draw.js", "text/javascript"] };
const web = createServer((request, response) => {
  const file = types[request.url];
  if (!file) { response.writeHead(404).end(); return; }
  response.setHeader("content-type", file[1]); response.end(readFileSync(new URL(file[0], import.meta.url)));
});
await new Promise((ready) => web.listen(values.shots ? 0 : 4181, "127.0.0.1", ready));
if (!values.shots) console.log("Open http://localhost:4181");
else {
  const browser = await openBrowser("edge", { headless: true, timeoutMs: 110000 });
  const size = (width, height) => browser.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  const save = async (name) => writeFileSync(`${values.shots}/${name}.png`, Buffer.from((await browser.send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  try {
    await size(1280, 720); await browser.navigate(`http://localhost:${web.address().port}/`);
    // Draws one option at full size over the page, and reports how long drawing took
    const alone = (group, i, state, style, w = 1280) => browser.evaluate(`(() => { let k = document.getElementById("alone"); if (!k) { k = document.createElement("canvas"); k.id = "alone"; k.style = "position:fixed;inset:0;width:100vw;z-index:9"; document.body.append(k); } k.width = ${w}; k.height = ${w * 9 / 16}; const c = k.getContext("2d"); c.setTransform(${w / 1280}, 0, 0, ${w / 1280}, 0, 0); OPTIONS.${group}[${i}].draw(c, STATES.${state}, "${style}"); return true; })()`);
    for (const group of ["hud", "main", "songs"]) for (let i = 0; i < 3; i += 1) { await alone(group, i, "normal", "round"); await save(`${group}-${"ABC"[i]}`); }
    for (let i = 0; i < 3; i += 1) for (const [state, style] of [["star", "block"], ["danger", "round"]]) { await alone("hud", i, state, style); await save(`hud-${"ABC"[i]}-${state}`); }
    for (const kind of ["protan", "deutan", "tritan"]) { await alone("hud", 0, "normal", "round"); await browser.evaluate(`document.getElementById("alone").style.filter = "url(#${kind})", true`); await save(`vision-${kind}`); }
    await browser.evaluate(`document.getElementById("alone").remove(), true`);
    for (const [w, h] of [[400, 800], [720, 900], [1440, 1200]]) { await size(w, h); await new Promise((done) => setTimeout(done, 500)); await save(`page-${w}`); console.log(w, "sideways scroll:", await browser.evaluate("document.documentElement.scrollWidth > innerWidth")); }
    await size(2560, 1440); await alone("hud", 1, "normal", "round", 2560); await save("large");
  } finally { await browser.close(); web.close(); }
}
