// Offline play for this game. Fresh copy when online, saved copy when not.
const NAME = "parcel-run-", CACHE = NAME + "v1";
const SHELL = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "lib/three.module.min.js", "lib/addons/postprocessing/EffectComposer.js", "lib/addons/shaders/CopyShader.js", "lib/addons/postprocessing/ShaderPass.js", "lib/addons/postprocessing/Pass.js", "lib/addons/postprocessing/MaskPass.js", "lib/addons/postprocessing/RenderPass.js", "lib/addons/postprocessing/UnrealBloomPass.js", "lib/addons/shaders/LuminosityHighPassShader.js", "lib/addons/postprocessing/OutputPass.js", "lib/addons/shaders/OutputShader.js", "lib/addons/geometries/RoundedBoxGeometry.js", "lib/addons/utils/BufferGeometryUtils.js", "fonts/barlow-500.woff2", "fonts/barlow-600.woff2", "fonts/barlow-condensed-600.woff2", "fonts/barlow-condensed-800.woff2"];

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
