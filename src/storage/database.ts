// IndexedDB with promises, conversion between versions, and an answer to other pages that hold the data.
import type { SavedDataCode, SavedDataReports } from "./saved-data";

/** Converts the data from one version to the next. It may await only requests of this transaction. */
export type Step = (database: IDBDatabase, transaction: IDBTransaction) => Promise<void> | void;

export type OpenFailure = { code: SavedDataCode; versions?: { fromVersion: number; toVersion: number } };

const PATIENCE_MS = 2000;

export function answer<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
}

/** Waits also for other pages, and says so if they do not let go of the data. */
async function answerAfterOtherPages(request: IDBOpenDBRequest, reports: SavedDataReports) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isReported = false;
  request.onblocked = () => {
    timer = setTimeout(() => {
      isReported = true;
      reports.onProblem("busy-in-another-page");
    }, PATIENCE_MS);
  };
  try {
    return await answer(request);
  } finally {
    clearTimeout(timer);
    if (isReported) reports.onSolved("busy-in-another-page");
  }
}

/** All steps or none: a step that fails takes back the ones before it. */
async function convert(database: IDBDatabase, transaction: IDBTransaction, steps: readonly Step[]) {
  try {
    for (const step of steps) await step(database, transaction);
  } catch {
    try {
      transaction.abort(); // The request to open then fails, which openDatabase reports
    } catch {
      // A failed request has already ended the transaction, with the same result
    }
  }
}

/** The version of the data is the number of steps. */
export async function openDatabase(
  name: string,
  steps: readonly Step[],
  reports: SavedDataReports,
): Promise<IDBDatabase | OpenFailure> {
  let fromVersion = 0;
  try {
    const request = indexedDB.open(name, steps.length);
    request.onupgradeneeded = (event) => {
      fromVersion = event.oldVersion;
      if (request.transaction) void convert(request.result, request.transaction, steps.slice(fromVersion));
    };
    return await answerAfterOtherPages(request, reports);
  } catch (error) {
    if (fromVersion > 0) return { code: "could-not-convert", versions: { fromVersion, toVersion: steps.length } };
    const isNewer = error instanceof DOMException && error.name === "VersionError";
    return { code: isNewer ? "newer-data" : "could-not-open" };
  }
}

export async function deleteDatabase(name: string, reports: SavedDataReports) {
  await answerAfterOtherPages(indexedDB.deleteDatabase(name), reports);
}

/** Resolves when the browser has completed the whole transaction. Only then is a change saved. */
export async function inTransaction<T>(
  database: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const transaction = database.transaction(storeName, mode);
  const completed = new Promise<void>((done, fail) => {
    transaction.oncomplete = () => done();
    transaction.onabort = () => fail(transaction.error);
  });
  // The failure of a request is also the one of its transaction, so nothing stays unheard
  const [result] = await Promise.all([answer(work(transaction.objectStore(storeName))), completed]);
  return result;
}
