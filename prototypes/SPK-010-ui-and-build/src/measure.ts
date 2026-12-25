import { create } from "../../SPK-006-note-highway/three.mjs";
import type { CreateUi, Song } from "./types";

const round = (value: number) => Math.round(value * 100) / 100;
const spread = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: round(sorted[Math.floor(sorted.length / 2)]), p99: round(sorted[Math.floor(sorted.length * 0.99)]), max: round(sorted[sorted.length - 1]) };
};
const pause = () => new Promise((done) => setTimeout(done, 30));

export function start(createUi: CreateUi) {
  const root = document.getElementById("ui")!;
  const songs: Song[] = Array.from({ length: 5000 }, (_, id) => ({ id, title: `Synthetic song ${id}`, artist: `Synthetic artist ${id % 400}` }));
  const ui = createUi(root);
  // Reading a size makes the browser work out styles and layout now, so that they are part of the time
  const timed = (work: () => void) => { const begin = performance.now(); work(); void root.scrollHeight; void (root.querySelector(".list") as HTMLElement).scrollHeight; return performance.now() - begin; };
  const lists = async (all: boolean) => {
    const draw: number[] = [];
    const filter: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      ui.setSongs([], all); await pause();
      draw.push(timed(() => ui.setSongs(songs, all))); await pause();
      filter.push(timed(() => ui.setSongs(songs.filter((song) => song.title.includes(String(i + 1))), all))); await pause();
    }
    const rows = root.querySelectorAll(".row").length;
    return { rows, draw: spread(draw.slice(1)), filter: spread(filter.slice(1)) }; // The first round is warm-up
  };
  const play = async (seconds: number, withScore: boolean) => {
    const view = create(document.querySelector("canvas"), 300, 2000);
    const gaps: number[] = []; const update: number[] = []; const script: number[] = [];
    let last = 0; let begin = 0; let count = 0;
    await new Promise<void>((done) => {
      const frame = (now: number) => {
        begin ||= now;
        const before = performance.now();
        count += 1;
        if (withScore) ui.setScore({ points: count * 50, combo: count % 400, multiplier: 1 + (count % 4) });
        const updated = performance.now();
        view.render(now / 1000);
        if (now - begin > 1000) { update.push(updated - before); script.push(performance.now() - before); if (last) gaps.push(now - last); last = now; }
        if (now - begin < (seconds + 1) * 1000) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    const matches = () => root.querySelector(".points")!.textContent === String(count * 50);
    const shownAtOnce = matches(); // Some options change the page slightly later, so updateMs then misses that work
    await pause();
    const usual = spread(gaps).median;
    return { fps: round(1000 * gaps.length / gaps.reduce((sum, gap) => sum + gap, 0)), missedPercent: round(100 * gaps.filter((gap) => gap > usual * 1.5).length / gaps.length), gapMs: spread(gaps), updateMs: spread(update), scriptMs: spread(script), shownAtOnce, shownLater: matches() };
  };
  Object.assign(window, { lists, play });
}
