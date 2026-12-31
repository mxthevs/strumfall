import {
  type SetlistChoice,
  type SetlistView,
  STANDARD_CHOICE,
  STANDARD_VIEW,
  understandChoice,
  understandView,
} from "../library/setlist-view";
import type { createKeptSettings } from "./kept-settings";

const REST_MS = 500; // Moving through the list changes the song many times in a second

type Settings = Pick<ReturnType<typeof createKeptSettings>, "read" | "write">;

/** How the player last saw the song list, and what was chosen in it (SPEC-008, F-18 and F-23). */
export function createSetlistSettings(settings: Settings, onChange: () => void) {
  let view = STANDARD_VIEW;
  let choice = STANDARD_CHOICE;
  let timer = 0;
  const saveChoiceSoon = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => void settings.write("setlist-choice", choice), REST_MS);
  };
  return {
    get state() {
      return { view, choice };
    },
    async load() {
      const [savedView, savedChoice] = await Promise.all([
        settings.read("setlist-view", understandView, STANDARD_VIEW),
        settings.read("setlist-choice", understandChoice, STANDARD_CHOICE),
      ]);
      view = savedView;
      choice = savedChoice;
      onChange();
    },
    changeView(change: Partial<SetlistView>) {
      view = { ...view, ...change };
      onChange();
      void settings.write("setlist-view", view);
    },
    changeChoice(change: Partial<SetlistChoice>) {
      choice = { ...choice, ...change };
      onChange();
      saveChoiceSoon();
    },
    /** Everything was deleted. */
    forget() {
      clearTimeout(timer);
      view = STANDARD_VIEW;
      choice = STANDARD_CHOICE;
      onChange();
    },
  };
}
