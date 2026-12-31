import { expect, test, vi } from "vitest";
import { createMenuMusic } from "../../src/app/menu-music";
import type { MenuSound } from "../../src/audio/menu-sound";
import type { LibraryState } from "../../src/library/library";
import { aSong } from "../library/a-song";

type Asked = { getClip: Parameters<MenuSound["playOnce"]>[0] } & Parameters<MenuSound["playOnce"]>[1];

const stateWith = (...ids: string[]): LibraryState => {
  const folder = { id: "f", name: "f", isLoose: false, handles: [], isMissing: false };
  return {
    ...{ isLoaded: true, step: null, outcome: null },
    listing: { listed: ids.map((id) => aSong(id)), questions: [], removed: [] },
    folders: [{ folder, songs: ids.length, access: "open", result: null }],
  };
};

/** Always takes the first possible song. The browser allows sound unless `isLocked`. */
async function setUp({ ids = ["a", "b"], saved = true, isLocked = false } = {}) {
  const asked: Asked[] = [];
  const stop = vi.fn();
  const sound = {
    playOnce: vi.fn((getClip: Asked["getClip"], callbacks: Omit<Asked, "getClip">) => {
      asked.push({ getClip, ...callbacks });
      if (!isLocked) callbacks.onBegin();
      return stop;
    }),
    setPaused: vi.fn(),
  };
  const library = { state: stateWith(...ids), openMusic: vi.fn(async (id: string) => [new Blob([id])]) };
  const settings = { read: async <T>() => saved as T, write: vi.fn(async () => true) };
  const onChange = vi.fn();
  const music = createMenuMusic({ library, sound, settings, onChange, random: () => 0 });
  await music.load();
  const last = () => asked.at(-1) as Asked;
  return { music, sound, stop, library, settings, onChange, asked, last };
}
const shown = ({ state }: ReturnType<typeof createMenuMusic>) => state && [state.song.id, state.isPlaying];

test("plays only in the main menu, and goes on to another song at the end (AC-31)", async () => {
  const { music, stop, asked, last, library } = await setUp();
  expect(asked).toHaveLength(0);
  music.enter();
  expect(shown(music)).toEqual(["a", true]);
  expect(await last().getClip()).toMatchObject({ from: 0, to: null });
  expect(library.openMusic).toHaveBeenCalledWith("a");
  last().onOver(true);
  expect(shown(music)).toEqual(["b", true]);
  music.leave();
  expect(stop).toHaveBeenCalled();
  expect(music.state).toBeNull();
  music.look(); // The library changes while another screen is open
  expect(asked).toHaveLength(2);
});

test("a pause is remembered, and nothing is opened until the player goes on (AC-32)", async () => {
  const { music, sound, settings } = await setUp();
  music.enter();
  music.toggle();
  expect(shown(music)).toEqual(["a", false]);
  expect(sound.setPaused).toHaveBeenLastCalledWith(true);
  expect(settings.write).toHaveBeenLastCalledWith("menu-music", false);
  music.toggle();
  expect(shown(music)).toEqual(["a", true]);
  expect(sound.setPaused).toHaveBeenLastCalledWith(false);
  expect(sound.playOnce).toHaveBeenCalledTimes(1); // It goes on where it was

  const later = await setUp({ saved: false });
  later.music.enter();
  expect(shown(later.music)).toEqual(["a", false]);
  expect(later.asked).toHaveLength(0);
  later.music.toggle();
  expect(shown(later.music)).toEqual(["a", true]);
  later.music.toggle();
  later.music.next(); // Another song also ends the pause
  expect(shown(later.music)).toEqual(["b", true]);
});

test("before the browser allows sound, it says so, and the first press on Play does not pause (AC-31)", async () => {
  const { music, last } = await setUp({ isLocked: true });
  music.enter();
  expect(shown(music)).toEqual(["a", false]);
  music.toggle();
  last().onBegin();
  expect(shown(music)).toEqual(["a", true]);
});

test("songs that cannot be played are passed, but not without an end (AC-31)", async () => {
  const { music, asked, last } = await setUp();
  music.enter();
  last().onOver(false);
  expect(shown(music)).toEqual(["b", true]);
  for (let i = 1; i < 20; i += 1) last().onOver(false);
  expect(music.state).toBeNull();
  expect(asked).toHaveLength(20);
});

test("follows the library: the first songs, a song that is gone, and none at all (AC-31)", async () => {
  const { music, library, onChange } = await setUp({ ids: [] });
  music.enter();
  expect(music.state).toBeNull();
  expect(onChange).not.toHaveBeenCalled(); // Each drawing of a page that fails would enter the menu again
  library.state = stateWith("a", "b");
  music.look();
  expect(shown(music)).toEqual(["a", true]);
  library.state = stateWith("b");
  music.look();
  expect(shown(music)).toEqual(["b", true]);
  library.state = stateWith();
  music.look();
  expect(music.state).toBeNull();
});
