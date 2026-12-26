// Run with: node --test
import assert from "node:assert/strict";
import test from "node:test";
import { drawnTime, judge, none, pressTime } from "./calibration.mjs";
const beats = Array.from({ length: 24 }, (_, i) => 1000 + i * 600);
// sound: hidden sound delay, display and input: delays of the display and the device
for (const [sound, display, input] of [[0, 0, 0], [80, 10, 5], [5, 90, 20], [150, 40, 15], [-10, 30, 8]]) test(`sound ${sound}, display ${display}, input ${input}`, () => {
  const heard = (calibration) => beats.map((beat) => pressTime(beat + sound + input, calibration));
  const seen = (calibration) => beats.map((beat) => { const reached = beat - (drawnTime(0, calibration)); return pressTime(reached + display + input, calibration); });
  const calibration = { sound: judge(heard(none), beats, 250).median, picture: judge(seen(none), beats, 250).median };
  assert.deepEqual(calibration, { sound: sound + input, picture: display + input });
  assert.equal(judge(heard(calibration), beats, 150).mean, 0);
  assert.equal(judge(seen(calibration), beats, 150).mean, 0);
});
test("one bad strum does not move the median, and extra or missing strums are handled", () => {
  const strums = beats.map((beat) => beat + 30); strums[5] += 200; strums.push(1290); strums.splice(9, 2);
  const result = judge(strums, beats, 250);
  assert.equal(result.median, 30); assert.equal(result.matched, 22); assert.equal(result.valid, true);
});
test("too few strums are not valid", () => assert.equal(judge(beats.slice(0, 17), beats, 250).valid, false));
