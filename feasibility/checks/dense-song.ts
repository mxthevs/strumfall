// A dense synthetic song and the presses that hit all of it (SPEC-001, AC-26)
import { chart } from "../../tests/formats/build-files";
import type { Script } from "../../tests/smoke/scripted-player";

const keys = ["KeyA", "KeyS", "KeyJ", "KeyK", "KeyL"];
export const stems = ["song", "guitar", "rhythm", "bass", "keys", "crowd", "vocals", "drums"];

/** Eight notes in a second at 120 BPM: chords, open notes, and a sustain in every other bar. A third are star power. */
export function makeDenseSong(seconds: number) {
  const lines: string[] = [];
  const script: [number, ...string[]][] = [];
  let hits = 0;
  for (let i = 0; i < (seconds - 4) * 8; i++) {
    const tick = (i + 1) * 48;
    const at = (i + 1) / 8;
    const place = i % 32;
    if (place === 0) lines.push(`${tick} = S 2 512`);
    if (place > 0 && place < 8) continue; // Below the sustain
    hits++;
    const length = place === 0 ? 336 : 0;
    const held = place === 0 ? 0.85 : 0.06;
    if (i % 9 === 8) {
      lines.push(`${tick} = N 7 ${length}`);
      script.push([at, "ArrowDown"]);
      continue;
    }
    const low = (i * 3) % 4;
    for (const fret of [low, low + 1]) lines.push(`${tick} = N ${fret} ${length}`);
    const chord = keys.slice(low, low + 2);
    script.push([at, ...chord.map((key) => `+${key}`), "ArrowDown"]);
    script.push([at + held, ...chord.map((key) => `-${key}`)]);
  }
  return { chart: chart({ ExpertSingle: lines.join("\n") }), script: script as Script, hits };
}
