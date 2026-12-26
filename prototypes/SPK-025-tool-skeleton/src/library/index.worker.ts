import { readLength } from "../formats/read-length";
import type { Song } from "./song";

const first = [
  "Alternate",
  "Broken",
  "Chromatic",
  "Descending",
  "Even",
  "Falling",
  "Gallop",
  "Hammer-On",
  "Interval",
  "Ladder",
  "Open Note",
  "Syncopated",
  "Triplet",
];
const second = ["Study", "Drill", "Grid", "Pattern", "Test", "Exercise with a Title That Is Longer Than Its Row"];
addEventListener("message", ({ data: count }: MessageEvent<number>) => {
  const songs: Song[] = Array.from({ length: count }, (_, id) => ({
    id,
    title: `${first[Math.floor((id * first.length) / count)]} ${second[id % second.length]} ${id + 1}`,
    artist: "Test Fixture",
    seconds: readLength(new TextEncoder().encode(`0 = B 120000\n${(60 + (id % 240)) * 384} = N 0 0\n`)),
  }));
  postMessage(songs);
});
