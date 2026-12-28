// Keeps what the player chose in this browser (SPEC-001, F-33, F-39, and F-40).
import { type Preferences, toPreferences, usualPreferences } from "../settings/preferences";
import type { SettingsStore } from "../storage/settings-store";

const key = "preferences";

type Options = {
  store: SettingsStore;
  onChange: (values: Preferences) => void;
  /** The values could not be read or saved. They are used until the page is closed. */
  onStoreFailed: () => void;
};

export function createPreferences({ store, onChange, onStoreFailed }: Options) {
  let values = usualPreferences;
  let isChanged = false; // Since the page was opened, so that what was saved before comes too late
  return {
    get values() {
      return values;
    },
    async load() {
      try {
        const saved = toPreferences(await store.read(key));
        if (isChanged) return;
        values = saved;
        onChange(values);
      } catch {
        onStoreFailed();
      }
    },
    set(next: Partial<Preferences>) {
      values = { ...values, ...next };
      isChanged = true;
      onChange(values);
    },
    /** Apart from setting, because a slider changes many times while it moves. */
    async save() {
      try {
        await store.write(key, values);
      } catch {
        onStoreFailed();
      }
    },
    /** The lines of the report (F-35). */
    lines: () => {
      return [
        `Volume: ${values.volume}%`,
        `Optional Strumming: ${values.optionalStrumming ? "on" : "off"}`,
        `Resolution: ${values.resolution}`,
      ];
    },
  };
}
