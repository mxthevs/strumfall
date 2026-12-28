// What the player takes from the files of a song before Play (SPEC-001, F-11).
import { expect, test } from "vitest";
import { createPlayer } from "../src/app/player";
import { createResolutionMemory } from "../src/app/resolution-memory";
import { usualPreferences } from "../src/settings/preferences";
import { rememberSettings } from "../src/storage/settings-store";

/** Only the start of a Vorbis file, which is all that is read before Play. */
function vorbisStart(name: string, sampleRate: number) {
  const bytes = new Uint8Array(58);
  bytes.set(new TextEncoder().encode("OggS"));
  bytes[26] = 1; // One segment, so the packet begins after 28 bytes
  bytes.set(new TextEncoder().encode("\x01vorbis"), 28);
  new DataView(bytes.buffer).setUint32(40, sampleRate, true);
  return new File([bytes], name);
}

test("the output gets the same rate in every order of the files (F-11)", async () => {
  const player = createPlayer({
    onView: () => {},
    onProblem: () => {},
    corrections: () => ({ sound: 0, picture: 0 }),
    held: () => [],
    preferences: () => usualPreferences,
    memory: createResolutionMemory(rememberSettings(), () => {}),
    refreshHz: () => null,
  });
  const files = [vorbisStart("song.ogg", 44100), vorbisStart("guitar.ogg", 48000), vorbisStart("crowd.ogg", 48000)];
  for (const order of [files, files.toReversed()]) {
    await player.choose({
      title: "Mixed",
      files: order,
      notes: Promise.resolve({ notes: [], offsetMs: 0, stars: [], beats: [] }),
    });
    expect(player.view.text).toBe("Ready.");
    expect(player.rate).toBe(48000);
  }
});
