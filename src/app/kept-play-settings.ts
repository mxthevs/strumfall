import { type PlaySettings, STANDARD_PLAY_SETTINGS, understandPlaySettings } from "../settings/play-settings";
import type { createKeptSettings } from "./kept-settings";
import { rested } from "./rested";

const NAME = "play";

type Settings = Pick<ReturnType<typeof createKeptSettings>, "read" | "write">;

/** Volume, timing, and strumming, kept in this browser (SPEC-009, F-20). */
export function createKeptPlaySettings(settings: Settings, onChange: () => void) {
  let state = STANDARD_PLAY_SETTINGS;
  const saving = rested(() => void settings.write(NAME, state));
  return {
    get state() {
      return state;
    },
    async load() {
      state = await settings.read(NAME, understandPlaySettings, STANDARD_PLAY_SETTINGS);
      onChange();
    },
    change(change: Partial<PlaySettings>) {
      state = { ...state, ...change };
      onChange();
      saving.ask();
    },
    /** Everything was deleted. */
    forget() {
      saving.cancel();
      state = STANDARD_PLAY_SETTINGS;
      onChange();
    },
  };
}
export type KeptPlaySettings = ReturnType<typeof createKeptPlaySettings>;
