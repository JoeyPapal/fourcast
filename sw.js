/* FourCast service worker — caches the app shell only. The forecast itself always goes to the network
   (the page keeps its own last good answer in localStorage).
   Bump VERSION with every release: the old cache is dropped when the new worker takes over. */
var VERSION = 'fourcast-1.1.2';
var SHELL = [
  './',
  'index.html',
  'core.js',
  'view.js',
  'app.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    // cache: 'no-cache' = always ask the server (a cheap "has it changed?"). Without it the browser's own
    // HTTP cache (GitHub Pages: max-age 600) hands back the OLD file for ten minutes after a release.
    caches.open(VERSION).then(function (cache) {
      return cache.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'no-cache' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf('fourcast-') === 0 && k !== VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // Open-Meteo: straight to the network, untouched

  // Shell: answer from the cache at once, refresh the cached copy in the background,
  // so a new release shows up on the next open even without a version bump.
  event.respondWith(
    caches.open(VERSION).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        var fresh = fetch(req.url, { cache: 'no-cache' }).then(function (res) {
          if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        }).catch(function () { return hit; });
        if (hit) { event.waitUntil(fresh); return hit; }
        return fresh;
      });
    })
  );
});
