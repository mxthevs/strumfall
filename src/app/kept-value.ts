import type { createKeptSettings } from "./kept-settings";
import { rested } from "./rested";

type Options<Value> = {
  settings: Pick<ReturnType<typeof createKeptSettings>, "read" | "write">;
  name: string;
  /** Undefined for something that cannot be used. */
  understand: (saved: unknown) => Value | undefined;
  standard: Value;
  onChange: () => void;
};

/** Several settings that belong together, kept in this browser. */
export function createKeptValue<Value extends object>(options: Options<Value>) {
  const { settings, name, understand, standard, onChange } = options;
  let state = standard;
  const saving = rested(() => void settings.write(name, state));
  return {
    get state() {
      return state;
    },
    async load() {
      state = await settings.read(name, understand, standard);
      onChange();
    },
    change(change: Partial<Value>) {
      state = { ...state, ...change };
      onChange();
      saving.ask();
    },
    /** Everything was deleted. */
    forget() {
      saving.cancel();
      state = standard;
      onChange();
    },
  };
}
export type KeptValue<Value extends object> = ReturnType<typeof createKeptValue<Value>>;
