const wait = <T>(request: IDBRequest<T>) =>
  new Promise<T>((done, failed) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => failed(request.error);
  });
async function open() {
  const request = indexedDB.open("strumfall-spk-025", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("values");
  return wait(request);
}
export async function load(key: string): Promise<unknown> {
  return wait((await open()).transaction("values").objectStore("values").get(key));
}
export async function save(key: string, value: unknown): Promise<void> {
  await wait((await open()).transaction("values", "readwrite").objectStore("values").put(value, key));
}
