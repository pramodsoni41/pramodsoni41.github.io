// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "home-by-eight-", CACHE = NAME + "v1";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "fonts/mukta-devanagari-400.woff2", "fonts/mukta-devanagari-600.woff2", "fonts/mukta-latin-400.woff2", "fonts/mukta-latin-600.woff2", "fonts/rozha-one-devanagari-400.woff2", "fonts/rozha-one-latin-400.woff2", "js/city.js", "js/engine.js", "js/hero.js", "js/main.js", "js/map.js", "js/people.js", "js/props.js", "js/story.js", "js/street.js", "lib/three.min.js", "style.css"];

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
