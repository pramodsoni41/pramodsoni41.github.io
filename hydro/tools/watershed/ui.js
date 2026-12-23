/* Watershed screen: map, bottom sheet, worker messages, export. */
const Watershed = (() => {
  const MAPS = {
    Topographic: ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', 17, 'Map: OpenStreetMap, SRTM | Style: OpenTopoMap (CC-BY-SA)'],
    Streets: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', 19, '&copy; OpenStreetMap contributors'],
    Satellite: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 18, 'Imagery: Esri, Maxar, Earthstar Geographics']
  };
  const SNAPS = [[0, 'Exact point'], [100, 'Within 100 m'], [200, 'Within 200 m'], [500, 'Within 500 m'], [1000, 'Within 1 km']];
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('hydro.' + k); localStorage.setItem('hydro.' + k, v); } catch { return null; } };
  const num = (v, d) => v.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d });
  const area = (a) => num(a, a < 10 ? 2 : a < 1000 ? 1 : 0) + ' km²';
  const esc = (s) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const api = { area, pending: null, current: null };
  let map, base, layers, el, sheet, worker, res = null, name = '', tap = null, slideTimer;

  function open(stage) {
    el = stage;
    if (!map) {
      el.innerHTML = `<div class="bar"><button id="wsBack">Tools</button><select id="wsMap" aria-label="Map style">${Object.keys(MAPS).map(k => `<option>${k}</option>`).join('')}</select></div><div id="map"></div><div class="sheet" id="wsSheet" aria-live="polite"></div>`;
      sheet = document.getElementById('wsSheet');
      document.getElementById('wsBack').onclick = () => { location.hash = ''; };
      map = L.map('map', { zoomControl: false });
      map.attributionControl.setPrefix('');
      const v = (pref('view') || '').split(',').map(Number);
      map.setView(v.length === 3 && v.every(isFinite) ? [v[0], v[1]] : [23.5, 80.5], v.length === 3 ? v[2] : 6);
      map.on('moveend', () => { const c = map.getCenter(); pref('view', [c.lat.toFixed(5), c.lng.toFixed(5), map.getZoom()]); });
      map.on('click', (e) => { if (!worker?.busy) mark(e.latlng.lat, e.latlng.wrap().lng); });
      api.map = map; layers = L.layerGroup().addTo(map);
      const pick = document.getElementById('wsMap'), use = () => {
        const m = MAPS[pick.value]; if (base) base.remove();
        base = L.tileLayer(m[0], { maxZoom: 19, maxNativeZoom: m[1], attribution: m[2] }).addTo(map); pref('map', pick.value);
      };
      if (MAPS[pref('map')]) pick.value = pref('map'); pick.onchange = use; use();
      idle();
    }
    setTimeout(() => {
      map.invalidateSize();
      if (api.pending) { const p = api.pending; api.pending = null; stop(); name = p.name; show(p.result, true); }
    }, 0);
  }
  function close() { if (worker?.busy) { stop(); idle(); } }
  function stop() { worker?.terminate(); worker = null; }

  function mark(lat, lon) {
    tap = [lat, lon]; res = null; layers.clearLayers();
    L.circleMarker(tap, { radius: 8, color: '#fff', weight: 3, fillColor: '#d8402a', fillOpacity: 1 }).addTo(layers); idle();
  }
  function idle(error) {
    const s = +(pref('snap') ?? 200);
    sheet.innerHTML = `<h2>${tap ? 'Outlet set' : 'Tap a river to set the outlet'}</h2>
      ${error ? `<p class="note warn" role="alert">${esc(error)}</p>` : `<p>${tap ? 'Everything draining to this point becomes the basin.' : 'Zoom in until you can see the channel, then tap on it.'}</p>`}
      <div class="row"><label class="f">Move to largest stream<select id="wsSnap">${SNAPS.map(([v, t]) => `<option value="${v}" ${v === s ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="f">Latitude, longitude<input id="wsLL" inputmode="text" autocomplete="off" placeholder="22.7360, 80.5130" value="${tap ? tap.map(v => v.toFixed(5)).join(', ') : ''}"></label></div>
      <div class="row"><button class="btn" id="wsGps">Use my location</button><button class="btn main" id="wsGo" ${tap ? '' : 'disabled'}>Delineate</button></div>`;
    const $ = (i) => document.getElementById(i);
    $('wsSnap').onchange = (e) => pref('snap', e.target.value);
    $('wsLL').onchange = (e) => {
      const p = (e.target.value.match(/-?\d+(\.\d+)?/g) || []).map(Number);
      if (p.length === 2 && Math.abs(p[0]) <= 80 && Math.abs(p[1]) <= 180) { mark(p[0], p[1]); map.setView(tap, Math.max(map.getZoom(), 14)); }
      else if (e.target.value.trim()) idle('Enter latitude then longitude in decimal degrees, for example 22.7360, 80.5130.');
    };
    $('wsGps').onclick = () => {
      if (!navigator.geolocation) return idle('This browser does not share location.');
      $('wsGps').textContent = 'Locating'; $('wsGps').disabled = true;
      navigator.geolocation.getCurrentPosition(
        p => { mark(p.coords.latitude, p.coords.longitude); map.setView(tap, 15); },
        e => idle(e.code === 1 ? 'Location is blocked for this app. Allow it in your phone settings, or tap the map.' : 'Could not find your location. Try again outdoors, or tap the map.'),
        { enableHighAccuracy: true, timeout: 20000 });
    };
    $('wsGo').onclick = () => start(false);
  }

  function start(plains) {
    sheet.innerHTML = `<h2 id="wsSay">Downloading terrain</h2><div class="track"><i id="wsBar"></i></div><div class="row"><button class="btn" id="wsStop">Cancel</button></div>`;
    document.getElementById('wsStop').onclick = () => { stop(); idle(); };
    stop(); worker = new Worker('tools/watershed/worker.js'); worker.busy = true; name = '';
    worker.onerror = () => { stop(); idle('The calculation stopped unexpectedly. The phone may be low on memory: close other apps and try again.'); };
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') {
        document.getElementById('wsSay').textContent = data.text;
        document.getElementById('wsBar').style.width = data.frac == null ? '100%' : data.frac * 100 + '%';
      } else if (data.type === 'result') { worker.busy = false; show(data.result); }
      else if (data.type === 'streams') { if (res) { res.net = data.net; draw(); netText(); } }
      else if (data.type === 'error') { stop(); idle(data.text); }
    };
    worker.postMessage({ type: 'delineate', lat: tap[0], lon: tap[1], plains, snapM: Math.max(plains ? 600 : 0, +(pref('snap') ?? 200)) });
  }

  const flip = (l) => l.map(p => [p[1], p[0]]);
  function draw() {
    layers.clearLayers();
    L.polygon(flip(res.ring), { color: '#d8402a', weight: 3, fillColor: '#d8402a', fillOpacity: 0.07, interactive: false }).addTo(layers);
    res.net.reaches.forEach(r => L.polyline(flip(r.line), { color: '#1673b8', weight: 0.8 + r.order, interactive: false }).addTo(layers));
    L.polyline(flip(res.path), { color: '#10262b', weight: 2, dashArray: '2 6', interactive: false }).addTo(layers);
    L.circleMarker([res.outlet[1], res.outlet[0]], { radius: 7, color: '#fff', weight: 3, fillColor: '#d8402a', fillOpacity: 1, interactive: false }).addTo(layers);
  }
  const netRows = () => [['Total stream length', num(res.net.lengthKm, 1) + ' km'], ['Drainage density', num(res.net.lengthKm / res.areaKm2, 2) + ' km/km²'], ['Highest stream order', res.net.order || 'None'], ['Stream reaches', res.net.reaches.length]];
  const rows = (r) => r.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  function netText() {
    document.getElementById('wsNet').innerHTML = rows(netRows());
    const t = document.getElementById('wsThT'); if (t) t.textContent = area(res.net.minKm2);
  }
  function shape(q) {
    const A = q.areaKm2, Lm = q.pathKm * 1000, S = Lm ? q.fallM / Lm : 0;
    const out = [['Perimeter', num(q.perimeterKm, 1) + ' km'], ['Longest flow path', num(q.pathKm, 1) + ' km'], ['Fall along flow path', num(q.fallM, 0) + ' m'], ['Flow path slope', num(S * 100, 2) + '%'], ...(q.Seq ? [['Stream slope (CWC)', num(q.Seq, 2) + ' m/km'], ['Stream length to centroid', num(q.LcKm, 1) + ' km']] : []),
      ['Mean land slope', num(q.slope * 100, 1) + '%'], ['Mean elevation', num(q.zmean, 0) + ' m'], ['Lowest and highest', num(q.zmin, 0) + ' to ' + num(q.zmax, 0) + ' m'],
      ['Hypsometric integral', q.zmax > q.zmin ? num((q.zmean - q.zmin) / (q.zmax - q.zmin), 2) : 'n/a'], ['Form factor', Lm ? num(A / q.pathKm ** 2, 2) : 'n/a'], ['Circularity ratio', num(4 * Math.PI * A / q.perimeterKm ** 2, 2)]];
    if (A <= 200 && S > 0) out.push(['Time of concentration (Kirpich)', num(0.0195 * Lm ** 0.77 * S ** -0.385 / 60, 1) + ' h']);
    return out;
  }
  function hyps(q) {
    const w = 340, h = 150, a = 44, b = 22, lo = q.zmin, hi = q.zmax, span = hi - lo || 1;
    const X = (i) => a + i / 40 * (w - a - 8), Y = (v) => 8 + (hi - v) / span * (h - b - 14), p = q.hyps.map((v, i) => X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L');
    return `<svg class="hyp" viewBox="0 0 ${w} ${h}" role="img" aria-label="Share of basin area above each elevation"><path d="M${X(0)} ${h - b}L${p}L${X(40)} ${h - b}Z" fill="#1673b8" fill-opacity=".18"/><path d="M${p}" fill="none" stroke="#1673b8" stroke-width="2"/>
      <text x="${a - 6}" y="16" text-anchor="end">${num(hi, 0)}</text><text x="${a - 6}" y="${h - b}" text-anchor="end">${num(lo, 0)}</text><text x="${a}" y="${h - 5}">0%</text><text x="${w - 8}" y="${h - 5}" text-anchor="end">100% of area</text></svg>`;
  }
  function show(q, saved) {
    res = q; api.current = { name, result: q }; tap = [q.tap[1], q.tap[0]]; draw();
    const notes = [];
    if (q.cells < 60) notes.push(['warn', 'This basin is only a few cells wide. The tap probably missed the channel: choose a larger snap distance or tap closer to the river.']);
    const flat = !q.adopted && (q.slope < 0.03 || q.zmean - q.zmin < 40);
    if (flat) notes.push(['warn', 'Flat terrain. Buildings, canals and embankments can redirect the computed divide, so this area can be badly wrong. Compare it below before using it.']);
    if (q.movedM > 50) notes.push(['', `Outlet moved ${num(q.movedM, 0)} m to the stream channel.`]);
    const live = !saved && !q.adopted && worker, lo = Math.log(Math.max(20 * q.cellM ** 2 / 1e6, q.areaKm2 / 3000)), hi = Math.log(q.areaKm2 / 3), at = (Math.log(q.net.minKm2) - lo) / (hi - lo) * 100;
    sheet.innerHTML = `<h2>${name ? esc(name) : 'Basin area'}</h2><div class="big">${area(q.areaKm2).replace(' km²', ' <small>km²</small>')}</div>
      ${notes.map(([c, t]) => `<p class="note ${c}">${t}</p>`).join('')}
      <div class="row"><button class="btn main" id="wsNew">New outlet</button>${saved ? '' : '<button class="btn" id="wsSave">Save</button>'}<button class="btn" id="wsFlood">Estimate floods</button></div>
      ${flat && !q.plains && !saved ? '<div class="row"><button class="btn" id="wsPlain">Retry for plains (smoother terrain, 600 m snap)</button></div>' : ''}
      ${q.adopted ? `<p class="note">Boundary from MERIT-Hydro via Global Watersheds (mghydro.com). Stream and elevation figures are not available for it.</p><dl>${rows([['Perimeter', num(q.perimeterKm, 1) + ' km']])}</dl>` : `<dl>${rows(shape(q))}</dl>
      <h3>Streams</h3>${live && hi > lo ? `<label class="f">Show streams draining at least <b id="wsThT"></b><input type="range" id="wsTh" min="0" max="100" value="${at}"></label>` : ''}<dl id="wsNet"></dl>
      <h3>Elevation by share of area</h3>${hyps(q)}`}
      <h3>Export and check</h3><div class="row"><button class="btn" id="wsGeo">GeoJSON</button><button class="btn" id="wsKml">KML</button>${q.adopted ? '' : '<button class="btn" id="wsRef">Compare with MERIT-Hydro</button>'}</div><p id="wsRefT" role="status"></p><div class="row" id="wsUse"></div>
      ${q.adopted ? '' : `<p class="fine">Terrain: Mapzen Terrain Tiles (SRTM and other sources), ${num(q.cellM, 0)} m cells, ${num(q.mb, 1)} MB read, ${num(q.fixed || 0, 0)} faulty cells repaired. Not a surveyed boundary.</p>`}`;
    if (!q.adopted) netText(); sheet.scrollTop = 0;
    const wide = innerWidth >= 820; setTimeout(() => { map.invalidateSize(); map.fitBounds(flip(q.ring), { paddingTopLeft: [24, 70], paddingBottomRight: [wide ? 440 : 24, 36] }); }, 0);
    const $ = (i) => document.getElementById(i);
    $('wsFlood').onclick = () => { api.ask = { name, result: res }; location.hash = 'compare'; };
    $('wsNew').onclick = () => { stop(); tap = null; res = null; name = ''; layers.clearLayers(); idle(); };
    if ($('wsSave')) $('wsSave').onclick = () => {
      const n = prompt('Name this basin', `Basin at ${q.outlet[1].toFixed(3)}, ${q.outlet[0].toFixed(3)}`); if (!n) return;
      const ok = Store.put([{ name: n.slice(0, 80), when: Date.now(), result: res }, ...Store.all()]);
      name = n; if (ok) api.current = null; $('wsSave').textContent = ok ? 'Saved' : 'Storage full, not saved'; $('wsSave').disabled = ok;
    };
    if ($('wsTh')) $('wsTh').oninput = (e) => {
      const v = Math.exp(lo + e.target.value / 100 * (hi - lo)); $('wsThT').textContent = area(v);
      clearTimeout(slideTimer); slideTimer = setTimeout(() => worker?.postMessage({ type: 'streams', minKm2: v }), 180);
    };
    $('wsGeo').onclick = () => give('geojson', 'application/geo+json', JSON.stringify(geojson()));
    $('wsKml').onclick = () => give('kml', 'application/vnd.google-earth.kml+xml', kml());
    if ($('wsRef')) $('wsRef').onclick = compare;
    if ($('wsPlain')) $('wsPlain').onclick = () => start(true);
  }

  async function compare() {
    const out = document.getElementById('wsRefT'), q = res, ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 40000);
    out.textContent = 'Asking the Global Watersheds service (mghydro.com)';
    try {
      const r = await fetch(`https://mghydro.com/app/watershed_api?lat=${q.outlet[1]}&lng=${q.outlet[0]}&precision=low`, { signal: ctl.signal });
      if (!r.ok) throw 0;
      const f = (await r.json()).features[0], a = parseFloat(String(f.properties.area_km2).replace(/,/g, ''));
      if (res !== q || !isFinite(a)) { if (res === q) throw 0; return; }
      L.geoJSON(f.geometry, { interactive: false, style: { color: '#7a2fa0', weight: 3, dashArray: '8 6', fill: false } }).addTo(layers);
      const d = (q.areaKm2 / a - 1) * 100;
      document.getElementById('wsRefT').textContent = `MERIT-Hydro gives ${area(a)} (purple dashes). This result is ${a > 2 * q.areaKm2 ? num(a / q.areaKm2, 1) + ' times smaller' : q.areaKm2 > 2 * a ? num(q.areaKm2 / a, 1) + ' times larger' : Math.abs(d) < 0.5 ? 'the same within 0.5%' : num(Math.abs(d), Math.abs(d) < 10 ? 1 : 0) + '% ' + (d > 0 ? 'larger' : 'smaller')}.`;
      if (Math.abs(d) > 5) {
        document.getElementById('wsUse').innerHTML = '<button class="btn" id="wsAdopt">Use the MERIT-Hydro boundary</button>';
        document.getElementById('wsAdopt').onclick = () => {
          const parts = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates, ring = parts.map(p => p[0]).sort((m, n) => n.length - m.length)[0].slice();
          const turn = ring.reduce((s, p, i) => { const n = ring[(i + 1) % ring.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0);
          if (turn > 0) ring.reverse();                    // keep the engine's clockwise order
          const km = ring.reduce((s, p, i) => s + (i ? map.distance([p[1], p[0]], [ring[i - 1][1], ring[i - 1][0]]) : 0), 0) / 1000;
          show({ tap: q.tap, outlet: q.outlet, movedM: 0, ring, path: [], areaKm2: a, perimeterKm: km, cells: 1e9, adopted: true, net: { minKm2: 0, reaches: [], lengthKm: 0, order: 0 } });
        };
      }
    } catch { if (res === q) document.getElementById('wsRefT').textContent = 'The comparison service did not answer. Try again in a minute.'; }
    clearTimeout(t);
  }

  function geojson() {
    const q = res, f = (type, coordinates, properties) => ({ type: 'Feature', properties, geometry: { type, coordinates } }), r3 = (v) => Math.round(v * 1000) / 1000;
    // engine rings run clockwise; RFC 7946 wants counter-clockwise
    return { type: 'FeatureCollection', name: name || 'watershed', features: [
      f('Polygon', [q.ring.slice().reverse()], { kind: 'basin', name, source: q.adopted ? 'MERIT-Hydro via mghydro.com' : 'Hydro Tools', area_km2: r3(q.areaKm2), perimeter_km: r3(q.perimeterKm), ...(q.adopted ? {} : { flow_path_km: r3(q.pathKm), fall_m: r3(q.fallM), mean_slope: r3(q.slope), elev_min: r3(q.zmin), elev_mean: r3(q.zmean), elev_max: r3(q.zmax), cell_m: r3(q.cellM) }) }),
      f('Point', q.outlet, { kind: 'outlet' }), ...(q.path.length > 1 ? [f('LineString', q.path, { kind: 'longest_flow_path' })] : []),
      ...q.net.reaches.map(s => f('LineString', s.line, { kind: 'stream', strahler: s.order }))] };
  }
  function kml() {
    const c = (l) => l.map(p => p.join(',')).join(' '), pm = (n, s, g) => `<Placemark><name>${esc(n)}</name><styleUrl>#${s}</styleUrl>${g}</Placemark>`, q = res;
    return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(name || 'Watershed')}</name><Style id="b"><LineStyle><color>ff2a40d8</color><width>3</width></LineStyle><PolyStyle><color>222a40d8</color></PolyStyle></Style><Style id="s"><LineStyle><color>ffb87316</color><width>2</width></LineStyle></Style>`
      + pm(`Basin, ${area(q.areaKm2)}`, 'b', `<Polygon><outerBoundaryIs><LinearRing><coordinates>${c(q.ring.slice().reverse())}</coordinates></LinearRing></outerBoundaryIs></Polygon>`) + pm('Outlet', 'b', `<Point><coordinates>${q.outlet.join(',')}</coordinates></Point>`)
      + q.net.reaches.map(r => pm('Stream, order ' + r.order, 's', `<LineString><coordinates>${c(r.line)}</coordinates></LineString>`)).join('') + '</Document></kml>';
  }
  async function give(ext, type, text, base) {
    const file = new File([text], (base || name || 'watershed').replace(/[^\w-]+/g, '_') + '.' + ext, { type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  return Object.assign(api, { open, close, give });
})();
