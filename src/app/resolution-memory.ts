// Remembers which resolution suits this computer, so that not every song needs a measurement (SPEC-004, F-7).
import type { Measured } from "../rendering/picture";
import { isGraphicsLevel } from "../settings/graphics-levels";
import { isResolutionStep } from "../settings/resolution-steps";
import type { createKeptSettings } from "./kept-settings";

const NAME = "resolution";

export function understandMeasured(saved: unknown): Measured | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const { level, width, height } = saved as Partial<Record<string, unknown>>;
  if (!isGraphicsLevel(level) || typeof width !== "number" || !isResolutionStep(height)) return undefined;
  return { level, width, height };
}

export function createResolutionMemory({ read, write }: Pick<ReturnType<typeof createKeptSettings>, "read" | "write">) {
  let known: Measured | null = null;
  return {
    get known() {
      return known;
    },
    async load() {
      const saved = await read<Measured | null>(NAME, understandMeasured, null);
      known ??= saved;
    },
    keep(measured: Measured) {
      known = measured;
      void write(NAME, measured);
    },
    /** It went down during a song. That counts until the page is closed, and the next visit measures again. */
    lower(lowered: Measured) {
      known = lowered;
      void write(NAME, undefined);
    },
    /** Everything was deleted. */
    forget() {
      known = null;
    },
  };
}
export type ResolutionMemory = ReturnType<typeof createResolutionMemory>;
