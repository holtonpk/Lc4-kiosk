// Image cache for the kiosk. Optimized photos (/_next/image) are answered from
// the kiosk's own storage after the first time they are fetched: no network
// round trip, and they still show if the connection drops. A photo's address
// changes whenever the photo itself is replaced, so a stored copy never goes
// stale. Pages, scripts and data are not touched: they always come from the
// network as before.

const CACHE = "lc4-images-v1";
const MAX_ENTRIES = 800;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE && name.startsWith("lc4-images-")) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES))) await cache.delete(key);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname !== "/_next/image") return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(url.href);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) {
        event.waitUntil(cache.put(url.href, response.clone()).then(() => trim(cache)));
      }
      return response;
    })(),
  );
});
