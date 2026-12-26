// Runs the short version in a Windows browser window, or headless with --headless. Usage: node run.mjs edge|firefox [--headless]
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
const web = await serve();
const browser = await openBrowser(process.argv[2], { headless: process.argv.includes("--headless"), timeoutMs: 110000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/SPK-022-adaptive-resolution/?short&width=2560`);
  for (let i = 0; i < 50 && !(await browser.evaluate("typeof run === 'function'")); i += 1) await new Promise((done) => setTimeout(done, 100));
  const { graphics, canvasWidth, choice, changes: { list, ...changes }, visible, costs, songs } = await browser.evaluate("run()", { gesture: true });
  console.log(process.argv[2], graphics, canvasWidth, "\nchoice", JSON.stringify(choice), "\nchanges", JSON.stringify(changes), JSON.stringify(list.slice(0, 7)), "\nvisible", JSON.stringify(visible));
  for (const [name, cost] of Object.entries(costs)) console.log("  ", name, JSON.stringify(cost));
  for (const { tried, ...song } of songs) console.log("song", JSON.stringify(song));
} finally { await browser.close(); web.close(); }
