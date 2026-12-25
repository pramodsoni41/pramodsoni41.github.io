// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "chai-street-", CACHE = NAME + "v1";
const THREE = "https://cdn.jsdelivr.net/npm/three@0.152.2/build/three.min.js";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "lib/peerjs.min.js", "online.js", "fonts/modak-400.woff2", "fonts/baloo-2-500.woff2", "fonts/baloo-2-700.woff2", "fonts/baloo-2-800.woff2", THREE];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith(NAME) && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.url === THREE) return e.respondWith(caches.match(THREE).then(r => r || fetch(e.request)));
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
