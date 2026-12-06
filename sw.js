
'use strict';

const CACHE_NAME = 'dayflow-shell-v5';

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

const APP_URL_SET = new Set(APP_URLS);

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

  // Zpracováváme pouze GET požadavky.
  if (request.method !== 'GET') {
    return;
  }

  // Externí domény nikdy necachujeme.
  if (url.origin !== self.location.origin) {
    return;
  }

  // Požadavky mimo aplikaci ignorujeme.
  if (!url.href.startsWith(self.registration.scope)) {
    return;
  }

  // Navigace: nejprve síť, při výpadku uložená stránka.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async response => {
          if (response.ok) {
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(INDEX_URL, response.clone());
            } catch (error) {
              // Chyba cache nesmí zablokovat načtení stránky.
            }
          }

          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(INDEX_URL);

          if (cachedPage) {
            return cachedPage;
          }

          return new Response(
            'DAYFLOW není dostupný offline. Otevři aplikaci nejprve online.',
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

  // Cachujeme pouze přesně povolené statické soubory.
  if (!APP_URL_SET.has(url.href)) {
    return;
  }

  event.respondWith(
    caches.match(request).then(async cached => {
      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(request);

        if (response.ok) {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
          } catch (error) {
            // Chyba ukládání nesmí zablokovat odpověď.
          }
        }

        return response;
      } catch {
        return new Response(
          'Soubor není dostupný offline.',
          {
            status: 503,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          }
        );
      }
    })
  );
});
