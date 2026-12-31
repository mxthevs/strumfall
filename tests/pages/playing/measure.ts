// Lets a made-up player play dense songs in the game, and measures them (docs/testing/performance-budgets.md).
import { playableOf } from "../../../src/chart/playable";
import { readChart } from "../../../src/formats/read-chart";
import { repeatMp3, repeatOpus } from "../../audio/long-files";
import mp3Url from "../../fixtures/audio/bass.mp3?url";
import opusUrl from "../../fixtures/audio/guitar.opus?url";
import { aSong } from "../../library/a-song";
import { createFrameTimes } from "../../rendering/frame-times";
import type { PlayerWindow } from "../../smoke/scripted-player";
import type { Result } from "../check-page";
import { makeDenseSong, STEMS } from "./dense-song";
import type { Game } from "./game";
import { judgeSong } from "./judge";

const PART = { instrument: "lead", difficulty: "expert" } as const;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const load = async (url: string) => (await fetch(url)).blob();

/** With eight files, half of them MP3 at 44.1 kHz and half Opus at 48 kHz. */
export async function prepareSong(seconds: number) {
  const { chart, script, hits } = makeDenseSong(seconds);
  const read = readChart("notes.chart", new TextEncoder().encode(chart), new Map());
  const playable = "chart" in read ? playableOf(read.chart, PART) : null;
  if (!playable) throw new Error("The synthetic chart cannot be read");
  const mp3 = await repeatMp3(await load(mp3Url), seconds);
  const opus = await repeatOpus(await load(opusUrl), seconds);
  const audio = STEMS.map((_, i) => (i % 2 ? mp3 : opus).file);
  const song = aSong("dense", { title: "Dense song", artist: "Synthetic" });
  return { toPlay: { song, part: { ...PART, notes: hits }, playable, audio }, script, hits, seconds };
}
export type DenseSong = Awaited<ReturnType<typeof prepareSong>>;

/** Must run directly in the click, or Safari stays silent. */
function begin(game: Game, { toPlay, script }: DenseSong) {
  (globalThis as unknown as PlayerWindow).script = [...script]; // Another list, so that the player begins again
  game.play(toPlay);
}

async function untilNot(game: Game, kind: "preparing" | "playing") {
  while (game.state?.stage.kind === kind) await wait(20);
}

/** Extra work after every frame, to miss frames on purpose. */
function keepBusy(ms: number) {
  const { port1, port2 } = new MessageChannel();
  port2.onmessage = () => {
    for (const end = performance.now() + ms; performance.now() < end; );
  };
  return () => port1.postMessage(null);
}

function watchFrames(game: Game, busyMs: number) {
  const times = createFrameTimes();
  const lines: number[] = [];
  const work = busyMs ? keepBusy(busyMs) : () => {};
  times.beginSong();
  const frame = (stamp: number) => {
    if (game.state?.stage.kind !== "playing") return;
    const { height } = game.state.canvas;
    if (height !== lines.at(-1)) {
      if (lines.length) times.settle();
      lines.push(height);
    }
    times.add(stamp, 0);
    work();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { times, lines };
}

function endOf(game: Game) {
  const stage = game.state?.stage;
  if (stage?.kind === "over") return stage.result;
  if (stage?.kind === "failed") return stage.problem.what;
  if (stage?.kind === "paused") return `Paused. ${stage.why?.what ?? "The player did it."}`;
  return "The player left.";
}

export async function measureSong(game: Game, song: DenseSong, busyMs: number): Promise<Result[]> {
  begin(game, song);
  await untilNot(game, "preparing");
  const { times, lines } = watchFrames(game, busyMs);
  await untilNot(game, "playing");
  const end = endOf(game);
  game.leave();
  const { clock, gaps } = game.seen;
  return judgeSong({ end, expectedHits: song.hits, gaps, frames: times.judged(), clock: clock.result(), lines });
}

/** Each song pauses once in its middle, so that memory that stays behind adds up. */
export async function playInARow(game: Game, song: DenseSong, songs: number): Promise<Result[]> {
  const results: Result[] = [];
  for (let n = 1; n <= songs; n++) {
    begin(game, song);
    await untilNot(game, "preparing");
    await wait((song.seconds / 2) * 1000);
    game.pause();
    await wait(500);
    game.goOn();
    await untilNot(game, "preparing");
    await untilNot(game, "playing");
    const end = endOf(game);
    game.leave();
    const { late, missing } = game.seen.gaps;
    const said = typeof end === "string" ? end : `${end.hits} of ${song.hits} notes hit`;
    results.push({
      passed: typeof end !== "string" && end.hits === song.hits && late + missing === 0,
      lines: [`Song ${n}: ${said}, ${late} late pieces, ${missing} missing samples`],
    });
  }
  return results;
}
