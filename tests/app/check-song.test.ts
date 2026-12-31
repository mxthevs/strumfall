import { expect, test, vi } from "vitest";
import { createSongCheck } from "../../src/app/check-song";
import { noticeWords } from "../../src/app/notice-words";
import type { Library } from "../../src/library/library";
import { aSong } from "../library/a-song";

/** A library with one song, which opens as given. */
function libraryWith(opened: Awaited<ReturnType<Library["open"]>>) {
  const song = aSong("1", { notices: ["drums", "vocals", "damaged-parts"] });
  const listing = { listed: [song], questions: [], removed: [] };
  const state: Library["state"] = { isLoaded: true, listing, folders: [], step: null, outcome: null };
  return { state, open: async () => opened };
}
const explain = ({ code }: { code: string }) => ({ what: code, action: "Do it" });

const PART = { instrument: "lead", difficulty: "expert", notes: 0 } as const;

test("tells which audio files are of no known kind (AC-10)", async () => {
  const wav = new Blob(["RIFF1234WAVEfmt "]);
  const position = { tick: 0, seconds: 0 };
  const track = { ...PART, notes: [], phrases: [] };
  const chart = {
    ...{ resolution: 192, offsetMs: 40, sections: [], tracks: [track] },
    tempos: [{ ...position, bpm: 120 }],
    timeSignatures: [{ ...position, top: 4, bottom: 4 }],
  };
  const play = vi.fn();
  const check = createSongCheck(libraryWith({ chart, audio: [wav, new Blob(["nothing"])] }), explain, play);
  const found = await check("1", PART);
  expect(found).toMatchObject({
    files: 2,
    unknownFiles: 1,
    notices: [
      "A part of the chart is damaged and was left out.",
      "It also has parts that cannot be played here: drums and vocals.",
    ],
  });
});

test("explains why a song cannot be opened (AC-10)", async () => {
  const check = createSongCheck(libraryWith({ problem: { part: "library", code: "song-missing" } }), explain, () => {});
  expect(await check("1", PART)).toEqual({ problem: { what: "song-missing", action: "Do it" } });
});

test("says nothing about a chart without notices", () => {
  expect(noticeWords([])).toEqual([]);
  expect(noticeWords(["lyrics"])).toEqual(["The chart holds things that have no effect yet: lyrics."]);
});
