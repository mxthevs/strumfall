import { readStemInfo } from "../audio/stem-info";
import { playableOf } from "../chart/playable";
import type { Library } from "../library/library";
import type { Part, SongProblem } from "../library/song";
import type { SongCheck } from "../ui/song-check";
import { MESSAGES } from "./messages";
import { noticeWords } from "./notice-words";
import type { SongToPlay } from "./playing";

type Explain = (problem: SongProblem) => { what: string; action: string };

/** Only its start is read, so a file that is damaged further on is not noticed. */
const isAudio = async (file: Blob) => (await readStemInfo(file).catch(() => null)) !== null;

/** Opens a song, says whether everything is there, and can then play it (SPEC-008, F-24, and SPEC-009, F-1). */
export function createSongCheck(
  library: Pick<Library, "open" | "state">,
  explain: Explain,
  play: (song: SongToPlay) => void,
) {
  return async (songId: string, part: Part): Promise<SongCheck> => {
    const opened = await library.open(songId);
    if ("problem" in opened) return { problem: explain(opened.problem) };
    const { chart, audio } = opened;
    const song = library.state.listing.listed.find(({ id }) => id === songId);
    const playable = playableOf(chart, part);
    if (!song || !playable) return { problem: explain({ part: "library", code: "song-changed" }) };
    const areAudio = await Promise.all(audio.map(isAudio));
    if (!areAudio.includes(true)) return { problem: MESSAGES.audio["no-file-playable"] };
    return {
      files: areAudio.length,
      unknownFiles: areAudio.filter((isKnown) => !isKnown).length,
      notices: noticeWords(song.notices),
      play: () => play({ song, part, playable, audio }),
    };
  };
}
