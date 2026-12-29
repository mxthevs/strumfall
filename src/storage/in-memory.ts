import type { SavedData } from "./saved-data";

/** Forgets everything with the page. For tests, and for browsers that refuse to save. */
export function keepInMemory(): SavedData {
  const values = new Map<string, unknown>();
  return {
    read: async (name) => structuredClone(values.get(name)),
    async write(name, value) {
      values.set(name, structuredClone(value));
      return false;
    },
    async remove(name) {
      values.delete(name);
      return false;
    },
    async deleteEverything() {
      values.clear();
      return true;
    },
  };
}
