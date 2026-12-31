import { readStemInfo } from "../audio/stem-info";
import type { Library } from "../library/library";
import type { SongProblem } from "../library/song";
import type { SongCheck } from "../ui/song-check";
import { noticeWords } from "./notice-words";

type Explain = (problem: SongProblem) => { what: string; action: string };

/** Only its start is read, so a file that is damaged further on is not noticed. */
const isAudio = async (file: Blob) => (await readStemInfo(file).catch(() => null)) !== null;

/** Opens a song as gameplay will do it, and says whether everything is there (SPEC-008, F-24). */
export function createSongCheck(library: Pick<Library, "open" | "state">, explain: Explain) {
  return async (songId: string): Promise<SongCheck> => {
    const opened = await library.open(songId);
    if ("problem" in opened) return { problem: explain(opened.problem) };
    const areAudio = await Promise.all(opened.audio.map(isAudio));
    const song = library.state.listing.listed.find(({ id }) => id === songId);
    return {
      files: areAudio.length,
      unknownFiles: areAudio.filter((isKnown) => !isKnown).length,
      notices: noticeWords(song?.notices ?? []),
    };
  };
}
