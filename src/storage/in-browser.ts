import { abort, answer, deleteDatabase, inTransaction, openDatabase, type Step } from "./database";
import { keepInMemory } from "./in-memory";
import {
  COLLECTIONS,
  type RecordChanges,
  type SavedData,
  type SavedDataCode,
  type SavedDataReports,
} from "./saved-data";

export const DATABASE = "strumfall-game"; // The feasibility application has another one (SPEC-002, D-2)
const SETTINGS = "settings";

/** Never change a step that was published: add one. */
export const STEPS: readonly Step[] = [
  (database) => {
    database.createObjectStore(SETTINGS);
  },
  // The library (SPEC-007)
  (database) => {
    for (const collection of COLLECTIONS) database.createObjectStore(collection, { keyPath: "id" });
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

type Work = (transaction: IDBTransaction) => Promise<void> | void;
const inSettings = (transaction: IDBTransaction) => transaction.objectStore(SETTINGS);
/** Stands for the records among the names of settings. */
const RECORDS = " records";

/** Copying records takes time in which the page can do nothing else, so thousands of them are handed over in parts. */
const RECORDS_AT_ONCE = 250;

async function putRecords(transaction: IDBTransaction, changes: RecordChanges) {
  for (const collection of COLLECTIONS) {
    const { put = [], remove = [] } = changes[collection] ?? {};
    const store = transaction.objectStore(collection);
    const requests: (() => IDBRequest)[] = [
      ...put.map((record) => () => store.put(record)),
      ...remove.map((id) => () => store.delete(id)),
    ];
    for (const [i, ask] of requests.entries()) {
      const request = ask();
      // The transaction stays open only while it is asked for something, so nothing else may be waited for here
      if (i % RECORDS_AT_ONCE === RECORDS_AT_ONCE - 1) await answer(request);
    }
  }
}

/** The names of changes that could not be saved are kept in `unsaved`, which the caller owns. */
function valuesIn(database: IDBDatabase, unsaved: Set<string>, { onProblem, onSolved }: SavedDataReports): Values {
  async function change(name: string, storeNames: string | readonly string[], work: Work, signal?: AbortSignal) {
    try {
      await inTransaction(database, storeNames, "readwrite", work);
      if (unsaved.delete(name) && !unsaved.size) onSolved("could-not-save");
      return true;
    } catch {
      if (signal?.aborted) return false; // As the caller wanted
      unsaved.add(name);
      onProblem("could-not-save");
      return false;
    }
  }
  async function read<T, I = T>(
    name: string,
    ask: (store: IDBObjectStore) => IDBRequest<T>,
    instead: I,
  ): Promise<T | I> {
    try {
      return await inTransaction(database, name, "readonly", (transaction) => {
        return answer(ask(transaction.objectStore(name)));
      });
    } catch {
      onProblem("could-not-read");
      return instead;
    }
  }
  return {
    read: (name) => read<unknown>(SETTINGS, (store) => store.get(name), undefined),
    readRecords: (collection) => read<unknown[], null>(collection, (store) => store.getAll(), null),
    write: (name, value) => change(name, SETTINGS, (transaction) => void inSettings(transaction).put(value, name)),
    remove: (name) => change(name, SETTINGS, (transaction) => void inSettings(transaction).delete(name)),
    changeRecords(changes, signal) {
      const work = (transaction: IDBTransaction) => {
        signal?.addEventListener("abort", () => abort(transaction));
        if (!signal?.aborted) return putRecords(transaction, changes);
        abort(transaction);
      };
      return change(RECORDS, COLLECTIONS, work, signal);
    },
  };
}

export type InBrowserOptions = SavedDataReports & { name?: string; steps?: readonly Step[] };

/** Keeps data in this browser. Where that is impossible, it keeps it until the page is closed, and reports why. */
export function keepInBrowser({ name = DATABASE, steps = STEPS, ...reports }: InBrowserOptions): SavedData {
  const memory = keepInMemory();
  const unsaved = new Set<string>();
  const withoutSaving: Connection = { values: { ...memory, readRecords: async () => null }, close: () => {} };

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
    readRecords: async (collection) => (await connection).values.readRecords(collection),
    changeRecords: async (changes, signal) => (await connection).values.changeRecords(changes, signal),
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
