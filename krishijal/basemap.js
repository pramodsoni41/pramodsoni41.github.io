"use strict";
/* Leaflet base map with the SWAT layer drawn from the 30 m grid, plus location lookup. */
const COVER = {10: "Trees", 20: "Shrubs", 30: "Grassland", 40: "Cropland", 50: "Built-up", 60: "Bare ground", 80: "Water", 90: "Wetland"};
const SLOPE = ["", "Under 2% (nearly flat)", "2–5% (gentle)", "5–10% (moderate)", "10–15% (sloping)", "15–30% (steep)", "Over 30% (very steep)"];
const Field = (() => {
  const G = window.DATA.geo.grid, R = 6378137, rad = Math.PI / 180; let map, layer, px = null, colors = {}, value = null, pin, ring, onPick, rivers = {}, hot = null;
  const cell = (lat, lng) => [Math.floor((R * lng * rad - G.x0) / G.px), Math.floor((G.y1 - R * Math.log(Math.tan(Math.PI / 4 + lat * rad / 2))) / G.px)];
  function decode() {
    return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = G.w; c.height = G.h; const x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(im, 0, 0); px = x.getImageData(0, 0, G.w, G.h).data; ok(); }; im.onerror = no; im.src = G.png; });
  }
  /* what the grid holds at a point; if that land is not modelled, the nearest modelled land */
  function at(lat, lng) {
    if (!px) return null; const [c, r] = cell(lat, lng); if (c < 0 || r < 0 || c >= G.w || r >= G.h) return null;
    const i = 4 * (r * G.w + c); if (!px[i + 2]) return null;
    const out = {hru: px[i], cover: COVER[px[i + 1]] || "Unknown", slope: SLOPE[px[i + 2]], away: 0}; if (out.hru) return out;
    let best = Infinity; for (let d = 1; d < 200 && d <= best; d++) for (let a = -d; a <= d; a++) for (const [x, y] of [[c + a, r - d], [c + a, r + d], [c - d, r + a], [c + d, r + a]]) {
      if (x < 0 || y < 0 || x >= G.w || y >= G.h) continue; const h = px[4 * (y * G.w + x)], q = Math.hypot(x - c, y - r); if (h && q < best) { best = q; out.hru = h; out.away = Math.round(q * 30); } }
    return out;
  }
  function distance(lat, lng) { let m = Infinity; for (const p of D.geo.subll) for (const l of p) for (const [a, b] of l) { const s = Math.sin((a - lat) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(lat * rad) * Math.sin((b - lng) * rad / 2) ** 2; m = Math.min(m, 12742 * Math.asin(Math.sqrt(s))); } return m; }
  function mark(lat, lng, acc) {
    if (pin) pin.remove(); if (ring) { ring.remove(); ring = null; }
    pin = L.circleMarker([lat, lng], {radius: 8, color: "#fff", weight: 3, fillColor: "#dc3c3d", fillOpacity: 1, interactive: false}).addTo(map);
    if (acc) ring = L.circle([lat, lng], {radius: acc, color: "#dc3c3d", weight: 1, fillOpacity: .1, interactive: false}).addTo(map);
  }
  const home = () => map.fitBounds(L.latLngBounds(D.geo.subll.flat(2)), {padding: [10, 10]});
  async function init(id, pick) {
    onPick = pick; await decode();
    map = L.map(id, {fadeAnimation: false, zoomControl: true}); home();
    const esri = "https://server.arcgisonline.com/ArcGIS/rest/services/";
    const sat = L.layerGroup([L.tileLayer(esri + "World_Imagery/MapServer/tile/{z}/{y}/{x}", {maxZoom: 19, maxNativeZoom: 17, attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics"}), L.tileLayer(esri + "Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {maxZoom: 19, maxNativeZoom: 17, pane: "tooltipPane"})]);
    const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: "&copy; OpenStreetMap contributors"});
    const Model = L.GridLayer.extend({createTile(co) {
      const t = L.DomUtil.create("canvas"), n = t.width = t.height = 256, x = t.getContext("2d"), im = x.createImageData(n, n), W = 2 * Math.PI * R / 2 ** co.z, X = -Math.PI * R + co.x * W, Y = Math.PI * R - co.y * W;
      for (let j = 0; j < n; j++) { const r = Math.floor((G.y1 - (Y - (j + .5) * W / n)) / G.px); if (r < 0 || r >= G.h) continue;
        for (let i = 0; i < n; i++) { const c = Math.floor((X + (i + .5) * W / n - G.x0) / G.px); if (c < 0 || c >= G.w) continue; const k = colors[px[4 * (r * G.w + c)]]; if (k) { const o = 4 * (j * n + i); im.data[o] = k[0]; im.data[o + 1] = k[1]; im.data[o + 2] = k[2]; im.data[o + 3] = 255; } } }
      x.putImageData(im, 0, 0); return t; }});
    layer = new Model({opacity: .75, maxZoom: 19, attribution: "Land cover &copy; ESA WorldCover 2021"}); sat.addTo(map); layer.addTo(map);
    const lines = L.layerGroup([...D.geo.subll.map(p => L.polyline(p, {color: "#fff", weight: 1.5, interactive: false})), ...D.geo.rivll.map(r => rivers[r.ch] = L.polyline(r.p.flat(1), {color: "#00e5ff", weight: 1 + r.o * .7, interactive: false}))]).addTo(map);
    L.control.layers({"Satellite": sat, "Street map": osm}, {"Model results": layer, "Rivers and sub-basins": lines}, {collapsed: innerWidth < 700}).addTo(map); L.control.scale({imperial: false}).addTo(map);
    const tt = L.tooltip({direction: "top", offset: [0, -8]});
    map.on("mousemove", e => { const f = at(e.latlng.lat, e.latlng.lng); if (f && !f.away && value) tt.setLatLng(e.latlng).setContent(document.createTextNode(value(f.hru)).textContent).addTo(map); else tt.remove(); });
    map.on("mouseout", () => tt.remove()); map.on("click", e => { tt.remove(); go(e.latlng.lat, e.latlng.lng, null, false); });
  }
  function go(lat, lng, acc, gps) {
    const f = at(lat, lng); mark(lat, lng, acc);
    if (gps) { if (f) map.setView([lat, lng], 15); else map.fitBounds(L.latLngBounds(D.geo.subll.flat(2)).extend([lat, lng]), {padding: [30, 30]}); }
    onPick({lat, lng, acc, gps, f, km: f ? 0 : distance(lat, lng)});
  }
  function paint(c, label, ch) { if (hot) { hot.remove(); hot = null; } if (map && ch != null && rivers[ch]) hot = L.polyline(rivers[ch].getLatLngs(), {color: "#ff2bd6", weight: 6, interactive: false}).addTo(map); if (pin) pin.bringToFront(); colors = c; value = label; if (layer) { layer.redraw(); map.invalidateSize(); } }
  return {init, paint, go, home, at, clear() { if (pin) pin.remove(); if (ring) ring.remove(); pin = ring = null; }, opacity: v => layer.setOpacity(v), get ready() { return !!layer; }};
})();
