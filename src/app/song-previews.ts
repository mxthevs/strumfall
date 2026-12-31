import { createPreviewSound } from "../audio/preview-sound";
import type { Library } from "../library/library";
import type { SongPreviews } from "../ui/use-song-preview";

/** Connects the preview of the song list with the files of the library (SPEC-008, F-27). */
export function createSongPreviews({ openPreview }: Pick<Library, "openPreview">): SongPreviews {
  const sound = createPreviewSound();
  // Capturing, because nothing on the page may keep a press from it
  for (const press of ["click", "keydown"]) addEventListener(press, sound.unlock, { capture: true });
  return {
    play(songId) {
      sound.play(async () => {
        const preview = await openPreview(songId);
        if (!preview) return null;
        const { files, start, end } = preview;
        return { files, from: start / 1000, to: end === null ? null : end / 1000 };
      });
    },
    stop: sound.stop,
  };
}
