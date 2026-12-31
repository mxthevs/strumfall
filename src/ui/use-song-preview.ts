import { useEffect, useState } from "preact/hooks";

/** The sound of a song in the list. Silence is no problem, so it says nothing. */
export type SongPreviews = {
  /** Replaces what plays now. */
  play: (songId: string) => void;
  stop: () => void;
};

const REST_MS = 600; // As in YARG (SPEC-008, F-27)

function useIsHidden() {
  const [isHidden, setIsHidden] = useState(document.hidden);
  useEffect(() => {
    const look = () => setIsHidden(document.hidden);
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  return isHidden;
}

/** Plays the preview of this song after a rest, until another one is chosen, the screen is left, or the page hidden. */
export function useSongPreview(songId: string | null, previews: SongPreviews) {
  const isHidden = useIsHidden();
  useEffect(() => {
    if (songId === null || isHidden) return;
    const timer = setTimeout(() => previews.play(songId), REST_MS);
    return () => {
      clearTimeout(timer);
      previews.stop();
    };
  }, [songId, isHidden, previews]);
}
