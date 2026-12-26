// Run with: node --test
import assert from "node:assert/strict";
import test from "node:test";
import { createJudge, denseChart, LOOP, presses } from "./chart.mjs";
import { judgeClock, judgeFrames, judgeMemory } from "./verdict.mjs";

test("the simulated player hits about 97% of the notes, and only with the right frets", () => {
  const notes = denseChart(), judge = createJudge(notes), wrong = createJudge(notes), list = presses(notes, 300);
  let hits = 0;
  for (const { at, lanes } of list) { if (judge.strum(at, new Set(lanes))) hits += 1; wrong.strum(at, new Set([0, 1, 2, 3])); }
  assert.ok(hits / list.length > 0.99, `${hits} of ${list.length}`);
  assert.ok(Math.abs(list.length / ((notes.length * 300) / LOOP) - 0.97) < 0.02);
  assert.equal(wrong.hits, 0);
});
const frames = (count, gap, every, slow) => Array.from({ length: count }, (_, i) => (every && i % every === 0 ? slow : gap));
test("frames", () => {
  assert.equal(judgeFrames(frames(6000, 16.67)).ok, true);
  assert.equal(judgeFrames(frames(6000, 16.67, 50, 33.3)).ok, false);
  assert.equal(judgeFrames(frames(6000, 20)).ok, false);
});
const clock = (error) => Array.from({ length: 6000 }, (_, i) => { const now = i * 16.67; return [now, now + 500 + ((i * 7) % 11) - 5, now + 500 + error(i)]; });
test("the clock", () => {
  assert.equal(judgeClock(clock(() => 0.5)).ok, true);
  assert.equal(judgeClock(clock((i) => (i % 50 === 0 ? 5 : 0))).ok, false);
});
test("memory", () => {
  const memory = (rise) => Array.from({ length: 30 }, (_, i) => [i * 10, 400 + rise * i + (i % 3) * 20]);
  assert.equal(judgeMemory(memory(0), 300).ok, true);
  assert.equal(judgeMemory(memory(5), 300).ok, false);
  assert.equal(judgeMemory(memory(5), 20).ok, null);
});
