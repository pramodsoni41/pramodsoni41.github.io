/* Hydrology and hydraulics formulas. Pure functions, SI units as named. */
(function (root) {
  'use strict';
  const G = 9.81;

  /* annual maxima, keeping only years with at least `need` days of data */
  function annualMax(dates, vals, need = 350) {
    const y = {};
    dates.forEach((d, i) => { const v = vals[i]; if (v == null) return; const k = d.slice(0, 4), o = y[k] || (y[k] = { n: 0, max: -Infinity }); o.n++; if (v > o.max) o.max = v; });
    return Object.keys(y).filter(k => y[k].n >= need).map(k => ({ year: +k, max: y[k].max }));
  }
  /* Gumbel (EV1) by the method of moments */
  function gumbel(v) {
    const n = v.length, mean = v.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
    return { n, mean, sd, at: (T) => mean - sd * Math.sqrt(6) / Math.PI * (0.5772157 + Math.log(Math.log(T / (T - 1)))) };
  }
  /* fixed-day total to any-24-hour total (1.13), then the IMD one-third power rule below 24 h */
  const depthFor = (oneDay, hours) => 1.13 * oneDay * Math.cbrt(Math.min(hours, 24) / 24);

  const wet = (cn) => cn / (0.427 + 0.00573 * cn), dry = (cn) => cn / (2.281 - 0.01281 * cn);
  function runoff(P, CN, lam) { const S = 25400 / CN - 254, Ia = lam * S; return P > Ia ? (P - Ia) ** 2 / (P - Ia + S) : 0; }

  const UT = [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.2, 2.4, 2.6, 2.8, 3, 3.2, 3.4, 3.6, 3.8, 4, 4.5, 5];
  const UQ = [0, .03, .1, .19, .31, .47, .66, .82, .93, .99, 1, .99, .93, .86, .78, .68, .56, .46, .39, .33, .28, .207, .147, .107, .077, .055, .04, .029, .021, .015, .011, .005, 0];
  function uh(r) { if (r <= 0 || r >= 5) return 0; let i = 1; while (UT[i] < r) i++; return UQ[i - 1] + (UQ[i] - UQ[i - 1]) * (r - UT[i - 1]) / (UT[i] - UT[i - 1]); }

  /* SCS curve number + SCS unit hydrograph. Storm: alternating blocks from the one-third rule.
     area km2, P mm, D h, tc h -> flows m3/s at step dt h */
  function flood({ area, CN, lam = 0.2, P, D, tc }) {
    const steps = Math.min(2000, Math.max(12, Math.ceil(D / (0.133 * tc)))), dt = D / steps;
    const inc = []; for (let i = 1; i <= steps; i++) inc.push(P * (Math.cbrt(i / steps) - Math.cbrt((i - 1) / steps)));
    const storm = new Array(steps); let l = Math.floor((steps - 1) / 2), r = l + 1;
    inc.forEach((v, i) => { if (r >= steps || (i % 2 === 0 && l >= 0)) storm[l--] = v; else storm[r++] = v; });
    let c = 0, last = 0; const ex = storm.map(v => { c += v; const q = runoff(c, CN, lam), e = q - last; last = q; return e; });
    const Tp = dt / 2 + 0.6 * tc, m = Math.ceil(5 * Tp / dt) + 1, u = Array.from({ length: m }, (_, k) => uh(k * dt / Tp)), su = u.reduce((a, b) => a + b, 0);
    const k = area * 1000 / (dt * 3600 * su), q = new Array(steps + m).fill(0);   // 1 mm over 1 km2 = 1000 m3
    ex.forEach((e, i) => { if (e > 0) for (let j = 0; j < m; j++) q[i + 1 + j] += e * u[j] * k; });
    let pk = 0; q.forEach((v, i) => { if (v > q[pk]) pk = i; });
    return { dt, q, peak: q[pk], tPeak: pk * dt, runoff: last, volume: last * area * 1000, storm };
  }
  const kirpich = (Lm, S) => 0.0195 * Lm ** 0.77 * S ** -0.385 / 60;               // hours

  /* trapezoidal channel: b bed width, z side slope (H per 1 V), y depth */
  const sect = (b, z, y) => ({ A: (b + z * y) * y, P: b + 2 * y * Math.sqrt(1 + z * z), T: b + 2 * z * y });
  const manning = (b, z, y, n, S) => { const s = sect(b, z, y); return s.A ** (5 / 3) / s.P ** (2 / 3) * Math.sqrt(S) / n; };
  function solve(f, target) { let lo = 0, hi = 1; while (f(hi) < target && hi < 1e4) hi *= 2; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; f(m) < target ? lo = m : hi = m; } return (lo + hi) / 2; }
  function channel({ b, z, n, S, Q, y }) {
    if (y == null) y = solve(v => manning(b, z, v, n, S), Q); else Q = manning(b, z, y, n, S);
    const s = sect(b, z, y), V = Q / s.A, Fr = V / Math.sqrt(G * s.A / s.T);
    const yc = solve(v => { const k = sect(b, z, v); return Math.sqrt(G * k.A ** 3 / k.T); }, Q);
    return { Q, y, yc, V, Fr, E: y + V * V / (2 * G), R: s.A / s.P, A: s.A, T: s.T, tau: 9810 * s.A / s.P * S, Sc: (Q / manning(b, z, yc, n, 1)) ** 2 };
  }
  root.Calc = { annualMax, gumbel, depthFor, wet, dry, runoff, flood, kirpich, channel, manning };
})(typeof self !== 'undefined' ? self : this);
