import { deleteDatabase, inTransaction, openDatabase, type Step } from "./database";
import { keepInMemory } from "./in-memory";
import type { SavedData, SavedDataCode, SavedDataReports } from "./saved-data";

export const DATABASE = "strumfall-game"; // The feasibility application has another one (SPEC-002, D-2)
const SETTINGS = "settings";

/** Never change a step that was published: add one. */
export const STEPS: readonly Step[] = [
  (database) => {
    database.createObjectStore(SETTINGS);
  },
];

// Each of these is over once the data is open
const CONNECTION_CODES: readonly SavedDataCode[] = [
  "could-not-open",
  "could-not-convert",
  "newer-data",
  "newer-game-in-another-page",
  "deleted-in-another-page",
];

type Values = Omit<SavedData, "deleteEverything">;
type Connection = { values: Values; close: () => void };

/** The names of changes that could not be saved are kept in `unsaved`, which the caller owns. */
function valuesIn(database: IDBDatabase, unsaved: Set<string>, { onProblem, onSolved }: SavedDataReports): Values {
  async function change(name: string, work: (store: IDBObjectStore) => IDBRequest) {
    try {
      await inTransaction(database, SETTINGS, "readwrite", work);
      if (unsaved.delete(name) && !unsaved.size) onSolved("could-not-save");
      return true;
    } catch {
      unsaved.add(name);
      onProblem("could-not-save");
      return false;
    }
  }
  return {
    async read(name) {
      try {
        return await inTransaction<unknown>(database, SETTINGS, "readonly", (store) => store.get(name));
      } catch {
        onProblem("could-not-read");
        return undefined;
      }
    },
    write: (name, value) => change(name, (store) => store.put(value, name)),
    remove: (name) => change(name, (store) => store.delete(name)),
  };
}

export type InBrowserOptions = SavedDataReports & { name?: string; steps?: readonly Step[] };

/** Keeps data in this browser. Where that is impossible, it keeps it until the page is closed, and reports why. */
export function keepInBrowser({ name = DATABASE, steps = STEPS, ...reports }: InBrowserOptions): SavedData {
  const memory = keepInMemory();
  const unsaved = new Set<string>();
  const withoutSaving: Connection = { values: memory, close: () => {} };

  async function connect(): Promise<Connection> {
    const opened = await openDatabase(name, steps, reports);
    if ("code" in opened) {
      reports.onProblem(opened.code, opened.versions);
      return withoutSaving;
    }
    for (const code of CONNECTION_CODES) reports.onSolved(code);
    // Another page needs a newer version, or has deleted everything. This page must not bring its old values back
    opened.onversionchange = ({ newVersion }) => {
      opened.close();
      connection = Promise.resolve(withoutSaving);
      reports.onProblem(newVersion === null ? "deleted-in-another-page" : "newer-game-in-another-page");
    };
    // The browser itself threw the data away. Connecting at once, and not with the next change, keeps this page
    // reachable for the event above
    opened.onclose = () => {
      connection = connect();
    };
    return { values: valuesIn(opened, unsaved, reports), close: () => opened.close() };
  }

  let connection = connect();
  return {
    read: async (key) => (await connection).values.read(key),
    write: async (key, value) => (await connection).values.write(key, value),
    remove: async (key) => (await connection).values.remove(key),
    async deleteEverything() {
      const before = connection;
      const isDeleted = (async () => {
        (await before).close();
        await memory.deleteEverything();
        try {
          await deleteDatabase(name, reports);
          unsaved.clear();
          reports.onSolved("could-not-save");
          reports.onSolved("could-not-delete");
          return true;
        } catch {
          reports.onProblem("could-not-delete");
          return false;
        }
      })();
      connection = isDeleted.then(connect); // Whatever is saved from now on waits for the end of the deletion
      return isDeleted;
    },
  };
}
