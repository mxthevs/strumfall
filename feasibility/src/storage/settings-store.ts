// Keeps small settings in this browser (ADR-0014). The rest of the game knows only this interface.
export type SettingsStore = {
  /** Undefined if nothing was saved. */
  read(name: string): Promise<unknown>;
  write(name: string, value: unknown): Promise<void>;
  remove(name: string): Promise<void>;
};

const settings = "settings";

const answer = <T>(request: IDBRequest<T>) => {
  return new Promise<T>((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
};

/** Every call can fail, for example in a private window or without space. */
export function openSettings(name = "strumfall"): SettingsStore {
  let opened: Promise<IDBDatabase> | null = null;
  const open = async () => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(settings);
    const database = await answer(request);
    const forget = () => {
      opened = null; // The next call opens it again
    };
    database.onclose = forget;
    // Another page needs a newer version, or deletes everything
    database.onversionchange = () => {
      database.close();
      forget();
    };
    return database;
  };
  async function use<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    opened ??= open();
    const database = await opened.catch((error: unknown) => {
      opened = null;
      throw error;
    });
    const transaction = database.transaction(settings, mode);
    const over = new Promise<void>((done, fail) => {
      transaction.oncomplete = () => done();
      transaction.onabort = () => fail(transaction.error);
    });
    // Saved only when the whole transaction is. Its failure is also the one of the request
    const [result] = await Promise.all([answer(work(transaction.objectStore(settings))), over]);
    return result;
  }
  return {
    read: (key) => use<unknown>("readonly", (store) => store.get(key)),
    async write(key, value) {
      await use("readwrite", (store) => store.put(value, key));
    },
    remove: (key) => use("readwrite", (store) => store.delete(key)),
  };
}

/** Forgets everything with the page. For tests. */
export function rememberSettings(): SettingsStore {
  const values = new Map<string, unknown>();
  return {
    read: async (key) => values.get(key),
    async write(key, value) {
      values.set(key, structuredClone(value));
    },
    async remove(key) {
      values.delete(key);
    },
  };
}
