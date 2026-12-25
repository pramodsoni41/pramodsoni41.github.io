// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "tiny-pool-", CACHE = NAME + "v1";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "style.css", "lib/peerjs.min.js", "js/three.min.js", "js/util.js", "js/net.js", "js/gl.js", "js/tiny.js", "js/lens.js", "js/tinysound.js", "js/tiny3d.js", "js/app.js", "fonts/unbounded-600.woff2", "fonts/unbounded-800.woff2", "fonts/figtree-500.woff2", "fonts/figtree-600.woff2", "fonts/figtree-700.woff2", "fonts/figtree-800.woff2", "fonts/outfit-500.woff2", "fonts/outfit-700.woff2"];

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
