// Minimizes the browser while an inaudible signal plays, and changes the audio output. Usage: node run.mjs edge|firefox
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import { openBrowser } from "../shared/windows-browser.mjs";

const web = createServer((request, response) => { response.setHeader("content-type", "text/html"); response.end(readFileSync(new URL("index.html", import.meta.url))); });
await new Promise((ready) => web.listen(0, "127.0.0.1", ready));
const name = process.argv[2];
const browser = await openBrowser(name, { timeoutMs: 58000 });
try {
  await browser.navigate(`http://localhost:${web.address().port}/`);
  await browser.focus();
  for (const pause of [false, true]) {
    await browser.evaluate(`begin(${pause})`, { gesture: true });
    await sleep(1000);
    browser.minimize();
    await sleep(6000);
    browser.restore();
    await sleep(1500);
    console.log(name, pause ? "pausing when hidden:" : "doing nothing:", JSON.stringify(await browser.evaluate("end()")));
  }
  console.log(name, "output change:", JSON.stringify(await browser.evaluate("changeOutput()", { gesture: true })));
} finally {
  await browser.close();
  web.close();
}
