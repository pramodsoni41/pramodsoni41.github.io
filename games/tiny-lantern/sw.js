// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "tiny-lantern-", CACHE = NAME + "v1";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "fonts/marcellus-latin-400.woff2", "fonts/nunito-sans-latin-500.woff2", "fonts/nunito-sans-latin-600.woff2", "fonts/nunito-sans-latin-700.woff2", "js/app.js", "js/bells.js", "js/candle.js", "js/carom.js", "js/carrom.js", "js/castle.js", "js/chase.js", "js/clay.js", "js/desk.js", "js/flies.js", "js/frogs.js", "js/gates.js", "js/gl.js", "js/glide.js", "js/hill.js", "js/kaleido.js", "js/lens.js", "js/lights.js", "js/mirrors.js", "js/moons.js", "js/net.js", "js/nine.js", "js/phys.js", "js/pits.js", "js/play.js", "js/plums.js", "js/poles.js", "js/race.js", "js/ringer.js", "js/row.js", "js/seeds.js", "js/shots.js", "js/skim.js", "js/sky.js", "js/sound.js", "js/span.js", "js/steps.js", "js/three.min.js", "js/tops.js", "js/track.js", "js/turns.js", "js/util.js", "js/yard.js", "lib/peerjs.min.js", "style.css"];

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
