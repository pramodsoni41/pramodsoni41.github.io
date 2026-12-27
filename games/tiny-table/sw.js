// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "tiny-table-", CACHE = NAME + "v2";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "fonts/figtree-latin-500.woff2", "fonts/figtree-latin-600.woff2", "fonts/figtree-latin-700.woff2", "fonts/outfit-latin-500.woff2", "fonts/outfit-latin-600.woff2", "js/app.js", "js/bagatelle.js", "js/boats.js", "js/bowls.js", "js/box.js", "js/cairn.js", "js/crokinole.js", "js/croquet.js", "js/cups.js", "js/desk.js", "js/domino.js", "js/fishing.js", "js/flip.js", "js/floes.js", "js/footy.js", "js/fox.js", "js/garden.js", "js/gl.js", "js/golf.js", "js/hex.js", "js/jigsaw.js", "js/lens.js", "js/matches.js", "js/maze.js", "js/mill.js", "js/music.js", "js/net.js", "js/phys.js", "js/play.js", "js/push.js", "js/pyramid.js", "js/sand.js", "js/shots.js", "js/shuffle.js", "js/skittles.js", "js/solitaire.js", "js/sort.js", "js/sound.js", "js/spiral.js", "js/sticks.js", "js/three.min.js", "js/tiles.js", "js/toss.js", "js/turns.js", "js/twist.js", "js/util.js", "js/walls.js", "lib/peerjs.min.js", "style.css"];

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
