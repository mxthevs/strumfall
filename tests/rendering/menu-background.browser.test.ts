import { expect, test } from "vitest";
import { openMenuBackground } from "../../src/rendering/menu-background";

function open() {
  const canvas = document.createElement("canvas");
  const draw = openMenuBackground(canvas);
  const copy = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!draw || !copy) throw new Error("This browser cannot draw");
  [copy.canvas.width, copy.canvas.height] = [canvas.width, canvas.height];
  return (seconds: number) => {
    draw(seconds);
    copy.drawImage(canvas, 0, 0);
    return copy.getImageData(0, 0, canvas.width, canvas.height).data;
  };
}

test("flows, repeats exactly, and stays dark enough for the text (AC-13)", () => {
  const pictureAt = open();
  const first = pictureAt(20);
  expect(pictureAt(20)).toEqual(first);
  expect(pictureAt(25)).not.toEqual(first);
  for (const seconds of [20, 32, 44, 56, 68, 80, 1000]) {
    const brightest = pictureAt(seconds).reduce((most, value, i) => (i % 4 === 3 ? most : Math.max(most, value)), 0);
    expect(brightest).toBeGreaterThan(40);
    expect(brightest).toBeLessThan(94); // The gray of the fainter texts (--soft) has a contrast of 4.5 to 1 on it
  }
});

test("does without it if the browser cannot draw", () => {
  const canvas = document.createElement("canvas");
  canvas.getContext("2d");
  expect(openMenuBackground(canvas)).toBeNull();
});
