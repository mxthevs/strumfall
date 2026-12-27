// Finds a control that the layout does not explain, such as Start in WebHID: which bytes change when it is pressed.
export type UnknownSignal = { byte: number; value: number };

const valuesPerByte = 4; // A sensor changes all the time, and must not hide the others

/** `known` holds the bits of each byte that already have a meaning. */
export function createSearch(known: ReadonlyMap<number, number>, found: (signal: UnknownSignal) => void) {
  const before = new Map<number, number>();
  const seen = new Map<number, Set<number>>();
  return {
    read(data: DataView) {
      for (let byte = 0; byte < data.byteLength; byte++) {
        const value = data.getUint8(byte) & ~(known.get(byte) ?? 0);
        const last = before.get(byte);
        before.set(byte, value);
        if (last === undefined || last === value) continue;
        const values = seen.get(byte) ?? new Set();
        seen.set(byte, values);
        if (values.has(value) || values.size === valuesPerByte) continue;
        values.add(value);
        found({ byte, value });
      }
    },
    /** Reports values again that were already found. */
    again: () => seen.clear(),
  };
}
