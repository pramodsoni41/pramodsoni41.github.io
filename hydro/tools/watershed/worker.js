/* Fetches elevation tiles, runs the engine, and widens the area until the basin fits. */
importScripts('engine.js');
const EARTH = 40075016.686, TILE = 256, MAX_TILES = 42, START_Z = 12, MIN_Z = 5, HEAD_KM2 = 1;   // the mapped stream is taken to start where 1 km2 drains
const URLT = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const mx = (lon) => (lon + 180) / 360;
const my = (lat) => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
const lonOf = (x) => x * 360 - 180;
const latOf = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
const say = (text, frac) => postMessage({ type: 'progress', text, frac });
let S = null, bytes = 0;

async function tile(z, x, y) {
  const N = 2 ** z; let err;
  for (let k = 0; k < 3; k++) {
    try {
      const res = await fetch(URLT(z, ((x % N) + N) % N, y));
      if (!res.ok) throw new Error('Elevation server answered ' + res.status);
      const blob = await res.blob(); bytes += blob.size;
      const img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const g = new OffscreenCanvas(TILE, TILE).getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      return g.getImageData(0, 0, TILE, TILE).data;
    } catch (e) { err = e; await new Promise(r => setTimeout(r, 400 * (k + 1))); }
  }
  throw new Error(navigator.onLine === false ? 'You are offline, and this area has not been downloaded before.'
    : 'Could not download elevation data. ' + err.message);
}

async function grid(win, top) {                               // win = [x0,y0,x1,y1], map fractions
  let z = top, t;
  for (; ; z--) {
    const N = 2 ** z;
    t = [Math.floor(win[0] * N), Math.max(0, Math.floor(win[1] * N)), Math.ceil(win[2] * N), Math.min(N, Math.ceil(win[3] * N))];
    if ((t[2] - t[0]) * (t[3] - t[1]) <= MAX_TILES || z === MIN_Z) break;
  }
  const nx = t[2] - t[0], ny = t[3] - t[1];
  if (nx * ny > MAX_TILES * 1.5) return null;
  const w = nx * TILE, h = ny * TILE, el = new Float32Array(w * h), jobs = [];
  for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) jobs.push([a, b]);
  const total = jobs.length; let done = 0;
  const run = async () => {
    for (let j; (j = jobs.pop());) {
      const [a, b] = j, d = await tile(z, t[0] + a, t[1] + b);
      for (let y = 0; y < TILE; y++) for (let x = 0, o = (b * TILE + y) * w + a * TILE, p = y * TILE * 4; x < TILE; x++, p += 4)
        el[o + x] = d[p] * 256 + d[p + 1] + d[p + 2] / 256 - 32768;
      say('Downloading terrain', ++done / total);
    }
  };
  await Promise.all(Array.from({ length: 8 }, run));
  const S = TILE * 2 ** z, cell = new Float64Array(h);
  for (let y = 0; y < h; y++) cell[y] = EARTH / S * Math.cos(latOf((t[1] * TILE + y + 0.5) / S) * Math.PI / 180);
  return { z, w, h, el, cell, ox: t[0] * TILE, oy: t[1] * TILE, S };
}

const r5 = (v) => Math.round(v * 1e5) / 1e5;
const corner = (g, p) => [r5(lonOf((g.ox + p[0]) / g.S)), r5(latOf((g.oy + p[1]) / g.S))];
const centre = (g, i) => corner(g, [i % g.w + 0.5, ((i / g.w) | 0) + 0.5]);
function metres(line) {
  let s = 0; const R = Math.PI / 180;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1], [c, d] = line[i];
    const q = Math.sin((d - b) * R / 2) ** 2 + Math.cos(b * R) * Math.cos(d * R) * Math.sin((c - a) * R / 2) ** 2;
    s += 2 * 6371008.8 * Math.asin(Math.sqrt(q));
  }
  return s;
}

function network(minKm2) {
  const { g, r, acc, b, outlet } = S;
  let total = 0, top = 1;
  const reaches = Hydro.streams(r, g.w, acc, b.mask, outlet, minKm2).map(s => {
    for (let k = 1; k < s.cells.length; k++) total += Math.abs(b.len[s.cells[k - 1]] - b.len[s.cells[k]]);
    top = Math.max(top, s.order);
    const pts = s.cells.map(i => [i % g.w + 0.5, ((i / g.w) | 0) + 0.5]);
    return { order: s.order, line: Hydro.simplify(pts, 0.6).map(p => corner(g, p)) };
  });
  return { minKm2, reaches, lengthKm: total / 1000, order: reaches.length ? top : 0 };
}

async function delineate({ lat, lon, snapM, plains }) {
  // in plains, buildings and embankments dominate the finest grid, so start one level smoother
  const top = plains ? START_Z - 1 : START_Z;
  bytes = 0;
  const X = mx(lon), Y = my(lat), half = 2.4 / 2 ** top;
  let win = [X - half, Y - half, X + half, Y + half], g, r, acc, outlet, b, trail;
  for (let pass = 0; ; pass++) {
    g = await grid(win, top);
    if (!g || pass > 9) throw new Error('This basin is too large to compute on a phone. Choose a point further upstream.');
    say('Tracing flow paths', null);
    g.fixed = Hydro.despike(g.el, g.w, g.h);
    r = Hydro.route(g.el, g.w, g.h);
    acc = Hydro.accumulate(r, g.w, g.cell);
    const px = Math.min(g.w - 1, Math.max(0, Math.floor(X * g.S - g.ox))), py = Math.min(g.h - 1, Math.max(0, Math.floor(Y * g.S - g.oy)));
    if (g.el[py * g.w + px] < -20) throw new Error('That point is in the sea. Tap a river on land.');
    if (!pass) {
      outlet = Hydro.snap(acc, g.w, g.h, px, py, snapM / g.cell[py]);
      // remember the channel at the finest scale so coarser passes stay on the same river
      trail = Hydro.upstream(r, g.w, g.h, acc, outlet, 600).map(i => [(g.ox + i % g.w + 0.5) / g.S, (g.oy + ((i / g.w) | 0) + 0.5) / g.S]);
    } else {
      const local = trail.map(p => [p[0] * g.S - g.ox, p[1] * g.S - g.oy]), [tx, ty] = local[0];
      const a = local.find(p => Math.hypot(p[0] - tx, p[1] - ty) >= 5) || local[local.length - 1];
      outlet = Hydro.follow(r, g.w, acc, Hydro.snap(acc, g.w, g.h, Math.floor(a[0]), Math.floor(a[1]), 1.5), tx, ty);
    }
    b = Hydro.basin(r, g.w, g.h, g.cell, outlet);
    const e = b.edge; if (!(e.n || e.s || e.e || e.w)) break;
    if (g.z === MIN_Z) throw new Error('This basin is too large to compute on a phone. Choose a point further upstream.');
    const wx = win[2] - win[0], wy = win[3] - win[1];
    win = [win[0] - (e.w ? wx : 0), Math.max(0, win[1] - (e.n ? wy : 0)), win[2] + (e.e ? wx : 0), Math.min(1, win[3] + (e.s ? wy : 0))];
    say('River continues upstream, widening the area', null);
  }
  say('Measuring the basin', null);
  S = { g, r, acc, b, outlet };

  const { w, h, el, cell } = g; let zmin = 1e9, zmax = -1e9, zs = 0, as = 0, sl = 0, sx = 0, sy = 0;
  const vals = new Float32Array(b.cells); let k = 0;
  for (let y = b.box[1]; y <= b.box[3]; y++) for (let x = b.box[0]; x <= b.box[2]; x++) {
    const i = y * w + x; if (!b.mask[i]) continue;
    const v = el[i], a = cell[y] ** 2; vals[k++] = v;
    if (v < zmin) zmin = v; if (v > zmax) zmax = v;
    zs += v * a; as += a; sx += x * a; sy += y * a;
    if (x > 0 && y > 0 && x < w - 1 && y < h - 1) sl += a * Math.hypot(el[i + 1] - el[i - 1], el[i + w] - el[i - w]) / (2 * cell[y]);
  }
  if (zmax < 0.5) throw new Error('That point is in the sea. Tap a river on land.');
  vals.sort();
  const area = as / 1e6, mean = zs / as;
  const hyps = Array.from({ length: 41 }, (_, q) => Math.round(vals[Math.min(k - 1, Math.floor((1 - q / 40) * (k - 1)))] * 10) / 10);
  const ring = Hydro.simplify(Hydro.outline(b.mask, w, h), 1).map(p => corner(g, p));
  const path = []; for (let i = b.far; ; i = r.down[i]) { path.push([i % w + 0.5, ((i / w) | 0) + 0.5]); if (i === outlet) break; }
  // stream profile for the CWC method, starting where the mapped stream would start
  const cells = []; for (let i = b.far; ; i = r.down[i]) { if (acc[i] >= HEAD_KM2 || cells.length) cells.push(i); if (i === outlet) break; }
  if (cells.length < 2) { cells.length = 0; for (let i = b.far; ; i = r.down[i]) { cells.push(i); if (i === outlet) break; } }
  const line = Hydro.simplify(cells.map(i => [i % w + 0.5, ((i / w) | 0) + 0.5]), 1).map(p => corner(g, p)), sL = Math.max(metres(line), 1), kL = sL / Math.max(b.len[cells[0]], 1);
  const lo = [], hi = []; let z = 1e9; cells.forEach((c, k) => { lo[k] = z = Math.min(z, el[c]); }); z = -1e9; for (let k = cells.length - 1; k >= 0; k--) hi[k] = z = Math.max(z, el[cells[k]]);
  // equivalent slope of the reports, m per km: sum of Li (Di-1 + Di) / L squared
  const eqv = (f) => { let q = 0; const z0 = f(cells.length - 1); for (let k = 1; k < cells.length; k++) q += (b.len[cells[k - 1]] - b.len[cells[k]]) * kL * (f(k - 1) + f(k) - 2 * z0); return Math.max(q / sL ** 2 * 1000, 0.01); };
  const Seq = eqv(k => (lo[k] + hi[k]) / 2);
  const cx = sx / as, cy = sy / as; let Lc = 0, near = 1e18;
  for (const i of cells) { const q = (i % w - cx) ** 2 + (((i / w) | 0) - cy) ** 2; if (q < near) { near = q; Lc = b.len[i] * kL; } }
  const L = b.len[b.far], fall = Math.max(0, el[b.far] - el[outlet]);
  const oc = centre(g, outlet);
  const net = network(Math.max(area / 150, 60 * cell[(outlet / w) | 0] ** 2 / 1e6));
  postMessage({
    type: 'result', result: {
      tap: [r5(lon), r5(lat)], outlet: oc, movedM: metres([[lon, lat], oc]), plains: !!plains,
      ring, path: Hydro.simplify(path, 0.6).map(p => corner(g, p)), centroid: corner(g, [sx / as + 0.5, sy / as + 0.5]),
      areaKm2: area, perimeterKm: metres(ring) / 1000, zmin, zmax, zmean: mean, slope: sl / as,
      pathKm: L / 1000, fallM: fall, streamKm: sL / 1000, LcKm: Lc / 1000, Seq, hyps, cellM: cell[(outlet / w) | 0], cells: b.cells, fixed: g.fixed, zoom: g.z, mb: bytes / 1e6, net
    }
  });
}

onmessage = async ({ data }) => {
  try {
    if (data.type === 'delineate') await delineate(data);
    else if (data.type === 'streams' && S) postMessage({ type: 'streams', net: network(data.minKm2) });
  } catch (e) { postMessage({ type: 'error', text: e.message || String(e) }); }
};
