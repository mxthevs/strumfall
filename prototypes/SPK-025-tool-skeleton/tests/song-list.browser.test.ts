import { expect, test } from "vitest";
import { createSongList } from "../src/ui/song-list";

test("draws only visible rows, and every song can be reached and chosen", () => {
  const root = document.body.appendChild(document.createElement("div"));
  const songs = Array.from({ length: 60 }, (_, id) => ({
    id,
    title: `${"ABC"[Math.floor(id / 20)]} Synthetic ${id}`,
    artist: "Test Fixture",
    seconds: 65,
  }));
  const list = createSongList(root, songs);
  for (const song of songs) {
    expect(root.querySelectorAll("[role=option]").length).toBe(9);
    expect(root.querySelector("[aria-selected=true] b")?.textContent).toBe(song.title);
    list.press("green");
    expect(root.querySelector("h2")?.textContent).toBe(song.title);
    list.press("red");
    list.press("down");
  }
  list.press("blue");
  expect(list.state.pick).toBe(40);
  list.press("blue");
  expect(list.state.pick).toBe(20);
  list.press("yellow");
  expect(list.state.pick).toBe(40);
  root.remove();
});
