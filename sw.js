
const CACHE_NAME = 'dayflow-shell-v2';

const APP_FILES = [
  './',
  './index.html',
  './style.css',
  './db.js',
  './app.js',
  './manifest.json'
];

const APP_URLS = APP_FILES.map(file =>
  new URL(file, self.registration.scope).href
);

const INDEX_URL = new URL(
  './index.html',
  self.registration.scope
).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key =>
            key.startsWith('dayflow-') &&
            key !== CACHE_NAME
          )
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  if (!url.href.startsWith(self.registration.scope)) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();

            caches.open(CACHE_NAME).then(cache =>
              cache.put(INDEX_URL, copy)
            );
          }

          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(INDEX_URL);

          if (cachedPage) {
            return cachedPage;
          }

          return new Response(
            'DAYFLOW není zatím dostupný offline. Otevři aplikaci nejprve online.',
            {
              status: 503,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8'
              }
            }
          );
        })
    );

    return;
  }

  event.respondWith(
    caches.match(request).then(async cached => {
      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response.ok) {
          const copy = response.clone();

          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, copy);
        }

        return response;
      } catch {
        return new Response('Soubor není dostupný offline.', {
          status: 503
        });
      }
    })
  );
});
