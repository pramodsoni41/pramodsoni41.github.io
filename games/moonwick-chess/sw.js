// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "moonwick-chess-", CACHE = NAME + "v1";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "lib/three.min.js", "lib/peerjs.min.js", "core.js", "actors.js", "stage.js", "theme-sea.js", "theme-sweets.js", "theme-tin.js", "theme-dino.js", "theme-crypt.js", "theme-forge.js", "online.js", "app.js", "fonts/berkshire-swash-400.woff2", "fonts/nunito-500.woff2", "fonts/nunito-700.woff2", "fonts/nunito-800.woff2"];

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
