import type { SavedData } from "../storage/saved-data";

/** Settings in use, and their saved copies (SPEC-002, F-16, F-17, F-21, and F-22). */
export function createKeptSettings(saved: SavedData, onNotUnderstood: () => void) {
  // What the player chose counts until the page is closed, whether it could be saved or not
  const inUse = new Map<string, unknown>();
  return {
    /** The value is checked by `understand`, which gives undefined for one that it cannot use. */
    async read<T>(name: string, understand: (value: unknown) => T | undefined, standard: T): Promise<T> {
      const value = inUse.has(name) ? undefined : await saved.read(name);
      if (inUse.has(name)) return inUse.get(name) as T; // Also if it was changed in the meantime
      if (value === undefined) return standard;
      const understood = understand(value);
      if (understood === undefined) {
        onNotUnderstood();
        return standard;
      }
      inUse.set(name, understood);
      return understood;
    },
    /** Resolves to whether the value is saved. */
    write(name: string, value: unknown): Promise<boolean> {
      inUse.set(name, value);
      return saved.write(name, value);
    },
    /** Resolves to whether nothing is left. Then every setting has its default again. */
    async deleteEverything(): Promise<boolean> {
      const before = [...inUse];
      const isDeleted = await saved.deleteEverything();
      if (!isDeleted) return false;
      for (const [name, value] of before) {
        if (inUse.get(name) === value) inUse.delete(name); // Not if the player has chosen something new since
      }
      return true;
    },
  };
}
