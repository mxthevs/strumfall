import { expect, test } from "vitest";
import { linkCopies, listSongs, preferSong } from "../../src/library/copies";
import type { Song } from "../../src/library/song";

/** A song with a chart named by one letter, and audio whose size tells it apart. */
const song = (id: number, chart: string, size: number, more: Partial<Song> = {}): Song => {
  return {
    ...{ id: `${id}`, order: id, folderId: "A", path: `${id}`, title: `${id}`, artist: "", album: "", year: "" },
    ...{
      genre: "",
      charter: "",
      length: null,
      parts: [],
      settings: {},
      audio: ["song.ogg"],
      notices: [],
      problem: null,
    },
    ...{ chartHash: chart, files: [{ name: "song.ogg", size, modified: id }] },
    ...{ isMissing: false, isRemoved: false, behind: null },
    ...more,
  };
};
const always = async () => true;
const show = (songs: readonly Song[], canOpen: (song: Song) => boolean = () => true) => {
  const { listed, questions, removed } = listSongs(songs, canOpen);
  const ids = (list: readonly Song[]) => list.map(({ id }) => id).join(" ");
  return { listed: ids(listed), questions: questions.map(ids), removed: ids(removed) };
};

test("the same song twice is listed once, without a question (AC-8)", async () => {
  const songs = await linkCopies([song(1, "a", 10), song(2, "a", 10), song(3, "b", 10)], always);
  expect(show(songs)).toEqual({ listed: "1 3", questions: [], removed: "" });
  expect(songs[1]?.behind).toEqual({ id: "1", why: "same" });
});

test("songs with the same chart that differ are a question, and the first one is listed until then (AC-8)", async () => {
  const other = { settings: { hopo_frequency: "170" } };
  const songs = await linkCopies([song(1, "a", 10), song(2, "a", 20), song(3, "a", 10, other)], always);
  expect(show(songs)).toEqual({ listed: "1", questions: ["1 2 3"], removed: "" });
  const answered = await linkCopies(preferSong(songs, "2"), always);
  expect(show(answered)).toEqual({ listed: "2", questions: [], removed: "" });
  // The answer can be changed, and a copy that nobody has judged yet is a new question
  expect(show(preferSong(answered, "3"))).toEqual({ listed: "3", questions: [], removed: "" });
  expect(show(await linkCopies([...answered, song(4, "a", 40)], always)).questions).toEqual(["2 4"]);
  // One that is the same as a rejected song was judged with it
  expect(show(await linkCopies([...answered, song(4, "a", 10)], always)).questions).toEqual([]);
});

test("audio is compared only if nothing else differs, and its bytes decide (AC-8)", async () => {
  const compared: string[] = [];
  const songs = [song(1, "a", 10), song(2, "a", 10), song(3, "a", 20), song(4, "b", 10)];
  const linked = await linkCopies(songs, async (a, b) => {
    compared.push(`${a.id} ${b.id}`);
    return false;
  });
  expect(compared).toEqual(["2 1"]);
  expect(show(linked).questions).toEqual(["1 2 3"]);
  // If a file cannot be read now, names and sizes have to do
  expect(show(await linkCopies(songs, async () => null)).questions).toEqual(["1 3"]);
});

test("the sizes inside an .sng are unknown, so its bytes are compared", async () => {
  const container = { path: "2.sng", files: [{ name: "2.sng", size: 99, modified: 1 }] };
  const songs = await linkCopies([song(1, "a", 10), song(2, "a", 0, container)], always);
  expect(show(songs)).toEqual({ listed: "1", questions: [], removed: "" });
});

test("a copy takes the place of a song that is missing, and gives it back (AC-8)", async () => {
  const songs = await linkCopies([song(1, "a", 10), song(2, "a", 10)], always);
  const gone = songs.map((each) => (each.id === "1" ? { ...each, isMissing: true } : each));
  expect(show(gone).listed).toBe("2");
  expect(show(await linkCopies(gone, always)).listed).toBe("2");
  expect(show(songs).listed).toBe("1");
  const chosen = preferSong([song(1, "a", 10), song(2, "a", 20)], "2");
  expect(show(chosen.map((each) => (each.id === "2" ? { ...each, isMissing: true } : each))).listed).toBe("1");
});

test("of the same song, the one that can be opened now is listed", async () => {
  const songs = await linkCopies([song(1, "a", 10), song(2, "a", 10, { folderId: "B" })], always);
  expect(show(songs, ({ folderId }) => folderId === "B").listed).toBe("2");
  // But never against the choice of the player
  const chosen = preferSong([song(1, "a", 10), song(2, "a", 20, { folderId: "B" })], "1");
  expect(show(chosen, ({ folderId }) => folderId === "B").listed).toBe("1");
});

test("a removed song stays away with its copies, but not with a different one (AC-9)", async () => {
  const songs = await linkCopies([song(1, "a", 10, { isRemoved: true }), song(2, "a", 10), song(3, "a", 20)], always);
  expect(show(songs)).toEqual({ listed: "3", questions: [], removed: "1" });
  expect(show(preferSong(songs, "1")).listed).toBe("3");
});

test("links end when a song changes or is gone", async () => {
  const songs = await linkCopies([song(1, "a", 10), song(2, "a", 10), song(3, "a", 10)], always);
  const changed = songs.map((each) => (each.id === "1" ? { ...each, chartHash: "c" } : each));
  const after = await linkCopies(changed, always);
  expect(show(after)).toEqual({ listed: "2 1", questions: [], removed: "" });
  expect(show(await linkCopies(songs.slice(1), always)).listed).toBe("2");
});

test("songs that cannot be played are listed, each on its own", async () => {
  const damaged = { problem: { part: "formats", code: "damaged" } } as const;
  const songs = await linkCopies([song(1, "a", 10, damaged), song(2, "a", 10, damaged)], always);
  expect(show(songs)).toEqual({ listed: "1 2", questions: [], removed: "" });
});
