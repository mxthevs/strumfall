import {
  type SetlistChoice,
  type SetlistView,
  STANDARD_CHOICE,
  STANDARD_VIEW,
  understandChoice,
  understandView,
} from "../library/setlist-view";
import type { createKeptSettings } from "./kept-settings";
import { rested } from "./rested";

type Settings = Pick<ReturnType<typeof createKeptSettings>, "read" | "write">;

/** How the player last saw the song list, and what was chosen in it (SPEC-008, F-18 and F-23). */
export function createSetlistSettings(settings: Settings, onChange: () => void) {
  let view = STANDARD_VIEW;
  let choice = STANDARD_CHOICE;
  // Moving through the list changes the song many times in a second
  const savingChoice = rested(() => void settings.write("setlist-choice", choice));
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
      savingChoice.ask();
    },
    /** Everything was deleted. */
    forget() {
      savingChoice.cancel();
      view = STANDARD_VIEW;
      choice = STANDARD_CHOICE;
      onChange();
    },
  };
}
