// Runs the page as a person does: one real click on Start, with Safari's rule for starting sound imitated. Usage: node run-click.mjs edge
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
const web = await serve();
const browser = await openBrowser(process.argv[2] ?? "edge", { headless: true, timeoutMs: 170000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-019-audio-variants/`);
  await browser.evaluate(`import("./safari-rule.mjs").then(() => { document.getElementById("start").click(); return true; })`, { gesture: true });
  const text = () => browser.evaluate(`document.getElementById("status").textContent`);
  let last = ""; let since = Date.now();
  for (;;) {
    const now = await text();
    if (now !== last) { console.log(now); last = now; since = Date.now(); }
    if (/^Finished/.test(now)) break;
    if (Date.now() - since > 25000) { console.log("STUCK for 25 seconds"); break; }
    await new Promise((done) => setTimeout(done, 300));
  }
  console.log(await browser.evaluate(`(() => { const text = document.getElementById("report").textContent; if (!text) return "no report"; const { songs, laterSound } = JSON.parse(text); return JSON.stringify({ laterSound, songs: songs.map(({ title, fallback, passed, error }) => [title, fallback, passed, error]) }); })()`));
} finally { await browser.close(); web.close(); }
