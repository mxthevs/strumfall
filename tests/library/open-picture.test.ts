import { expect, test } from "vitest";
import { openPicture } from "../../src/library/open-picture";
import { sng } from "../formats/build-files";
import { aSong } from "./a-song";

const files = (...names: string[]) => names.map((name) => ({ name, size: 1, modified: 1 }));

test.each([
  [["notes.chart", "Album.JPG"], "One/Album.JPG"],
  [["album.webp"], "One/album.webp"],
  [["notes.chart", "album.txt", "my album.png", "background.png"], null],
])("the picture among %j is %j (AC-19)", async (names, opened) => {
  const asked: string[] = [];
  const picture = await openPicture(aSong("1", { path: "One", files: files(...names) }), async (path) => {
    asked.push(path);
    return new File(["picture"], "x");
  });
  expect(asked).toEqual(opened ? [opened] : []);
  expect(await picture?.text()).toBe(opened ? "picture" : undefined);
});

test("reads the picture inside a .sng file (AC-19)", async () => {
  const boxed = aSong("1", { path: "a/One.sng", files: files("One.sng") });
  const withPicture = sng({ name: "One" }, [
    ["notes.chart", "x"],
    ["album.png", "picture"],
  ]);
  const open = (content: Uint8Array) => async () => new File([new Uint8Array(content)], "One.sng");
  expect(await (await openPicture(boxed, open(withPicture)))?.text()).toBe("picture");
  expect(await openPicture(boxed, open(sng({}, [["notes.chart", "x"]])))).toBeNull();
  expect(await openPicture(boxed, open(new Uint8Array([1, 2, 3])))).toBeNull();
});

test("a file that cannot be opened is no problem", async () => {
  const song = aSong("1", { path: "One", files: files("album.png") });
  expect(await openPicture(song, async () => null)).toBeNull();
  expect(
    await openPicture(song, async () => {
      throw new DOMException("gone", "NotReadableError");
    }),
  ).toBeNull();
});
