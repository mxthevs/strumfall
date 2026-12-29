// Remembers which resolution suits this computer, so that not every song needs a measurement (ADR-0017).

import { isResolutionStep } from "../../../src/settings/resolution-steps";
import type { Measured } from "../rendering/picture";
import type { SettingsStore } from "../storage/settings-store";

const key = "resolution";

function toMeasured(saved: unknown): Measured | null {
  if (typeof saved !== "object" || saved === null) return null;
  const { width, height } = saved as Partial<Record<string, unknown>>;
  return typeof width === "number" && isResolutionStep(height) ? { width, height } : null;
}

/** Without a working store, it remembers until the page is closed. */
export function createResolutionMemory(store: SettingsStore, onStoreFailed: () => void) {
  let known: Measured | null = null;
  let isChanged = false; // Since the page was opened, so that what was saved before comes too late
  function set(next: Measured | null) {
    known = next;
    isChanged = true;
    (next ? store.write(key, next) : store.remove(key)).catch(onStoreFailed);
  }
  return {
    get known() {
      return known;
    },
    async load() {
      try {
        const saved = toMeasured(await store.read(key));
        if (!isChanged) known = saved;
      } catch {
        onStoreFailed();
      }
    },
    keep: (measured: Measured) => set(measured),
    /** The next song measures again. */
    forget: () => set(null),
  };
}
export type ResolutionMemory = ReturnType<typeof createResolutionMemory>;
