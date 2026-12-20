// Keep private pages, locale-specific HTML, Next navigation and APIs network-only.
const CACHE_NAME = "nucleus-cards-static-v2";
const ASSETS = ["/icon.svg", "/manifest.webmanifest"];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.delete("nucleus-cards-v1").then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("authorization")) return;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    url.search ||
    !ASSETS.includes(url.pathname)
  )
    return;
  event.respondWith(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.match(request).then((hit) => hit ?? fetch(request)),
      ),
  );
});
