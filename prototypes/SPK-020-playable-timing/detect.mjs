// Judges recordings of the audio clock. Usage: node detect.mjs results/jumps-edge.json ...
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Each returns the size of every change it sees above the limit, as [time, ms]
export function mean(readings, limit) { // As in the song clock of SPK-008, with another limit
  const found = [];
  let offset = readings[0][1], last = readings[0][0], recent = [];
  const begin = last;
  for (const [now, value] of readings) {
    const error = value - offset;
    const share = 1 - Math.exp((last - now) / Math.min(555, Math.max(now - begin, 1)));
    last = now;
    recent.push([now, error]);
    while (recent[0][0] < now - 200) recent.shift();
    const lasting = recent.reduce((sum, [, e]) => sum + e, 0) / recent.length;
    if (now - begin > 1000 && now - recent[0][0] > 160 && Math.abs(lasting) > limit) { found.push([now, lasting]); offset += lasting; recent = []; }
    else { offset += error * share; for (const reading of recent) reading[1] -= error * share; }
  }
  return found;
}
export function newest(readings, limit) {
  const found = [];
  let quietUntil = 1000;
  for (let i = 0; i < readings.length; i += 1) {
    const now = readings[i][0];
    if (now < quietUntil) continue;
    let before = -Infinity, after = -Infinity;
    for (let j = i; j >= 0 && readings[j][0] > now - 600; j -= 1) { if (readings[j][0] > now - 300) after = Math.max(after, readings[j][1]); else before = Math.max(before, readings[j][1]); }
    if (Math.abs(after - before) > limit) { found.push([now, after - before]); quietUntil = now + 600; }
  }
  return found;
}
const highest = (readings, from, to) => Math.max(...readings.filter(([at]) => at >= from && at < to).map(([, value]) => value));

export function judge(name, result) {
  const { losses, rate, baseLatency, ...calm } = result;
  const sizes = losses.lost.map((at) => highest(losses.readings, at + 700, at + 1300) - highest(losses.readings, at - 600, at));
  console.log(`== ${name}, clock lost: ${sizes.map((s) => s.toFixed(1)).join(", ")} ms`);
  for (const [kind, { readings }] of Object.entries(calm)) {
    const steps = readings.map(([, v]) => v);
    console.log(kind.padEnd(8), `spread ${(Math.max(...steps) - Math.min(...steps)).toFixed(1)} ms, change kept until the end ${(highest(readings, 7000, 8000) - highest(readings, 0, 1000)).toFixed(1)} ms`);
  }
  for (const [detector, find] of Object.entries({ mean, newest })) for (const limit of [4, 9, 12, 15, 18]) {
    const alarms = Object.entries(calm).map(([kind, { readings }]) => [kind, find(readings, limit).length]).filter(([, count]) => count);
    const found = find(losses.readings, limit);
    const big = losses.lost.filter((_, i) => Math.abs(sizes[i]) > 18);
    const missed = big.filter((at) => !found.some(([time]) => time >= at && time < at + 900)).length;
    console.log(detector.padEnd(7), `limit ${String(limit).padStart(2)}: false alarms ${alarms.length ? alarms.map((a) => a.join(" ")).join(", ") : "none"}; missed ${missed} of ${big.length} losses above 18 ms`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const file of process.argv.slice(2)) judge(file, JSON.parse(readFileSync(file)));
