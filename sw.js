// Service worker : l'app marche hors ligne (métro !).
// ⚠️ Incrémenter CACHE_VERSION à chaque modification d'un fichier listé dans ASSETS.

const CACHE_VERSION = 'codex-v6';
const FONT_CACHE = 'codex-fonts';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/theme.css',
  './css/app.css',
  './js/app.js',
  './js/core/catalog.js',
  './js/core/dates.js',
  './js/core/store.js',
  './js/core/xp.js',
  './js/core/money.js',
  './js/core/tresor.js',
  './js/core/skills.js',
  './js/core/arbre.js',
  './js/core/budget.js',
  './js/core/ligne.js',
  './js/ui/dom.js',
  './js/views/fiche.js',
  './js/views/chronique.js',
  './js/views/tresor.js',
  './js/views/arbre.js',
  './js/views/reglages.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_VERSION && k !== FONT_CACHE).map((k) => caches.delete(k))),
      ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET') return;

  // Polices Google : mises en cache au premier chargement, puis servies hors ligne.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const hit = await cache.match(event.request);
        if (hit) return hit;
        const res = await fetch(event.request);
        cache.put(event.request, res.clone());
        return res;
      }),
    );
    return;
  }

  // Fichiers de l'app : cache d'abord, réseau en secours.
  if (url.origin === self.location.origin) {
    event.respondWith(caches.match(event.request).then((hit) => hit ?? fetch(event.request)));
  }
});
