/* Kissa Talk service worker — network first, cache fallback (so updates show up right away) */
const CACHE = 'kissa-talk-v19';
const SHELL = [
  './', './index.html', './css/style.css', './manifest.webmanifest',
  './js/roles.js', './js/i18n.js', './js/store.js', './js/firebase-config.js', './js/native.js', './js/sync.js', './js/audio.js', './js/live.js', './js/gemini.js', './js/reports.js', './js/app.js', './js/review.js', './js/plan.js',
  './icons/icon-192.png', './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // never touch API calls
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
