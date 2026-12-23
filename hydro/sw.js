/* App files: network first, cached copy when offline. Terrain tiles: cache first, capped. */
const APP = 'hydro-app-4', DEM = 'hydro-dem-1', MAX_DEM = 700;
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'demo.json', 'manifest.webmanifest', 'vendor/leaflet.js', 'vendor/leaflet.css', 'tools/calc.js', 'tools/pages.js', 'tools/cwc/cwc.js', 'tools/cwc/ui.js', 'tools/cwc/zones.json', 'tools/cwc/subzones.json', 'tools/cwc/rain.json', 'tools/watershed/ui.js', 'tools/watershed/worker.js', 'tools/watershed/engine.js', 'icons/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('hydro-') && n !== APP && n !== DEM).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET') return;
  if (u.pathname.includes('/elevation-tiles-prod/')) e.respondWith((async () => {
    const c = await caches.open(DEM), hit = await c.match(e.request); if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok) { const copy = r.clone(); e.waitUntil(c.put(e.request, copy).then(async () => { if (Math.random() < 0.05) { const k = await c.keys(); await Promise.all(k.slice(0, Math.max(0, k.length - MAX_DEM)).map(x => c.delete(x))); } }).catch(() => {})); }
    return r;
  })());
  else if (u.origin === location.origin) e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(APP).then(c => c.put(u.origin + u.pathname, copy))); } return r;
  }).catch(async () => (await (await caches.open(APP)).match(u.origin + u.pathname)) || Response.error()));
});
