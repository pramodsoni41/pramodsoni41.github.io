/* Watershed engine: pure functions on a square-cell elevation grid (no DOM, no network).
   Routing: least-cost priority search from the grid edge inward (as in GRASS r.watershed).
   Each cell drains to its steepest already-reached lower neighbour; cells inside a pit drain
   along the lowest route out, so depressions are crossed without flattening them.
   `order` lists cells downstream-first, which makes every later pass a single loop. */
(function (root) {
  'use strict';
  const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
  const DD = DX.map((d, i) => Math.hypot(d, DY[i]));

  /* Replace isolated bad pixels (void-fill artefacts in the source data) by the local median
     (5x5 window twice, then 9x9 for larger patches).
     A cell is bad when it is over 40 m AND over 5 median deviations away from its surroundings,
     so steep but real terrain is left alone. Returns the number of cells repaired. */
  function despike(z, w, h) {
    const v = new Float64Array(81), q = new Float64Array(81); let fixed = 0;
    for (const R of [2, 2, 4]) {
      const src = z.slice(); let hits = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, c = src[i];
        if (!((x > 0 && Math.abs(c - src[i - 1]) > 40) || (x < w - 1 && Math.abs(c - src[i + 1]) > 40) ||
              (y > 0 && Math.abs(c - src[i - w]) > 40) || (y < h - 1 && Math.abs(c - src[i + w]) > 40))) continue;
        let k = 0;
        for (let b = Math.max(0, y - R); b <= Math.min(h - 1, y + R); b++)
          for (let a = Math.max(0, x - R); a <= Math.min(w - 1, x + R); a++) v[k++] = src[b * w + a];
        const s = v.subarray(0, k).sort(), m = s[k >> 1], d = Math.abs(c - m);
        if (d <= 40) continue;
        for (let j = 0; j < k; j++) q[j] = Math.abs(s[j] - m);
        if (d > 5 * q.subarray(0, k).sort()[k >> 1]) { z[i] = m; hits++; }
      }
      fixed += hits;
    }
    return fixed;
  }

  function route(z, w, h) {
    const n = w * h, down = new Int32Array(n).fill(-1), order = new Int32Array(n);
    const state = new Uint8Array(n);                    // 0 unseen, 1 queued, 2 done
    const hk = new Float64Array(n + 1), hi = new Int32Array(n + 1);
    let size = 0, seq = 0, count = 0;
    const push = (i) => {
      // elevation first, then arrival order, packed into one exact double
      const k = Math.round((z[i] + 12000) * 256) * 8388608 + seq++;
      let p = size++;
      while (p > 0) { const q = (p - 1) >> 1; if (hk[q] <= k) break; hk[p] = hk[q]; hi[p] = hi[q]; p = q; }
      hk[p] = k; hi[p] = i; state[i] = 1;
    };
    const pop = () => {
      const top = hi[0], k = hk[--size], v = hi[size];
      let p = 0;
      for (;;) {
        let c = 2 * p + 1; if (c >= size) break;
        if (c + 1 < size && hk[c + 1] < hk[c]) c++;
        if (hk[c] >= k) break;
        hk[p] = hk[c]; hi[p] = hi[c]; p = c;
      }
      hk[p] = k; hi[p] = v; return top;
    };
    for (let x = 0; x < w; x++) { push(x); if (h > 1) push((h - 1) * w + x); }
    for (let y = 1; y < h - 1; y++) { push(y * w); if (w > 1) push(y * w + w - 1); }
    while (size) {
      const i = pop(), x = i % w, y = (i / w) | 0;
      state[i] = 2; order[count++] = i;
      let best = 0, to = -1;
      for (let d = 0; d < 8; d++) {
        const a = x + DX[d], b = y + DY[d];
        if (a < 0 || b < 0 || a >= w || b >= h) continue;
        const j = b * w + a;
        if (state[j] === 0) { down[j] = i; push(j); }
        else if (state[j] === 2) { const s = (z[i] - z[j]) / DD[d]; if (s > best) { best = s; to = j; } }
      }
      if (to >= 0 && down[i] >= 0) down[i] = to;        // edge cells keep -1 (they leave the grid)
    }
    return { down, order };
  }

  /* cell = cell size in metres per row (Web Mercator rows shrink with latitude) */
  function accumulate(r, w, cell) {
    const n = r.down.length, acc = new Float32Array(n);
    for (let i = 0; i < n; i++) { const c = cell[(i / w) | 0]; acc[i] = c * c / 1e6; }
    for (let k = n - 1; k >= 0; k--) { const i = r.order[k], d = r.down[i]; if (d >= 0) acc[d] += acc[i]; }
    return acc;                                          // km2
  }

  function snap(acc, w, h, x, y, radiusCells) {
    let best = y * w + x; const R = Math.ceil(radiusCells);
    for (let b = Math.max(0, y - R); b <= Math.min(h - 1, y + R); b++)
      for (let a = Math.max(0, x - R); a <= Math.min(w - 1, x + R); a++)
        if (Math.hypot(a - x, b - y) <= radiusCells && acc[b * w + a] > acc[best]) best = b * w + a;
    return best;
  }

  /* main channel upstream of a cell, stopping where a large tributary splits it */
  function upstream(r, w, h, acc, from, steps) {
    const out = [from]; let i = from;
    while (out.length < steps) {
      const x = i % w, y = (i / w) | 0; let j = -1;
      for (let d = 0; d < 8; d++) {
        const a = x + DX[d], b = y + DY[d]; if (a < 0 || b < 0 || a >= w || b >= h) continue;
        const k = b * w + a; if (r.down[k] === i && (j < 0 || acc[k] > acc[j])) j = k;
      }
      if (j < 0 || acc[j] < 0.8 * acc[i]) break;
      out.push(i = j);
    }
    return out;
  }

  /* from an upstream anchor, follow the flow to the cell nearest (tx,ty), never past a confluence
     that adds over half again to the drained area: that would be a different river */
  function follow(r, w, acc, start, tx, ty) {
    let best = start, bd = Infinity;
    for (let i = start, k = 0; i >= 0 && k < 60; i = r.down[i], k++) {
      const q = Math.hypot(i % w + 0.5 - tx, ((i / w) | 0) + 0.5 - ty);
      if (q < bd) { bd = q; best = i; }
      const d = r.down[i]; if (d >= 0 && acc[d] > 1.5 * acc[i]) break;
    }
    return best;
  }

  /* mask + distance to outlet (m) + which grid edges the basin runs into */
  function basin(r, w, h, cell, outlet) {
    const n = w * h, mask = new Uint8Array(n), len = new Float32Array(n);
    const edge = { n: false, s: false, e: false, w: false };
    let x0 = w, x1 = 0, y0 = h, y1 = 0, cells = 0, far = outlet;
    mask[outlet] = 1;
    for (let k = 0; k < n; k++) {
      const i = r.order[k], d = r.down[i];
      if (i !== outlet) {
        if (d < 0 || !mask[d]) continue;
        mask[i] = 1;
      }
      const x = i % w, y = (i / w) | 0;
      if (i !== outlet) {
        const diag = (d % w !== x) && (((d / w) | 0) !== y);
        len[i] = len[d] + cell[y] * (diag ? Math.SQRT2 : 1);
        if (len[i] > len[far]) far = i;
      }
      cells++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    // one-cell guard: cells beside the edge may be missing upstream neighbours
    edge.w = x0 <= 1; edge.e = x1 >= w - 2; edge.n = y0 <= 1; edge.s = y1 >= h - 2;
    return { mask, len, far, cells, edge, box: [x0, y0, x1, y1] };
  }

  /* outer boundary as cell-corner vertices, 8-connected, inside kept on the right */
  function outline(mask, w, h) {
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
    const s = mask.indexOf(1); if (s < 0) return [];
    const sx = s % w, sy = (s / w) | 0, ring = [[sx, sy]];
    const VX = [1, 0, -1, 0], VY = [0, 1, 0, -1];
    const LX = [0, 0, -1, -1], LY = [-1, 0, 0, -1], RX = [0, -1, -1, 0], RY = [0, 0, -1, -1];
    let x = sx, y = sy, d = 0;
    do {
      x += VX[d]; y += VY[d];
      let t = d;
      if (at(x + LX[d], y + LY[d])) t = (d + 3) % 4;
      else if (!at(x + RX[d], y + RY[d])) t = (d + 1) % 4;
      if (t !== d) ring.push([x, y]);
      d = t;
    } while (x !== sx || y !== sy || d !== 0);
    return ring;                                         // closed: last equals first
  }

  function simplify(pts, tol) {                          // Douglas-Peucker, iterative
    const n = pts.length; if (n < 4) return pts;
    const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
    const closed = pts[0][0] === pts[n - 1][0] && pts[0][1] === pts[n - 1][1];
    const stack = [];
    if (closed) {
      let m = 0, far = -1;
      for (let i = 1; i < n - 1; i++) { const q = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (q > far) { far = q; m = i; } }
      keep[m] = 1; stack.push([0, m], [m, n - 1]);
    } else stack.push([0, n - 1]);
    while (stack.length) {
      const [a, b] = stack.pop(); if (b - a < 2) continue;
      const [ax, ay] = pts[a], ux = pts[b][0] - ax, uy = pts[b][1] - ay, L = Math.hypot(ux, uy) || 1;
      let m = 0, far = -1;
      for (let i = a + 1; i < b; i++) { const q = Math.abs((pts[i][0] - ax) * uy - (pts[i][1] - ay) * ux) / L; if (q > far) { far = q; m = i; } }
      if (far > tol) { keep[m] = 1; stack.push([a, m], [m, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  /* channels = basin cells draining at least `minKm2`; returns reaches with Strahler order */
  function streams(r, w, acc, mask, outlet, minKm2) {
    const n = mask.length, ord = new Uint8Array(n), ties = new Uint8Array(n), into = new Uint8Array(n);
    const on = (i) => mask[i] === 1 && acc[i] >= minKm2;
    for (let k = n - 1; k >= 0; k--) {
      const i = r.order[k]; if (!on(i)) continue;
      if (!into[i]) ord[i] = 1; else if (ties[i] > 1) ord[i]++;
      if (i === outlet) continue;
      const d = r.down[i]; into[d]++;
      if (ord[i] > ord[d]) { ord[d] = ord[i]; ties[d] = 1; } else if (ord[i] === ord[d]) ties[d]++;
    }
    const out = [];
    for (let k = 0; k < n; k++) {
      let i = r.order[k]; if (!on(i) || into[i] === 1 || i === outlet) continue;
      const cells = [i], o = ord[i];
      do { i = r.down[i]; cells.push(i); } while (i !== outlet && into[i] === 1);
      out.push({ order: o, cells });
    }
    return out;
  }

  root.Hydro = { despike, route, accumulate, snap, upstream, follow, basin, outline, simplify, streams };
})(typeof self !== 'undefined' ? self : this);
