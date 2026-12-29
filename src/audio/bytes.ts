export const ascii = (bytes: Uint8Array, from: number, length: number) => {
  return String.fromCharCode(...bytes.subarray(from, from + length));
};

export function joinBytes(parts: readonly Uint8Array[]) {
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}
