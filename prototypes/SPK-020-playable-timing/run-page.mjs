// Opens the real page, chooses the keyboard, and presses the space bar during the first song. Usage: node run-page.mjs edge|firefox
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
const web = await serve();
const browser = await openBrowser(process.argv[2], { headless: true, timeoutMs: 60000 });
const click = (text) => browser.evaluate(`(() => { const button = [...document.querySelectorAll("button")].find(({ textContent }) => textContent === ${JSON.stringify(text)}); button?.click(); return Boolean(button); })()`, { gesture: true });
const clickWhenThere = async (text) => { for (let i = 0; i < 60; i += 1) { if (await click(text)) return; await new Promise((done) => setTimeout(done, 100)); } throw new Error(`No button: ${text}`); };
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-020-playable-timing/`);
  for (const text of ["Begin", "Play with the keyboard", "Start this one"]) await clickWhenThere(text);
  await browser.evaluate(`(() => { globalThis.keys = setInterval(() => dispatchEvent(new KeyboardEvent("keydown", { code: "Space" })), 600); return true; })()`);
  await clickWhenThere("Start this one").catch(() => {}); // Appears after about 19 seconds
  for (let i = 0; i < 200 && !(await browser.evaluate(`document.getElementById("report").textContent !== ""`)); i += 1) await new Promise((done) => setTimeout(done, 100));
  const { way, name, tests: [{ mode, valid, matched, strums, deviation, latency }] } = JSON.parse(await browser.evaluate(`document.getElementById("report").textContent`));
  console.log(process.argv[2], "real page:", JSON.stringify({ way, name, mode, valid, matched, strums, deviation, latency }));
} finally { await browser.close(); web.close(); }
