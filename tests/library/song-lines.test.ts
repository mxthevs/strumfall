import { expect, test } from "vitest";
import { groupCharts, sortEntries } from "../../src/library/setlist";
import type { Order } from "../../src/library/setlist-view";
import { jumpFrom, type Line, linesOf } from "../../src/library/song-lines";
import { aSong } from "./a-song";

const TITLES = ["1st", "alpha", "Apple", "beta", "gamma", "Gun"];
function lines(closed: readonly string[] = [], order: Order = "title") {
  const songs = TITLES.map((title, i) => aSong(title, { title, order: i, folderId: i < 3 ? "a" : "b" }));
  return linesOf(sortEntries(groupCharts(songs, false), order, false), new Set(closed));
}
const say = (line: Line) => {
  if (line.kind === "song") return `${line.number} ${line.entry.front.title}`;
  return `[${line.section.name} ${line.songs}${line.isClosed ? " closed" : ""}]`;
};

test("each section has a line with its number of songs, and a closed one hides them (F-30)", () => {
  expect(lines(["title A", "year A"]).map(say)).toEqual([
    ...["[0-9 1]", "1 1st", "[A 2 closed]", "[B 1]", "4 beta", "[G 2]", "5 gamma", "6 Gun"],
  ]);
  expect(linesOf([], new Set())).toEqual([]);
});

test("without names, there are only songs", () => {
  expect(lines(["a"], "added").map(say)).toEqual(TITLES.map((title, i) => `${i + 1} ${title}`));
});

test("jumps to the next section, and back to the beginning of this one first (AC-5)", () => {
  // Places: 0 [0-9], 1 1st, 2 [A closed], 3 [B], 4 beta, 5 [G], 6 gamma, 7 Gun
  const all = lines(["title A"]);
  const jumps = (by: 1 | -1) => all.map((_, from) => jumpFrom(all, from, by));
  expect(jumps(1)).toEqual([1, 2, 4, 4, 6, 6, 7, 7]);
  expect(jumps(-1)).toEqual([1, 1, 1, 2, 2, 4, 4, 6]);
  const added = lines([], "added");
  expect([jumpFrom(added, 0, 1), jumpFrom(added, 5, -1), jumpFrom(added, 3, -1)]).toEqual([3, 3, 0]);
});
