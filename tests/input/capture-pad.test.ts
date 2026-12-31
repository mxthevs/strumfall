import { expect, test } from "vitest";
import { capturePad } from "../../src/input/capture-pad";

function open() {
  const inputs: string[] = [];
  const read = capturePad((input) => inputs.push(input));
  let time = 0;
  return {
    inputs,
    read(buttons: number, axes: number[] = [], readings = 1) {
      for (let i = 0; i < readings; i++) {
        time += 4;
        read({ buttons, axes }, time);
      }
    },
  };
}

test("the button that chose the row counts only when it is pressed again (F-9)", () => {
  const { inputs, read } = open();
  read(0b1);
  read(0b1);
  read(0);
  expect(inputs).toEqual([]);
  read(0b1);
  read(0b1000);
  expect(inputs).toEqual(["button 0", "button 3"]);
});

test("the last of 32 buttons", () => {
  const { inputs, read } = open();
  read(0);
  read(1 << 31);
  expect(inputs).toEqual(["button 31"]);
});

test("an axis counts where it comes to stand, more than halfway from its rest", () => {
  const { inputs, read } = open();
  read(0, [0, -1]);
  read(0, [0.4, -1], 50);
  expect(inputs).toEqual([]);
  for (const value of [-0.4, 0, 0.5, 1]) read(0, [0, value]);
  expect(inputs).toEqual([]);
  read(0, [0, 1], 21);
  expect(inputs.at(0)).toBe("axis 1 from -1 to 1");
});
