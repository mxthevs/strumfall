import { afterEach, expect, test, vi } from "vitest";
import { createSongPictures } from "../../src/app/song-pictures";
import { aSong } from "../library/a-song";

afterEach(() => vi.restoreAllMocks());

const withPicture = (id: string, modified = 1) => aSong(id, { files: [{ name: "Album.JPG", size: 1, modified }] });

function setUp(picture: Blob | null = new Blob(["x"])) {
  let made = 0;
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
    made += 1;
    return `address ${made}`;
  });
  const released: string[] = [];
  vi.spyOn(URL, "revokeObjectURL").mockImplementation((address) => released.push(address));
  const open = vi.fn(async () => picture);
  return { pictures: createSongPictures(open), open, released };
}

test("a picture is opened once, until the files of the song change (AC-19)", async () => {
  const { pictures, released } = setUp();
  const song = withPicture("1");
  expect(pictures.known(song)).toBeUndefined();
  await pictures.load(song);
  expect(pictures.known({ ...song })).toBe("address 1");
  expect(pictures.known(withPicture("1", 2))).toBeUndefined();
  pictures.refuse(song);
  expect(pictures.known(song)).toBeNull();
  expect(released).toEqual(["address 1"]);
});

test("knows without looking that a song has no picture, but not for an .sng", async () => {
  const { pictures } = setUp(null);
  expect(pictures.known(aSong("1"))).toBeNull();
  const boxed = aSong("2", { path: "a.sng" });
  expect(pictures.known(boxed)).toBeUndefined();
  await pictures.load(boxed);
  expect(pictures.known(boxed)).toBeNull();
});

test("lets the pictures go that were not used for the longest time, and all of them at the end (N-9)", async () => {
  const { pictures, released } = setUp();
  for (let i = 1; i <= 60; i += 1) await pictures.load(withPicture(`${i}`));
  pictures.known(withPicture("1"));
  await pictures.load(withPicture("61"));
  expect(released).toEqual(["address 2"]);
  pictures.forget();
  expect(new Set(released).size).toBe(61);
});
