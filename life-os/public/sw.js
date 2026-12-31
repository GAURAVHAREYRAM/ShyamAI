/**
 * Lightweight PWA Service Worker — enables "Install App" on Android/iOS
 * and offline access in the gym when mobile signal is weak.
 */
const CACHE_NAME = 'life-os-pwa-v21';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './assets/logo-app.jpg',
  './assets/logo-study.jpg',
  './assets/logo-life.jpg',
  './assets/bg-study-book.png',
  './assets/bg-life-leaf.png',
  './js/app.js',
  './js/store.js',
  './js/utils.js',
  './js/upsc-engine.js',
  './js/data/upsc-plan-2027.js',
  './js/data/upsc-official-syllabus.js',
  './js/firebase-config.js',
  './js/firebase-sync.js',
  './js/components/icons.js',
  './js/components/ambient-audio.js',
  './js/components/modals.js',
  './js/views/home.js',
  './js/views/study.js',
  './js/views/study-modules.js',
  './js/views/upsc.js',
  './js/views/upsc-syllabus.js',
  './js/views/upsc-errors.js',
  './js/views/workouts.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first so updates show immediately, falling back to cache when offline in the gym
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
