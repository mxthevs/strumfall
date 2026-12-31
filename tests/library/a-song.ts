import type { Song } from "../../src/library/song";

/** A song that can be played, for tests that care about only some of its facts. */
export const aSong = (id: string, more: Partial<Song> = {}): Song => {
  return {
    ...{ id, folderId: "f", path: id, files: [], order: 1, isMissing: false, isRemoved: false, behind: null },
    ...{ title: `Song ${id}`, artist: "Someone", album: "", year: "", genre: "", charter: "" },
    ...{ length: { ms: 125_000, isEstimate: true }, parts: [], settings: {}, chartHash: id, audio: ["song.ogg"] },
    ...{ notices: [], problem: null, intensities: {}, preview: { start: null, end: null } },
    ...more,
  };
};
