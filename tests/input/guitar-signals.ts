// Signals of the tested guitar, made from the tables in SPK-004 and SPK-021, and Start in WebHID from SPEC-001. Everything else in them is zero.
export type Signals = { frets?: number[]; up?: boolean; down?: boolean; start?: boolean; whammy?: number };

export function hidReport({ frets = [], up, down, start, whammy = 0 }: Signals): DataView {
  const data = new DataView(new ArrayBuffer(16));
  const places = [0, 1, 2, 8, 4, 16]; // Green, red, yellow, blue, orange
  data.setUint8(
    6,
    frets.reduce((all, fret) => all + (places[fret] ?? 0), start ? 128 : 0),
  );
  data.setUint8(8, up ? 1 : down ? 5 : 0);
  data.setUint16(2, whammy * 65535, true);
  return data;
}

export function usbPacket({ frets = [], up, down, start, whammy = 0 }: Signals): DataView {
  const data = new DataView(new ArrayBuffer(20));
  const places = [0, 16, 32, 128, 64, 1];
  data.setUint8(1, 20);
  data.setUint8(2, (up ? 1 : 0) + (down ? 2 : 0) + (start ? 16 : 0));
  data.setUint8(
    3,
    frets.reduce((all, fret) => all + (places[fret] ?? 0), 0),
  );
  data.setInt16(10, whammy * 65535 - 32768, true);
  return data;
}

export function gamepad({ frets = [], up, down, start }: Signals): { buttons: GamepadButton[]; axes: number[] } {
  const places = [-1, 0, 1, 3, 2, 4];
  const pressed = new Set([...frets.map((fret) => places[fret]), up && 12, down && 13, start && 9]);
  return {
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.has(i), touched: false, value: 0 })),
  };
}
