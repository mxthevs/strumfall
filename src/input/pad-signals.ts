// How the tested guitar sends its controls through WebHID and WebUSB (SPK-004, SPK-021), and what the Gamepad API gives.
// All three become the same numbers of buttons, those of the standard layout of the Gamepad API (SPEC-010, F-7).
import type { PadState } from "../settings/pad-inputs";

/** Its USB numbers. Other models may use another layout, and none was tested. */
export const GUITAR = { vendorId: 0x1209, productId: 0x2882 };

export const isGuitar = ({ vendorId, productId }: DeviceFilter) => {
  return vendorId === GUITAR.vendorId && productId === GUITAR.productId;
};

const [SELECT, START, UP, DOWN] = [8, 9, 12, 13];
/** Bits of a message, each with the number of its button. */
type Places = readonly (readonly [bit: number, button: number])[];
// 128 and 64 were found and confirmed with the guitar (SPEC-001, first runs)
const HID_BUTTONS: Places = [
  ...([1, 2, 4, 8, 16].map((bit, button) => [bit, button]) as Places),
  [64, SELECT],
  [128, START],
];
const USB_FRETS: Places = [
  [16, 0],
  [32, 1],
  [64, 2],
  [128, 3],
  [1, 4],
];
const USB_OTHERS: Places = [
  [1, UP],
  [2, DOWN],
  [16, START],
  [32, SELECT],
];

const buttonsOf = (value: number, places: Places) => {
  return places.reduce((all, [bit, button]) => (value & bit ? all | (1 << button) : all), 0);
};

/** Null for messages that are something else. */
export function fromHid(data: DataView): number | null {
  if (data.byteLength < 9) return null;
  const strum = data.getUint8(8); // A direction, clockwise from 1 for up. Diagonals count too
  const up = [8, 1, 2].includes(strum) ? 1 << UP : 0;
  const down = [4, 5, 6].includes(strum) ? 1 << DOWN : 0;
  return buttonsOf(data.getUint8(6), HID_BUTTONS) | up | down;
}
export function fromUsb(data: DataView): number | null {
  if (data.byteLength < 12 || data.getUint8(0) !== 0) return null; // Such as the state of lights
  return buttonsOf(data.getUint8(3), USB_FRETS) | buttonsOf(data.getUint8(2), USB_OTHERS);
}

export function fromGamepad({ buttons, axes }: Pick<Gamepad, "buttons" | "axes">): PadState {
  const pressed = buttons.slice(0, 32).reduce((all, button, i) => (button.pressed ? all | (1 << i) : all), 0);
  return { buttons: pressed, axes };
}
