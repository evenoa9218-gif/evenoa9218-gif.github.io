/* La Chambre de Sol — 솔의 방 · lightweight Service Worker (v5)
   - install: only the tiny core shell is precached (fast first load, no network contention)
   - runtime: static assets are cached on first fetch (cache-first + quiet background refresh)
   - HTML navigations: network-first, cached shell when offline.
   All paths are relative so the app works at the site root and under /la-chambre-de-sol/. */

const PREFIX = 'la-chambre-de-sol-';
const CACHE = PREFIX + 'v5';

/* Core shell only — keep install tiny so the first paint is instant. Everything else is
   cached lazily on its first real fetch below. */
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/salon.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.indexOf(PREFIX) === 0 && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Only handle requests inside this app's own scope (leave other Pages on the account alone).
  const scopePath = new URL('./', self.location.href).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;

  // HTML navigations: network first (fresh content when online), cached shell offline.
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') !== -1) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Static plates, scripts, styles, item images: cache first, refresh quietly in the background.
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
