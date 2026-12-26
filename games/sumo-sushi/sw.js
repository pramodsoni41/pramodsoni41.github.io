// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "sumo-sushi-", CACHE = NAME + "v1";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "engine.js", "fonts/dela-gothic-one-latin-400.woff2", "fonts/zen-kaku-gothic-new-latin-500.woff2", "fonts/zen-kaku-gothic-new-latin-700.woff2", "game.js", "kit.js", "lib/addons/geometries/RoundedBoxGeometry.js", "lib/three.module.min.js", "rules.js", "sushi.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith(NAME) && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
