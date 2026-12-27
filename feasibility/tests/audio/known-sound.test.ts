import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// Safari cuts more from the start of a file whose sound is all in one page. Measuring with such a file moved every
// Vorbis song by 576 samples (SPEC-001, first run on the MacBook)
test("the Vorbis sound that measures the decoder has several pages, like a song", () => {
  const bytes = readFileSync(new URL("../../src/audio/known-sound.ogg", import.meta.url));
  let pages = 0;
  for (let at = 0; at < bytes.length; ) {
    expect(bytes.toString("latin1", at, at + 4)).toBe("OggS");
    if (bytes.readBigInt64LE(at + 6) > 0n) pages++; // The first pages hold no sound
    const count = bytes[at + 26] ?? 0;
    const sizes = bytes.subarray(at + 27, at + 27 + count);
    at += 27 + count + sizes.reduce((sum, size) => sum + size, 0);
  }
  expect(pages).toBeGreaterThan(1);
});
