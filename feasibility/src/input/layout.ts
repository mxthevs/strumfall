// How the owner's guitar sends its controls through each reader (SPK-004, SPK-021), and the change into actions.
import type { Emit, FretNumber } from "./action";

/** The guitar's USB numbers. Other models may use another layout, and none was tested. */
export const guitar = { vendorId: 0x1209, productId: 0x2882 };

/** Pressed controls as bits: the five frets from green to orange, strum up, strum down, and pause. */
const bits = (values: boolean[]) => values.reduce((all, value, i) => all | (value ? 1 << i : 0), 0);
const allFrets = 0b11111;

/** Null for messages that are something else. */
export function fromHid(data: DataView): number | null {
  if (data.byteLength < 9) return null;
  const buttons = data.getUint8(6);
  const strum = data.getUint8(8); // A direction, clockwise from 1 for up. Diagonals count too
  return bits([
    ...[1, 2, 8, 4, 16].map((bit) => (buttons & bit) !== 0),
    [8, 1, 2].includes(strum),
    [4, 5, 6].includes(strum),
    // Start by the owner's report of 2026-12-27 and the usual order of these buttons, but not confirmed yet (SPEC-001)
    (buttons & 128) !== 0,
  ]);
}
/** The bytes of a WebHID report that `fromHid` or the whammy bar explain, with their bits. */
export const knownHidBits = new Map([
  [2, 0xff],
  [3, 0xff],
  [6, 0x9f],
  [8, 0xff],
]);

export function fromUsb(data: DataView): number | null {
  if (data.byteLength < 12 || data.getUint8(0) !== 0) return null; // Such as the state of lights
  const buttons = data.getUint8(2);
  const frets = data.getUint8(3);
  return bits([
    ...[16, 32, 128, 64, 1].map((bit) => (frets & bit) !== 0),
    ...[1, 2, 16].map((bit) => (buttons & bit) !== 0),
  ]);
}

export function fromGamepad({ buttons }: Pick<Gamepad, "buttons">): number {
  return bits([0, 1, 3, 2, 4, 12, 13, 9].map((index) => buttons[index]?.pressed ?? false));
}

/** Compares each reading with the one before, so a press counts once however often it is reported. */
export function createComparison(emit: Emit) {
  let before: number | null = null;
  return (pressed: number, time: number) => {
    // Frets that are already down at the start count, but a strum or pause then is not a new one
    const changed = pressed ^ (before ?? pressed & ~allFrets);
    before = pressed;
    for (let i = 0; i < 5; i++) {
      if (!(changed & (1 << i))) continue;
      emit({ kind: pressed & (1 << i) ? "fret down" : "fret up", fret: (i + 1) as FretNumber, time });
    }
    // After the frets, so that a chord and its strum in one reading belong together
    const begun = changed & pressed;
    for (const bit of [1 << 5, 1 << 6]) if (begun & bit) emit({ kind: "strum", time });
    if (begun & (1 << 7)) emit({ kind: "pause", time });
  };
}
