import type { MenuSound } from "../audio/menu-sound";
import type { Library } from "../library/library";
import type { SongPreviews } from "../ui/use-song-preview";

/** Connects the preview of the song list with the files of the library (SPEC-008, F-27). */
export function createSongPreviews(
  { openPreview }: Pick<Library, "openPreview">,
  sound: Pick<MenuSound, "preview">,
): SongPreviews {
  let stop = () => {};
  return {
    play(songId) {
      stop = sound.preview(async () => {
        const preview = await openPreview(songId);
        if (!preview) return null;
        const { files, start, end } = preview;
        return { files, from: start / 1000, to: end === null ? null : end / 1000 };
      });
    },
    stop: () => stop(),
  };
}
