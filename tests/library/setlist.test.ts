import { expect, test } from "vitest";
import type { Difficulty, Instrument } from "../../src/chart/chart";
import { plainText } from "../../src/library/plain-text";
import {
  choosePart,
  type Entry,
  filterEntries,
  genresOf,
  groupCharts,
  jumpFrom,
  sortEntries,
} from "../../src/library/setlist";
import { NO_FILTER, type Order, STANDARD_VIEW, understandChoice, understandView } from "../../src/library/setlist-view";
import type { Part, Song } from "../../src/library/song";
import { aSong } from "./a-song";

const part = (instrument: Instrument, difficulty: Difficulty): Part => ({ instrument, difficulty, notes: 1 });
const ids = (entries: readonly Entry[]) => entries.map(({ charts }) => charts.map(({ id }) => id).join("+")).join(" ");
const alone = (songs: readonly Song[]) => groupCharts(songs, false);
const exactly = (ms: number) => ({ length: { ms, isEstimate: false } });

test.each([
  ["Motörhead", "motorhead"],
  ["  AC/DC  ", "ac dc"],
  ["Don't Stop", "dont stop"],
  ["Sigur Rós & Łódź", "sigur ros lodz"],
  ["Ｆｕｌｌ", "full"],
  ["東京 事変", "東京 事変"],
  ["Кино́", "кино"],
  ["!!!", ""],
])("compares %s as %s (AC-4)", (text, plain) => {
  expect(plainText(text)).toBe(plain);
});

test.each([
  ["", "1 2 3"],
  ["bjork", "1"],
  ["JOGA björk", "1"],
  ["joga metal", ""],
  ["power met", "2"],
  ["somebody", "3"],
  ["third", "3"],
  ["ga bj", "1"],
  ["...", "1 2 3"],
])("the search %j finds %j (AC-4)", (search, found) => {
  const songs = [
    aSong("1", { title: "Jóga", artist: "Björk" }),
    aSong("2", { title: "Second", genre: "Power Metal" }),
    aSong("3", { title: "x", album: "The Third", charter: "Some-body, somebody" }),
  ];
  expect(ids(filterEntries(alone(songs), { ...NO_FILTER, isOpen: null, search }))).toBe(found);
});

test("words are not found across two facts", () => {
  const entries = alone([aSong("1", { title: "One", artist: "Two" })]);
  expect(filterEntries(entries, { ...NO_FILTER, isOpen: null, search: "onetwo" })).toEqual([]);
});

// Equal artists keep their order by title, and songs that do not say the value stay last
test.each<[Order, string, string]>([
  ["title", "3 1 2 4", "4 2 1 3"],
  ["artist", "1 4 3 2", "3 1 4 2"],
  ["album", "2 4 1 3", "4 2 1 3"],
  ["year", "1 3 2 4", "3 1 2 4"],
  ["length", "2 1 4 3", "4 1 2 3"],
  ["added", "4 3 2 1", "1 2 3 4"],
])("sorts by %s in both directions (AC-5)", (order, up, down) => {
  const entries = alone([
    aSong("1", { title: "track 2", artist: "Éa", year: "1999", ...exactly(2000), order: 4 }),
    aSong("2", { title: "Track 10", artist: "", album: "A", year: "", ...exactly(1000), order: 3 }),
    aSong("3", { title: "(Alpha)", artist: "eb", year: "(2004)", length: null, order: 2 }),
    aSong("4", { title: "Zulu", artist: "ea", album: "b", year: "unknown", ...exactly(3000), order: 1 }),
  ]);
  expect(ids(sortEntries(entries, order, false))).toBe(up);
  expect(ids(sortEntries(entries, order, true))).toBe(down);
});

test("jumps to the next section, and back to the beginning of this one first (AC-5)", () => {
  const entries = alone(
    ["1st", "alpha", "Ápple", "beta", "gamma", "Gun"].map((title, i) => aSong(title, { title, order: i })),
  );
  const next = [0, 1, 2, 3, 4, 5].map((from) => jumpFrom(entries, from, "title", 1));
  const back = [0, 1, 2, 3, 4, 5].map((from) => jumpFrom(entries, from, "title", -1));
  expect(next).toEqual([1, 3, 3, 4, 5, 5]);
  expect(back).toEqual([0, 0, 1, 1, 3, 4]);
});

test("filters work alone and together, and name exactly one part (AC-6)", () => {
  const songs = [
    aSong("1", { genre: "Rock", parts: [part("lead", "expert"), part("bass", "easy")] }),
    aSong("2", { genre: "rock!", parts: [part("bass", "expert")] }),
    aSong("3", { genre: "Pop", parts: [part("lead", "easy")] }),
  ];
  const isOpen = ({ id }: Song) => id !== "1";
  const left = (more: Partial<Parameters<typeof filterEntries>[1]>) => {
    return ids(filterEntries(alone(songs), { ...NO_FILTER, isOpen: null, search: "", ...more }));
  };
  expect(left({ instrument: "bass" })).toBe("1 2");
  expect(left({ difficulty: "easy" })).toBe("1 3");
  expect(left({ instrument: "bass", difficulty: "expert" })).toBe("2");
  expect(left({ genre: "ROCK" })).toBe("1 2");
  expect(left({ isOpen })).toBe("2 3");
  expect(left({ isOpen, genre: "Rock", search: "song", instrument: "bass" })).toBe("2");
  expect(genresOf(songs)).toEqual(["Pop", "Rock"]);
});

const LONG = exactly(100_000);
test.each<[string, Partial<Song>, Partial<Song>, boolean]>([
  ["the same, written differently", { title: "Hey, You!", ...LONG }, { title: "héy you", ...LONG }, true],
  ["two seconds apart", LONG, exactly(102_000), true],
  ["more than two seconds apart", LONG, exactly(102_001), false],
  ["an estimated length", LONG, { length: { ms: 50_000, isEstimate: true } }, true],
  ["no length", LONG, { length: null }, true],
  ["words in brackets", LONG, { title: "Song (Live)", ...LONG }, false],
  ["another artist", LONG, { artist: "Another", ...LONG }, false],
  ["no artist", { artist: "" }, { artist: "" }, false],
  ["a title of only punctuation", { title: "?" }, { title: "?" }, false],
])("groups charts of one song: %s (AC-8)", (_, a, b, isOne) => {
  const songs = [aSong("1", { title: "Song", ...a }), aSong("2", { title: "Song", ...b, order: 2 })];
  expect(ids(groupCharts(songs, true))).toBe(isOne ? "1+2" : "1 2");
  expect(ids(groupCharts(songs, false))).toBe("1 2");
});

test("each chart is compared with the first one of its group (AC-8)", () => {
  const songs = [100_000, 101_500, 103_000].map((ms, i) => aSong(`${i}`, { title: "Song", ...exactly(ms), order: i }));
  expect(ids(groupCharts(songs.toReversed(), true))).toBe("0+1 2");
});

test("a filter leaves only the charts of a group that fit, and the text of the first (AC-8)", () => {
  const songs = [
    aSong("1", { title: "Song", parts: [part("lead", "expert")] }),
    aSong("2", { title: "SONG", parts: [part("bass", "expert")], order: 2 }),
  ];
  const [entry] = filterEntries(groupCharts(songs, true), {
    ...NO_FILTER,
    isOpen: null,
    search: "",
    instrument: "bass",
  });
  expect(entry?.charts.map(({ id }) => id)).toEqual(["2"]);
  expect(entry?.front.title).toBe("Song");
});

test("the last part is chosen again, or an easier one, or a harder one (AC-9)", () => {
  const parts = [part("lead", "easy"), part("lead", "hard"), part("bass", "expert")];
  const chosen = (instrument: Instrument, difficulty: Difficulty) => {
    const found = choosePart(parts, { instrument, difficulty });
    return `${found?.instrument} ${found?.difficulty}`;
  };
  expect(chosen("lead", "hard")).toBe("lead hard");
  expect(chosen("lead", "expert")).toBe("lead hard");
  expect(chosen("lead", "medium")).toBe("lead easy");
  expect(chosen("bass", "easy")).toBe("bass expert");
  expect(chosen("rhythm", "expert")).toBe("lead hard");
  expect(choosePart([], { instrument: "lead", difficulty: "easy" })).toBeNull();
});

test("saved values are used only as a whole (AC-7)", () => {
  const view = { ...STANDARD_VIEW, order: "year", instrument: "bass", genre: "Rock" };
  expect(understandView(structuredClone(view))).toEqual(view);
  for (const wrong of [null, "x", {}, { ...view, order: "color" }, { ...view, instrument: "drums" }]) {
    expect(understandView(wrong)).toBeUndefined();
  }
  const choice = { songId: "1", instrument: "bass", difficulty: "easy", hasPreview: false };
  expect(understandChoice({ ...choice, more: 1 })).toEqual(choice);
  expect(understandChoice({ ...choice, difficulty: "impossible" })).toBeUndefined();
});
