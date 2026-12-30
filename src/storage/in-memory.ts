import { COLLECTIONS, type SavedData } from "./saved-data";

/** Forgets everything with the page. For tests, and for browsers that refuse to save. */
export function keepInMemory(): SavedData {
  const values = new Map<string, unknown>();
  const records = { songs: new Map<string, unknown>(), folders: new Map<string, unknown>() };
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
    readRecords: async (collection) => structuredClone([...records[collection].values()]),
    async changeRecords(changes, signal) {
      const copies = structuredClone(changes);
      if (signal?.aborted) return false;
      for (const collection of COLLECTIONS) {
        const { put = [], remove = [] } = copies[collection] ?? {};
        for (const record of put) records[collection].set(record.id, record);
        for (const id of remove) records[collection].delete(id);
      }
      return false;
    },
    async deleteEverything() {
      values.clear();
      for (const collection of COLLECTIONS) records[collection].clear();
      return true;
    },
  };
}
