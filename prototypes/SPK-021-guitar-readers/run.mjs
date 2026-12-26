// Tests the page with a simulated guitar. Usage: node run.mjs edge|firefox hid|usb|gamepad|double...
//   double reports every press twice, to prove that the check notices it.
import assert from "node:assert/strict";
import { openBrowser } from "../shared/windows-browser.mjs";
import { serve } from "../shared/serve.mjs";
import { pair, waiting } from "./analysis.mjs";

// Even gaps of 4 ms make a press wait 3.96 ms at the 99th percentile. One late reader is found by its difference
assert.equal(waiting(Array.from({ length: 1001 }, (_, i) => i * 4)).waitMs.p99, 3.96);
const actions = Array.from({ length: 40 }, (_, i) => ({ control: i % 4 < 2 ? "green" : "red", down: i % 2 === 0, time: i * 50 }));
assert.equal(pair(actions, actions.slice(1).map((action) => ({ ...action, time: action.time + 7 }))).medianMs, 7);

const [name, ...ways] = process.argv.slice(2);
const web = await serve();
const browser = await openBrowser(name, { headless: true, timeoutMs: 110000 });
try {
  for (const way of ways) {
    const address = `http://localhost:${web.address().port}/SPK-021-guitar-readers/simulate.html?simulate=${way}`;
    await browser.navigate(address);
    const { movements, delays, worker, isolated } = await browser.evaluate(`(async () => { while (!globalThis.check) await new Promise((done) => setTimeout(done, 20)); return check(); })()`);
    const failed = movements.filter(({ ok }) => !ok);
    console.log(name, way, `movements ok: ${movements.length - failed.length}, failed tries: ${failed.length}`, JSON.stringify(failed.slice(0, 2)), "isolated:", isolated, "worker has:", JSON.stringify(worker));
    if (!delays) continue;
    console.log(name, way, JSON.stringify(delays));
    await browser.navigate(`${address}&again`);
    const { remembered, readable } = await browser.evaluate(`(async () => { while (!globalThis.check) await new Promise((done) => setTimeout(done, 20)); return check(); })()`);
    console.log(name, way, "after a restart:", JSON.stringify({ remembered, readable }));
  }
} finally { await browser.close(); web.close(); }
