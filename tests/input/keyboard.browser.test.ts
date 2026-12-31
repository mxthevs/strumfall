import { afterEach, beforeEach, expect, test } from "vitest";
import { type Action, type Press, toAction } from "../../src/input/action";
import { captureKey } from "../../src/input/capture-key";
import { readKeyboard } from "../../src/input/keyboard";
import { assign, assignmentOf, STANDARD_CONTROLS } from "../../src/settings/controls";

const STANDARD = assignmentOf(STANDARD_CONTROLS, "keyboard", false);
let actions: Action[] = [];
let assignment = STANDARD;
let isPlaying = true;
let stop = () => {};
beforeEach(() => {
  actions = [];
  assignment = STANDARD;
  isPlaying = true;
  const emit = (press: Press) => {
    const action = toAction(press);
    if (action) actions.push(action);
  };
  stop = readKeyboard({ emit, assignment: () => assignment, isPlaying: () => isPlaying });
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

test("while a menu is open, its keys are left alone", () => {
  isPlaying = false;
  const events = [key("keydown", "KeyA"), key("keydown", "ArrowDown"), key("keydown", "Escape")];
  expect(events.some(({ defaultPrevented }) => defaultPrevented)).toBe(false);
});

test("another assignment counts at once, and a key that is down lets go of what it pressed (SPEC-010, AC-2)", () => {
  key("keydown", "KeyA");
  assignment = assign(STANDARD, "green", "KeyQ");
  key("keyup", "KeyA");
  key("keydown", "KeyA");
  key("keydown", "KeyQ");
  expect(names()).toEqual(["fret down 1", "fret up 1", "fret down 1"]);
});

test("a key that is pressed for an assignment does nothing else, and Escape cancels (SPEC-010, AC-3, AC-4)", () => {
  const seen: unknown[] = [];
  const end = captureKey((pressed) => seen.push(pressed));
  key("keydown", "ControlLeft", { key: "Control" });
  key("keydown", "KeyQ", { key: "a" }); // As on a French keyboard
  key("keydown", "KeyQ", { key: "a", repeat: true });
  key("keydown", "Space", { key: " " });
  expect(key("keyup", "Space").defaultPrevented).toBe(true); // Else it would press the button with the focus
  key("keydown", "Escape", { key: "Escape" });
  end();
  expect(seen).toEqual([{ code: "KeyQ", name: "a" }, { code: "Space", name: " " }, null]);
  expect(names()).toEqual([]);
  key("keydown", "KeyA");
  expect(names()).toEqual(["fret down 1"]);
});
