const CACHE_NAME = "kanban-offline-v3";

const BASE_URL = self.registration.scope;

const APP_FILES = [
  BASE_URL,
  `${BASE_URL}index.html`,
  `${BASE_URL}script.js`,
  `${BASE_URL}style.css`,
  `${BASE_URL}manifest.json`,
  `${BASE_URL}icon-192.png`,
  `${BASE_URL}icon-512.png`,
];

const EXTERNAL_ORIGINS = [
  "https://cdn.tailwindcss.com",
  "https://fonts.googleapis.com",
  "https://fonts.gstatic.com",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_FILES))
  );

  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(
            (key) => key.startsWith("kanban-offline-") && key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      )
    )
  );

  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET") return;

  const isSameOrigin = url.origin === self.location.origin;
  const isAllowedExternal = EXTERNAL_ORIGINS.includes(url.origin);

  if (!isSameOrigin && !isAllowedExternal) return;

  event.respondWith(
    (async () => {
      // Serve the cached app immediately when navigating offline.
      if (request.mode === "navigate") {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          }

          return response;
        } catch {
          return (
            (await caches.match(request)) ||
            (await caches.match(`${BASE_URL}index.html`)) ||
            Response.error()
          );
        }
      }

      // Use cached local/CDN assets first; fetch and cache if missing.
      const cached = await caches.match(request);
      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response.ok || response.type === "opaque") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch {
        return Response.error();
      }
    })()
  );
});
