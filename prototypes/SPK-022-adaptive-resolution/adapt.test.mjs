// Run with: node --test
import assert from "node:assert/strict";
import test from "node:test";
import { available, choose, pixels, steps } from "./adapt.mjs";
const run = async (time, longest = 2560) => { let clock = 0; const result = await choose({ choices: available(longest), now: () => clock, measure: async (size, ms) => { clock += ms; return time(size); } }); return { height: result.size[1], tookMs: result.tookMs }; };
// The MacBook of SPK-017: 4.8 ms at 720p, 10 at 1080p, 17.2 at 1440p
test("a computer like the MacBook gets a size within 75% of a frame", async () => assert.deepEqual(await run((size) => 0.35 + (pixels(size) / 1e6) * 4.6), { height: 1080, tookMs: 950 }));
test("a quick computer gets the largest", async () => assert.equal((await run((size) => 0.3 + pixels(size) / 4e6)).height, 1440));
test("a very slow computer gets the smallest", async () => assert.equal((await run((size) => 10 + (pixels(size) / 1e6) * 30)).height, 540));
test("a small display limits the choice", async () => assert.equal((await run(() => 1, 1920)).height, 1080));
test("a time that grows faster than expected is noticed", async () => { const { height, tookMs } = await run((size) => (size[1] > 1000 ? 14 : 4)); assert.equal(height, 900); assert.ok(tookMs <= 2000); });
test("steps have even sizes at 16:9", () => { for (const [width, height] of steps) assert.ok(width % 2 === 0 && Math.abs(width / height - 16 / 9) < 0.002); });
