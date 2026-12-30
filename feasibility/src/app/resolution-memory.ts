// Remembers which resolution suits this computer, so that not every song needs a measurement (SPEC-004, F-7).

import type { Measured } from "../../../src/rendering/picture";
import { isGraphicsLevel } from "../../../src/settings/graphics-levels";
import { isResolutionStep } from "../../../src/settings/resolution-steps";
import type { SettingsStore } from "../storage/settings-store";

const key = "resolution";

function toMeasured(saved: unknown): Measured | null {
  if (typeof saved !== "object" || saved === null) return null;
  const { level, width, height } = saved as Partial<Record<string, unknown>>;
  if (!isGraphicsLevel(level) || typeof width !== "number" || !isResolutionStep(height)) return null;
  return { level, width, height };
}

/** Without a working store, it remembers until the page is closed. */
export function createResolutionMemory(store: SettingsStore, onStoreFailed: () => void) {
  let known: Measured | null = null;
  let isChanged = false; // Since the page was opened, so that what was saved before comes too late
  function set(next: Measured | null, isSaved: boolean) {
    known = next;
    isChanged = true;
    (isSaved ? store.write(key, next) : store.remove(key)).catch(onStoreFailed);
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
    keep: (measured: Measured) => set(measured, true),
    /** It went down during a song. That counts until the page is closed, and the next visit measures again. */
    lower: (lowered: Measured) => set(lowered, false),
    /** The next song measures again. */
    forget: () => set(null, false),
  };
}
export type ResolutionMemory = ReturnType<typeof createResolutionMemory>;
