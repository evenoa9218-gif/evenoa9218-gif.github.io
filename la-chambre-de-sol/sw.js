/* La Chambre de Sol — 솔의 방 · lightweight Service Worker
   Caches the static plates so the home-screen app opens instantly, even offline.
   All paths are relative so the app works both at the site root and under
   /la-chambre-de-sol/ on GitHub Pages (and inside the Pickle mini-app folder). */

const PREFIX = 'la-chambre-de-sol-';
const CACHE = PREFIX + 'v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/salon.webp',
  './assets/salon-open.webp',
  './assets/archive.webp',
  './assets/perfume.webp',
  './assets/armoire.webp',
  './assets/atelier.webp',
  './assets/ambient-salon.webp',
  './assets/ambient-archive.webp',
  './assets/ambient-perfume.webp',
  './assets/ambient-armoire.webp',
  './assets/ambient-atelier.webp',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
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

  // Static plates & icons: cache first, refresh quietly in the background.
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
