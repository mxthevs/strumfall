import type { MenuSound } from "../audio/menu-sound";
import type { Library } from "../library/library";
import { chooseAtRandom, songsToHear } from "../library/random-song";
import type { Song } from "../library/song";
import type { MusicActions, MusicState } from "../ui/music-player";
import type { createKeptSettings } from "./kept-settings";

const SETTING = "menu-music";
const MOST_TRIES = 20; // As YARG. Then the files are probably all unusable
const understand = (value: unknown) => (typeof value === "boolean" ? value : undefined);

type Options = {
  library: Pick<Library, "openMusic" | "state">;
  sound: Pick<MenuSound, "playOnce" | "setPaused">;
  settings: Pick<ReturnType<typeof createKeptSettings>, "read" | "write">;
  onChange: () => void;
  random?: () => number;
};

/** Plays songs at random while the main menu is shown (SPEC-008, F-38 to F-40). */
export function createMenuMusic({ library, sound, settings, onChange, random = Math.random }: Options) {
  let isLoaded = false;
  let isShown = false;
  let isWanted = true; // The player has not paused it
  let song: Song | null = null;
  let stop: (() => void) | null = null; // Null while the sound does not know about the song
  let hasBegun = false; // Browsers allow no sound before the first press
  let failures = 0; // One after the other

  const setPaused = () => sound.setPaused(!isWanted || document.hidden);

  function play({ id }: Song) {
    const getClip = async () => {
      const files = await library.openMusic(id);
      return files.length ? { files, from: 0, to: null } : null;
    };
    const onBegin = () => {
      hasBegun = true;
      onChange();
    };
    const onOver = (wasHeard: boolean) => {
      failures = wasHeard ? 0 : failures + 1;
      if (failures < MOST_TRIES) {
        change();
        return;
      }
      forgetSong();
      onChange();
    };
    stop = sound.playOnce(getClip, { onBegin, onOver });
    setPaused();
  }

  function forgetSong() {
    stop?.();
    stop = null;
    song = null;
    hasBegun = false;
  }

  /** To another song, if there is one. */
  function change() {
    const before = song;
    const next = chooseAtRandom(songsToHear(library.state), before?.id ?? null, random);
    forgetSong();
    song = next;
    if (next && isWanted) play(next);
    // Not without a change: a page that cannot be drawn would try it again without an end
    if (before || next) onChange();
  }

  /** The library or the screen has changed. */
  function look() {
    if (!isLoaded || !isShown) return;
    const id = song?.id;
    if (id === undefined || !songsToHear(library.state).some((each) => each.id === id)) change();
  }

  const want = (next: boolean) => {
    if (isWanted !== next) void settings.write(SETTING, next);
    isWanted = next;
  };

  const actions: MusicActions = {
    enter() {
      isShown = true;
      failures = 0;
      look();
    },
    leave() {
      isShown = false;
      forgetSong();
    },
    toggle() {
      want(!(isWanted && hasBegun));
      if (song && isWanted && !stop) play(song);
      else setPaused();
      onChange();
    },
    next() {
      want(true);
      failures = 0;
      change();
    },
  };
  document.addEventListener("visibilitychange", () => {
    if (isShown) setPaused();
  });
  return {
    ...actions,
    look,
    get state(): MusicState | null {
      return song && { song, isPlaying: isWanted && hasBegun };
    },
    async load() {
      isWanted = await settings.read(SETTING, understand, true);
      isLoaded = true;
      look();
    },
    /** Everything was deleted. */
    forget() {
      isWanted = true;
    },
  };
}
