import { deleteDatabase, inTransaction, openDatabase, type Step } from "./database";
import { keepInMemory } from "./in-memory";
import type { SavedData, SavedDataCode, SavedDataReports } from "./saved-data";

const DATABASE = "strumfall-game"; // The feasibility application has another one (SPEC-002, D-2)
const SETTINGS = "settings";

/** Never change a step that was published: add one. */
export const STEPS: readonly Step[] = [
  (database) => {
    database.createObjectStore(SETTINGS);
  },
];

type Values = Omit<SavedData, "deleteEverything">;
type Connection = { values: Values; close: () => void };

function valuesIn(database: IDBDatabase, onProblem: SavedDataReports["onProblem"]): Values {
  async function change(code: SavedDataCode, work: (store: IDBObjectStore) => IDBRequest) {
    try {
      await inTransaction(database, SETTINGS, "readwrite", work);
      return true;
    } catch {
      onProblem(code);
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
    write: (name, value) => change("could-not-save", (store) => store.put(value, name)),
    remove: (name) => change("could-not-save", (store) => store.delete(name)),
  };
}

export type InBrowserOptions = SavedDataReports & { name?: string; steps?: readonly Step[] };

/** Keeps data in this browser. Where that is impossible, it keeps it until the page is closed, and reports why. */
export function keepInBrowser({ name = DATABASE, steps = STEPS, ...reports }: InBrowserOptions): SavedData {
  const memory = keepInMemory();
  const withoutSaving: Connection = { values: memory, close: () => {} };

  async function connect(): Promise<Connection> {
    const opened = await openDatabase(name, steps, reports);
    if ("code" in opened) {
      reports.onProblem(opened.code, opened.versions);
      return withoutSaving;
    }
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
    return { values: valuesIn(opened, reports.onProblem), close: () => opened.close() };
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
