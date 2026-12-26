// IndexedDB as in ADR-0014: one record per song. A whole import is one transaction, so stopping leaves the old state.
const wait = (request) => new Promise((done, failed) => { request.onsuccess = () => done(request.result); request.onerror = () => failed(request.error); });
export async function openStore() {
  const request = indexedDB.open("strumfall-spk-024", 1);
  request.onupgradeneeded = () => { request.result.createObjectStore("songs", { keyPath: "id" }); request.result.createObjectStore("folders"); };
  const database = await wait(request);
  return {
    songs: () => wait(database.transaction("songs").objectStore("songs").getAll()),
    folder: () => wait(database.transaction("folders").objectStore("folders").get("root")),
    remember: (handle) => wait(database.transaction("folders", "readwrite").objectStore("folders").put(handle, "root")),
    replace: (songs) => new Promise((done, failed) => {
      const change = database.transaction("songs", "readwrite", { durability: "strict" }), store = change.objectStore("songs");
      store.clear();
      for (const song of songs) store.put(song);
      change.oncomplete = done; change.onerror = () => failed(change.error); change.onabort = () => failed(change.error);
    }),
    close: () => database.close(),
  };
}
