/* CWC regional flood estimation (synthetic unit hydrograph + flood formulae) and empirical peak formulas.
   Units: A km2, L and Lc km, S m/km, rain cm, flow m3/s, time h. Coefficients: zones.json (from the 21 CWC subzone reports). */
(function (root) {
  'use strict';
  const pw = (c, x) => c[0] * x ** c[1], half = (t) => Math.max(0.5, Math.round(t + 0.5) - 0.5);
  const XF = { AS: null, A: (p) => p.A, LrS: (p) => p.L / Math.sqrt(p.S), LS: (p) => p.L / p.S, LLcrS: (p) => p.L * p.Lc / Math.sqrt(p.S), LLcS: (p) => p.L * p.Lc / p.S };
  const lerp = (xs, ys, x) => { const n = Math.min(xs.length, ys.length); if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 1; while (xs[i] < x) i++; return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); };

  /* unit hydrograph parameters. Peak time falls on a whole rainfall step, as the reports round it. */
  function params(z, p) {
    const tr = z.tr || 1, x = z.x === 'AS' ? null : XF[z.x](p), one = z.x === 'AS' ? z.a * p.A ** z.b[0] * p.S ** z.b[1] : z.a * x ** z.b;
    const snap = (t) => tr === 6 ? Math.max(3, Math.round((t + 3) / 6) * 6 - 3) : tr === 2 ? Math.max(1, Math.round(t)) : half(t);
    let tp, raw, qp;
    if (z.first === 'tp') { raw = one; tp = snap(raw); qp = pw(z.q, tp); }
    else { qp = z.first === 'Qp' ? one / p.A : one; raw = pw(z.t, qp); tp = snap(raw); }
    const w = {};
    if (z.W50t) { w.W50 = pw(z.W50t, tp); w.W75 = pw(z.W75t, tp); w.R50 = pw(z.R50t, tp); w.R75 = pw(z.R75t, tp); }
    else if (z.W50x) { w.W50 = pw(z.W50x, x); w.W75 = pw(z.W75x, x); w.R50 = pw(z.R50w, w.W50); w.R75 = pw(z.R75w, w.W75); }
    else { w.W50 = pw(z.W50, qp); w.W75 = pw(z.W75, qp); w.R50 = pw(z.R50, qp); w.R75 = pw(z.R75, qp); }
    return { tr, tpRaw: raw, tp, qp, Qp: qp * p.A, Tm: tp + tr / 2, ...w, TB: Math.round(pw(z.TB, tp)) };
  }

  /* monotone cubic (Fritsch-Carlson) through the seven unit hydrograph points */
  function mono(X, Y) {
    const n = X.length, d = [], m = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
    for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = X[i] - X[i - 1], b = X[i + 1] - X[i], u = 2 * b + a, v = b + 2 * a; m[i] = (u + v) / (u / d[i - 1] + v / d[i]); }
    return (x) => { if (x <= X[0] || x >= X[n - 1]) return 0; let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, s = 1 - t; return Y[i] * (1 + 2 * t) * s * s + Y[i + 1] * t * t * (3 - 2 * t) + h * s * t * (m[i] * s - m[i + 1] * t); };
  }
  /* ordinates every tr hours. The limbs below half-peak are bent so the total is 1 cm over the basin. */
  function unit(u, A) {
    const { tr, Tm, W50, W75, TB } = u, R50 = Math.min(u.R50, Tm * 0.85), R75 = Math.min(u.R75, R50 * 0.8), F50 = Math.max(W50 - u.R50, 0.2), F75 = Math.min(W75 - u.R75, F50 * 0.8);
    const end = Math.max(TB, Math.ceil(Tm + F50 + tr)), f = mono([0, Tm - R50, Tm - R75, Tm, Tm + F75, Tm + F50, end], [0, .5, .75, 1, .75, .5, 0]);
    const want = A / (0.36 * tr) / u.Qp, first = Tm - Math.floor(Tm / tr - 1e-9) * tr, t = [0]; for (let k = first; k < end + tr; k += tr) if (k > 1e-9) t.push(k);
    const base = t.map(f), bend = (p) => base.map((v, i) => v < .5 && t[i] > Tm ? .5 * (2 * v) ** p : v), sum = (a) => a.reduce((x, y) => x + y, 0);
    let lo = Math.log(.12), hi = Math.log(12); for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; sum(bend(Math.exp(m))) > want ? lo = m : hi = m; }
    const o = bend(Math.exp((lo + hi) / 2)), off = want / sum(o);                    // off = 1 when bending was enough
    return { t, q: o.map(v => v * u.Qp * (Math.abs(off - 1) > 0.002 ? off : 1)), off };
  }

  /* storm: point rain ratio, areal factor, share of rain by hour */
  const ratio = (z, h) => lerp(z.rat.map((_, i) => i + 1), z.rat, h);
  const areal = (z, h, A) => lerp([1, 3, 6, 12, 24], ['1', '3', '6', '12', '24'].map(k => { const c = z.arf[k], X = [0, ...z.arf.A.slice(0, c.length)]; return lerp(X, [100, ...c], A); }), h) / 100;
  function shares(z, D) {                                                         // cumulative fraction at each step
    const tr = z.tr || 1, g = D <= 2 ? '2' : D <= 3 ? '3' : D <= 6 ? '6' : D <= 12 ? '12' : D <= 18 ? '18' : '24', n = Math.round(D / tr);
    if (n <= 1) return [1];
    if (z.td['6h']) return [...z.td['6h'][String(D)], 100].map(v => v / 100);
    const c = z.td.pct ? [[0, 0], ...z.td.pct[g === '2' ? '3' : g], [100, 100]] : z.td[String(D)] ? null : [0, ...z.td[g], 100].map((v, i, a) => [i / (a.length - 1) * 100, v]);
    if (!c) return [...z.td[String(D)], 100].map(v => v / 100);
    return Array.from({ length: n }, (_, i) => lerp(c.map(a => a[0]), c.map(a => a[1]), (i + 1) / n * 100) / 100);
  }
  const loss = (z, R, D, own) => own ?? (Array.isArray(z.loss) ? z.loss[1] * R ** z.loss[2] * D ** z.loss[3] : z.loss);
  const baseflow = (z, A) => A * (Array.isArray(z.base) ? pw(z.base, A) : z.base);
  function durations(z, u) {
    const tr = u.tr, cap = (d) => Math.min(24, Math.max(tr, d)), a = tr === 6 ? cap(Math.ceil((Math.round(u.tpRaw) + 1) / 6) * 6) : tr === 2 ? cap(2 * Math.round(1.1 * u.tp / 2)) : cap(Math.round(1.1 * u.tp)), b = cap(u.TB);
    return z.TD === 'TB' ? [b] : z.TD === 'max' ? [...new Set([a, b])] : [a];
  }
  /* full method for one 24 h point rainfall. over = {loss, TD} */
  function flood(z, p, R24, over = {}) {
    const u = params(z, p), g = unit(u, p.A); let best;
    for (const D of over.TD ? [over.TD] : durations(z, u)) {
      const kr = ratio(z, D), ka = areal(z, D, p.A), R = R24 * kr * ka, l = loss(z, R, D, over.loss), c = shares(z, D);
      const ex = c.map((v, i) => Math.max(0, R * (v - (i ? c[i - 1] : 0)) - l * u.tr)).sort((a, b) => b - a), ord = g.q.map((q, i) => [q, i]).sort((a, b) => b[0] - a[0]);
      const at = ex.map((e, i) => [e, ord[i] ? ord[i][1] : -1]).filter(a => a[1] >= 0), base = baseflow(z, p.A), last = Math.max(...at.map(a => a[1]));
      // reversed critical sequence, so that every pair lines up at the same hour
      const q = new Array(g.q.length + at.length + 1).fill(base); for (const [e, i] of at) g.q.forEach((v, k) => { q[k + last - i] += e * v; });
      const peak = Math.max(...q);
      if (!best || peak > best.peak) best = { u, g, D, kr, ka, R, loss: l, ex, excess: ex.reduce((a, b) => a + b, 0), base, q, dt: u.tr, peak, tPeak: q.indexOf(peak) * u.tr };
    }
    return best;
  }
  /* the reports' own quick formula, for 25, 50 and 100 years only */
  function formula(z, p, T, R24, D) {
    const c = z.Q && z.Q[T]; if (!c) return null;
    const R = z.Q.R === 'd' ? R24 : R24 * ratio(z, D) * (z.Q.R === 'a' ? areal(z, D, p.A) : 1), k = c[0] === 'K' ? lerp(z.K.map(a => a[0]), z.K.map(a => a[1]), p.A) : c[0];
    return k * p.A ** c[1] * p.L ** c[2] * (p.Lc || 1) ** c[3] * p.S ** c[4] * R ** c[5];
  }

  /* ---- other peak-flow methods ---- */
  // Nawab Jung Bahadur works on square miles inside; the often printed C*A^(0.993 - log A/14) with the same C gives about 2.6 times too much
  const dickens = (C, A) => C * A ** 0.75, ryves = (C, A) => C * A ** (2 / 3), inglis = (A) => 124 * A / Math.sqrt(A + 10.4);
  const nawazJung = (C, A) => { const a = 0.3861 * A; return C * a ** (0.925 - Math.log10(a) / 14); }, dredge = (A, L) => 19.6 * A / L ** (2 / 3);
  const rational = (C, imm, A) => C * imm * A / 3.6;                              // intensity mm/h

  /* ---- where: subzone polygons and rainfall grid ---- */
  const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const zoneAt = (S, x, y) => Object.keys(S).find(k => S[k].some(r => inside(r, x, y))) || null;
  /* share of the basin in each subzone, from points inside its outline */
  function zonesOf(S, ring) {
    const X = ring.map(p => p[0]), Y = ring.map(p => p[1]), x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(...X) - x0, h = Math.max(...Y) - y0, n = {}; let all = 0;
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { const x = x0 + (i + .5) / 24 * w, y = y0 + (j + .5) / 24 * h; if (!inside(ring, x, y)) continue; all++; const k = zoneAt(S, x, y); if (k) n[k] = (n[k] || 0) + 1; }
    return Object.entries(n).map(([k, v]) => [k, v / all]).sort((a, b) => b[1] - a[1]);
  }
  const grids = new WeakMap();
  function cell(G, x, y) {
    let g = grids.get(G); if (!g) grids.set(G, g = { m: G.m.map(r => r.split(',')), s: G.s.map(r => r.split(',')) });
    const i = Math.round((y - G.lat0) / G.d), j = Math.round((x - G.lon0) / G.d), m = g.m[i]?.[j]; return m ? [+m, +g.s[i][j]] : null;
  }
  /* mean and sd of yearly one-day maxima (mm), averaged over the basin */
  function rainStats(G, ring, x, y) {
    const got = []; if (ring) { const X = ring.map(p => p[0]), Y = ring.map(p => p[1]); for (let a = Math.min(...X); a <= Math.max(...X); a += G.d / 2) for (let b = Math.min(...Y); b <= Math.max(...Y); b += G.d / 2) if (inside(ring, a, b)) { const c = cell(G, a, b); if (c) got.push(c); } }
    if (!got.length) { const c = cell(G, x, y); if (c) got.push(c); } if (!got.length) return null;
    return [0, 1].map(k => got.reduce((a, c) => a + c[k], 0) / got.length);
  }
  const ev = (T) => -Math.log(-Math.log(1 - 1 / T)), KT = (T) => Math.sqrt(6) / Math.PI * (ev(T) - 0.5772157);
  const rain24 = (st, T) => 1.13 * (st[0] + KT(T) * st[1]) / 10;                  // cm in any 24 h
  /* rain at any return period from the values read on the CWC maps ({25:..,50:..,100:..}, cm) */
  function rainFrom(known, T) {
    const k = Object.entries(known).filter(a => a[1] > 0).map(([t, v]) => [ev(+t), v]).sort((a, b) => a[0] - b[0]); if (k.length < 2) return null;
    const x = ev(T); let i = 1; while (i < k.length - 1 && k[i][0] < x) i++; const v = k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (x - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return v > 0 ? v : null;
  }
  root.CWC = { params, unit, flood, formula, ratio, areal, shares, dickens, ryves, inglis, nawazJung, dredge, rational, zoneAt, zonesOf, rainStats, rain24, rainFrom };
})(typeof self !== 'undefined' ? self : this);
