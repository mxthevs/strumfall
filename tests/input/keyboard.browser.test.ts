import { afterEach, beforeEach, expect, test } from "vitest";
import type { Action } from "../../src/input/action";
import { readKeyboard } from "../../src/input/keyboard";

let actions: Action[] = [];
let stop = () => {};
beforeEach(() => {
  actions = [];
  stop = readKeyboard((action) => actions.push(action));
});
afterEach(() => {
  stop();
  document.body.replaceChildren();
});

function key(
  type: "keydown" | "keyup",
  code: string,
  more: KeyboardEventInit = {},
  target: EventTarget = document.body,
) {
  const event = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...more });
  target.dispatchEvent(event);
  return event;
}
const names = () => actions.map((action) => `${action.kind}${"fret" in action ? ` ${action.fret}` : ""}`);

test("five frets, two strums, and pause, with the time of the event", () => {
  for (const code of ["KeyA", "KeyS", "KeyJ", "KeyK", "KeyL"]) key("keydown", code);
  const strum = key("keydown", "ArrowDown");
  key("keydown", "ArrowUp");
  key("keydown", "Escape");
  key("keyup", "KeyJ");
  expect(names()).toEqual([
    ...[1, 2, 3, 4, 5].map((fret) => `fret down ${fret}`),
    ...["strum", "strum", "pause", "fret up 3"],
  ]);
  expect(actions[5]?.time).toBe(strum.timeStamp);
});

test("held keys do not repeat, and still do not scroll the page", () => {
  key("keydown", "ArrowDown");
  expect(key("keydown", "ArrowDown", { repeat: true }).defaultPrevented).toBe(true);
  key("keydown", "KeyA");
  key("keydown", "KeyA", { repeat: true });
  key("keydown", "KeyA"); // Some systems do not mark a repeated key
  expect(names()).toEqual(["strum", "fret down 1"]);
});

test("leaves other keys, shortcuts, and text fields alone", () => {
  const text = document.body.appendChild(document.createElement("textarea"));
  const events = [
    key("keydown", "KeyQ"),
    key("keydown", "KeyA", { ctrlKey: true }),
    key("keydown", "KeyS", { metaKey: true }),
    key("keydown", "KeyJ", { altKey: true }),
    key("keydown", "ArrowDown", {}, text),
  ];
  expect(events.some(({ defaultPrevented }) => defaultPrevented)).toBe(false);
  expect(names()).toEqual([]);
});

test("a fret is let go when the key comes up with a shortcut key, or the window loses the keyboard", () => {
  key("keydown", "KeyA");
  key("keyup", "KeyA", { ctrlKey: true });
  key("keydown", "KeyS");
  dispatchEvent(new Event("blur"));
  expect(names()).toHaveLength(4);
  key("keyup", "KeyS");
  expect(names()).toEqual(["fret down 1", "fret up 1", "fret down 2", "fret up 2"]);
});

test("stops when asked", () => {
  key("keydown", "KeyA");
  stop();
  key("keydown", "KeyS");
  expect(names()).toEqual(["fret down 1", "fret up 1"]);
});

test("while a menu is open, only the frets are followed, and its keys are left alone", () => {
  stop();
  let isPlaying = false;
  stop = readKeyboard(
    (action) => actions.push(action),
    () => isPlaying,
  );
  const events = [key("keydown", "KeyA"), key("keydown", "ArrowDown"), key("keydown", "Escape")];
  expect(events.some(({ defaultPrevented }) => defaultPrevented)).toBe(false);
  expect(names()).toEqual(["fret down 1"]);
  isPlaying = true;
  key("keydown", "Escape");
  expect(names()).toEqual(["fret down 1", "pause"]);
});
