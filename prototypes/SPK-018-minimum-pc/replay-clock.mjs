// Replays recorded and simulated readings of a coarse audio clock with three song clocks. Usage: node replay-clock.mjs (after run-clock.mjs)
import { readdirSync, readFileSync } from "node:fs";
import * as current from "../../feasibility/src/audio/song-clock.ts";
import { createSongClock } from "../SPK-008-whole-game/clock.mjs";
import { judgeClock } from "./game/verdict.mjs";

function judge(readings, clock, update) {
  let jumps = 0;
  const judged = [];
  for (const [now, audio] of readings) { const { time, jump } = update(clock, now, audio); if (jump !== null && jump !== undefined) jumps += 1; if (now - readings[0][0] > 2000) judged.push([now, audio, time]); }
  const { within2msPercent, errorMs } = judgeClock(judged);
  return `jumps ${String(clock.jumps ?? jumps).padStart(3)}, within 2 ms ${within2msPercent.toFixed(1).padStart(5)}%, median ${errorMs.median}, p99 ${errorMs.p99}, max ${errorMs.max}`;
}
const old = (clock, now, audio) => ({ time: clock.update(now, audio) });
export function compare(name, readings) {
  console.log(name);
  console.log("   spike, 4 ms   ", judge(readings, createSongClock({ jumpMs: 4 }), old));
  console.log("   spike, 12 ms  ", judge(readings, createSongClock({ jumpMs: 12 }), old));
  console.log("   feasibility   ", judge(readings, current.createSongClock(), (clock, now, audio) => clock.update(now, audio)));
}
const folder = new URL("results/", import.meta.url);
for (const file of readdirSync(folder).filter((name) => /^clock-/.test(name))) for (const { rate, readings } of JSON.parse(readFileSync(new URL(file, folder)))) compare(`${file}, ${rate} Hz`, readings);

// A device that asks for a block of 40 ms, answered in whole chunks of 512 frames at 44.1 kHz, over five minutes at 60.05 frames per second
const chunk = 512 / 44.1;
let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
compare("simulated blocks of 40 ms, 44100 Hz", Array.from({ length: 18015 }, (_, i) => { const now = i * (1000 / 60.05) + random() * 0.2; return [now, Math.ceil((Math.floor(now / 40) * 40) / chunk) * chunk]; }));
