// Brain Dump TEST v63 (Jan 1 2027)
const CACHE_NAME = 'brain-dump-test-v63'; // replaces brain-dump-test-v62; activate deletes old caches
const SHELL = [ // ?v= must match APP_VERSION and index.html, so a new page never runs old saved files
  './',
  './index.html',
  './styles.css?v=63',
  './fonts/Fraunces-latin.woff2', './fonts/SourceSerif4-latin.woff2', './fonts/Caveat-latin.woff2',
  './app-core.js?v=63',
  './app-ui.js?v=63', './missed.js?v=63',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))) // fresh copies, so an updated v51 replaces the cached one
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('brain-dump-test-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isHTML = req.mode === 'navigate' ||
    (req.headers.get('accept') || '').includes('text/html') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/');

  if (isHTML) {
    // Network-first so new deploys take effect; fall back to cache offline.
    event.respondWith(
      fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return res;
      }).catch(() =>
        caches.match(req).then(cached => cached || caches.match('./index.html') || caches.match('./'))
      )
    );
    return;
  }

  // Cache-first for app-shell assets (icons, manifest, etc.).
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});

// v51: lock-screen notifications from bd-push.
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil(self.registration.showNotification(d.title || 'Brain Dump', {
    body: d.body || '', tag: d.tag || 'brain-dump', icon: './icon-192.png', badge: './icon-192.png', data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = self.registration.scope; // always this copy of the app: REAL opens REAL, TEST opens TEST
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const win = list.find(c => new URL('.', c.url).href === target);
    if (win) return win.focus();
    return self.clients.openWindow(target);
  }));
});
