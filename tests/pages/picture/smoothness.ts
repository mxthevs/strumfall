// The limits of N-1 for the synthetic scene, and what happens when a real computer misses frames.
import type { PictureWish } from "../../../src/rendering/picture";
import { createFrameTimes } from "../../rendering/frame-times";
import type { Result } from "../check-page";
import { nextFrame, openWorkingPicture, wish } from "./test-picture";

export const seconds = Number(new URLSearchParams(location.search).get("seconds") ?? 30);

const ms = (value: number) => `${value.toFixed(2)} ms`;

export async function checkSmoothness(): Promise<Result[]> {
  const { canvas, picture, problems } = openWorkingPicture();
  await picture.prepare(wish());
  const chosen = canvas.height;
  const frames = createFrameTimes();
  frames.beginSong();
  await nextFrame(); // Edge gives it a time from before the picture was prepared, which would look like a gap
  const begin = await nextFrame();
  for (let now = begin; now - begin < seconds * 1000; now = await nextFrame()) {
    const count = problems.length;
    const started = performance.now();
    picture.draw({ seconds: (now - begin) / 1000 }, now);
    frames.add(now, performance.now() - started);
    if (problems.length > count) frames.settle(); // Only the frames after a change are judged
  }
  const measured = picture.times.map((each) => `${each.height} lines ${ms(each.ms)}`).join(", ");
  picture.dispose();
  const judged = frames.judged();
  if (!judged) return [{ passed: false, lines: ["Smoothness: no frame was drawn"] }];
  const { perSecond, p99, latePerMinute, longestAtStart } = judged;
  return [
    {
      passed: perSecond >= 59.5 && p99 < 25 && latePerMinute <= 6 && longestAtStart <= 50,
      lines: [
        `Smoothness for ${seconds} s: ${perSecond.toFixed(1)} frames per second, 99% below ${ms(p99)}`,
        `  Longer than 25 ms: ${latePerMinute.toFixed(1)} in a minute. Longest in the first two seconds: ${ms(longestAtStart)}`,
        `  Lines: ${chosen} at the start, ${canvas.height} at the end. Measured: ${measured}`,
      ],
    },
  ];
}

const BUSY_MS = 40;
const LONGEST_WAIT = 15_000;

/** Keeps the page busy in every frame until the resolution goes down. */
async function missFrames(parts: Partial<PictureWish>) {
  const { canvas, picture, problems } = openWorkingPicture();
  await picture.prepare(wish(parts));
  const before = canvas.height;
  const begin = await nextFrame();
  for (let now = begin; !problems.length && now - begin < LONGEST_WAIT; now = await nextFrame()) {
    picture.draw({ seconds: (now - begin) / 1000 }, now);
    const until = performance.now() + BUSY_MS;
    while (performance.now() < until); // Busy on purpose
  }
  const after = canvas.height;
  picture.dispose();
  return { before, after, codes: problems.map(({ code }) => code).join(", ") || "nothing" };
}

export async function checkMissedFrames(): Promise<Result[]> {
  const { width } = wish();
  const higher = await missFrames({ known: { level: "high", width, height: 720 } });
  const lowest = await missFrames({ known: { level: "high", width, height: 540 } });
  const line = ({ before, after, codes }: typeof higher) => `${before} to ${after} lines, reported: ${codes}`;
  return [
    {
      passed: higher.after === 540 && higher.codes === "resolution-lowered",
      lines: [`Missed frames: ${line(higher)}`],
    },
    {
      passed: lowest.after === 540 && lowest.codes === "too-slow",
      lines: [`Missed frames at the lowest step: ${line(lowest)}`],
    },
  ];
}
