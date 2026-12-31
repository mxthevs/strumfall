// Keeps the values of the calibration, which the player sets by hand (SPEC-001, F-28 and F-29).
import { type Calibration, noCalibration, toCalibration } from "../settings/calibration";
import type { SettingsStore } from "../storage/settings-store";
import type { CalibrationView } from "../ui/calibration-panel";

const key = "calibration";

type Options = {
  store: SettingsStore;
  onView: (view: CalibrationView) => void;
  /** The values could not be read or saved. */
  onStoreFailed: () => void;
};

export function createKeptCalibration({ store, onView, onStoreFailed }: Options) {
  let values = noCalibration;
  let message = "";
  let changes = 0;

  const current = (): CalibrationView => ({ values, message });
  const view = () => onView(current());

  async function keep(next: Calibration, work: Promise<void>, text: string) {
    const mine = ++changes;
    values = next;
    message = "";
    view();
    let outcome = text;
    try {
      await work;
    } catch {
      onStoreFailed();
      outcome = "This browser did not save the change. The values are used until the page is closed.";
    }
    if (mine !== changes) return; // The message is about the last change, which holds both values
    message = outcome;
    view();
  }

  return {
    get view() {
      return current();
    },
    async load() {
      try {
        const saved = toCalibration(await store.read(key));
        if (changes > 0) return; // What was saved before comes too late
        values = saved;
        view();
      } catch {
        onStoreFailed(); // Zeros are used
      }
    },
    set(change: Partial<Calibration>) {
      const next = { ...values, ...change };
      void keep(next, store.write(key, next), "Saved in this browser.");
    },
    remove: () => void keep(noCalibration, store.remove(key), "Deleted. Both values are zero."),
    /** The lines of the report (F-35). */
    lines: () => [`In use: sound ${values.sound} ms, picture ${values.picture} ms`],
  };
}
