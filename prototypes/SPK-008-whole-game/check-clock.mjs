// Replays recorded clock readings through different song clocks, with and without added jumps.
// Usage: node check-clock.mjs <trace.json>...     Traces come from run.mjs --trace.
import { readFileSync } from "node:fs";
import { createSongClock } from "./clock.mjs";

const at = (sorted, part) => sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))];
// The true offset: a straight line through the raw readings, so the trace must not contain a jump of its own
function line(trace) {
  const mx = trace.reduce((sum, [now]) => sum + now, 0) / trace.length;
  const my = trace.reduce((sum, [now, audio]) => sum + audio - now, 0) / trace.length;
  const slope = trace.reduce((sum, [now, audio]) => sum + (now - mx) * (audio - now - my), 0) / trace.reduce((sum, [now]) => sum + (now - mx) ** 2, 0);
  return (now) => my + slope * (now - mx);
}
const variants = { "slow only": { jumpMs: Infinity }, "jump 2.5 ms in 120 ms": { jumpMs: 2.5, watchMs: 120 }, "jump 4 ms in 120 ms": { jumpMs: 4, watchMs: 120 }, "jump 4 ms in 200 ms": { jumpMs: 4, watchMs: 200 }, "jump 5 ms in 200 ms": { jumpMs: 5, watchMs: 200 } };
for (const file of process.argv.slice(2)) {
  const trace = JSON.parse(readFileSync(file, "utf8"));
  const truth = line(trace.slice(100));
  console.log(`\n${file.split("/").at(-1)}: ${trace.length} readings`);
  for (const [name, options] of Object.entries(variants)) {
    const cells = [];
    for (const jump of [0, 7, -7, 30]) {
      const clock = createSongClock(options);
      const jumpAt = trace[0][0] + 20000.5;
      const errors = [];
      let recovered = 0;
      for (const [now, audio] of trace) {
        const shift = now > jumpAt ? jump : 0;
        const error = Math.abs(clock.update(now, audio + shift) - now - truth(now) - shift);
        if (now - trace[0][0] > 2000) errors.push(error);
        if (now > jumpAt && now < jumpAt + 5000 && error > 2) recovered = now - jumpAt;
      }
      const sorted = errors.sort((a, b) => a - b);
      cells.push(jump ? `jump ${jump}: back within 2 ms after ${Math.round(recovered)} ms, followed ${clock.jumps}` : `no jump: p99 ${at(sorted, 0.99).toFixed(2)} max ${sorted.at(-1).toFixed(2)}, followed ${clock.jumps}`);
    }
    console.log(`  ${name} | ${cells.join(" | ")}`);
  }
}
