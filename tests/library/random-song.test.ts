import { expect, test } from "vitest";
import type { LibraryState } from "../../src/library/library";
import { chooseAtRandom, isStillToHear, songsToHear } from "../../src/library/random-song";
import { aSong } from "./a-song";

const folder = (id: string, access: LibraryState["folders"][number]["access"]) => {
  return { folder: { id, name: id, isLoose: false, handles: [], isMissing: false }, songs: 1, access, result: null };
};

test("only songs that can be played and opened now are possible (AC-31)", () => {
  const listed = [
    aSong("good"),
    aSong("closed", { folderId: "c" }),
    aSong("asks", { folderId: "a" }),
    aSong("missing", { isMissing: true }),
    aSong("silent", { audio: [] }),
    aSong("only a crowd", { audio: ["crowd.ogg"] }),
    aSong("damaged", { problem: { part: "library", code: "no-chart" } }),
  ];
  const folders = [folder("f", "open"), folder("c", "closed"), folder("a", "asks")];
  const library = { listing: { listed, questions: [], removed: [] }, folders };
  expect(songsToHear(library).map(({ id }) => id)).toEqual(["good"]);
  const still = [...listed.map(({ id }) => id), "gone"].filter((id) => isStillToHear(library, id));
  expect(still).toEqual(["good"]);
});

test("every song has the same chance, and the last one is not repeated at once (AC-31)", () => {
  const songs = ["a", "b", "c", "d"].map((id) => aSong(id));
  const chosenWith = (random: number, last: string | null) => chooseAtRandom(songs, last, () => random)?.id;
  expect([0, 0.25, 0.5, 0.75, 0.999].map((random) => chosenWith(random, null))).toEqual(["a", "b", "c", "d", "d"]);
  expect([0, 0.4, 0.999].map((random) => chosenWith(random, "b"))).toEqual(["a", "c", "d"]);
  expect(chooseAtRandom(songs.slice(0, 1), "a", () => 0)?.id).toBe("a"); // There is no other
  expect(chooseAtRandom([], null, () => 0)).toBeNull();
});
