/// <reference lib="webworker" />
// Stores the game's own files. finish-build.mjs fills in the list. A new version waits until every page is closed (ADR-0015)
declare const self: ServiceWorkerGlobalScope;
const { version, files } = "__FILES__" as unknown as { version: string; files: string[] };
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches.open(version).then((cache) => cache.addAll(files.map((file) => new Request(file, { cache: "reload" })))),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== version).map((name) => caches.delete(name)))),
  ),
);
self.addEventListener("fetch", (event) => {
  const { pathname, origin } = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    origin !== location.origin ||
    (!files.includes(pathname) && event.request.mode !== "navigate")
  )
    return;
  event.respondWith(
    caches
      .open(version)
      .then(
        async (cache) =>
          (await cache.match(event.request.mode === "navigate" ? "/" : pathname)) ?? fetch(event.request),
      ),
  );
});

export {}; // Makes this file a module, so that its "self" replaces the general one
