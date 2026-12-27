'use strict';
// Round things on a flat board, moved in small fixed steps.
// Only + - * / and sqrt are used while stepping, which every browser rounds the same way, so all screens see the same shot.
//
// A world is: r radius, mu slowing, g pull towards the player, e bounce between bodies, pins [x, y, r, bounce],
// segs [x1, y1, x2, y2, bounce], arc {x, y, r, e} (an arch at the top), hill(x, y) -> [ax, ay], fixed (resting bodies never move),
// body(o) may give a body its own size r, weight ms and slowing mu,
// after(sim, body) for holes and edges, stay(body) says where a leaning body may rest (elsewhere it gets a tap), max seconds.
class Sim {
  constructor(w, b) {
    this.w = w; this.dt = w.dt || 1 / 600; this.t = 0; this.done = false; this.ev = []; this.hits = [];
    this.b = b.map((p, i) => ({ i, on: !!p, x: p ? p[0] : 0, y: p ? p[1] : 0, vx: 0, vy: 0, m: false, meta: p, q: 0, qx: 0, qy: 0, r: w.r, ms: 1, mu: w.mu })); if (w.body) this.b.forEach(w.body);
  }
  kick(i, dx, dy, v) { const o = this.b[i]; o.vx = dx * v; o.vy = dy * v; o.m = true; this.shot = i; return this; }
  // Push body o off a still round or flat thing whose nearest point is n away.
  off(o, nx, ny, d, gap, e, kind, id) {
    nx /= d; ny /= d; o.x -= nx * (gap - d); o.y -= ny * (gap - d); const vn = o.vx * nx + o.vy * ny; if (vn <= 0) return;
    const k = 1 + (vn < 14 ? 0 : e); o.vx -= nx * vn * k; o.vy -= ny * vn * k; if (vn > 9) this.ev.push([kind, vn, o.x, o.y, o.i, id]);
  }
  statics(o) {
    const w = this.w, r = o.r;
    if (w.pins) for (let i = 0; i < w.pins.length; i++) { const p = w.pins[i], dx = p[0] - o.x, dy = p[1] - o.y, s = r + p[2], d2 = dx * dx + dy * dy; if (d2 < s * s && d2 > 1e-9) this.off(o, dx, dy, Math.sqrt(d2), s, p[3], 'p', i); }
    const segs = o.gate && w.gate ? w.gated : w.segs;
    if (segs) for (let i = 0; i < segs.length; i++) { const g = segs[i], ex = g[2] - g[0], ey = g[3] - g[1]; let q = ((o.x - g[0]) * ex + (o.y - g[1]) * ey) / (ex * ex + ey * ey); q = q < 0 ? 0 : q > 1 ? 1 : q; const dx = g[0] + ex * q - o.x, dy = g[1] + ey * q - o.y, d2 = dx * dx + dy * dy; if (d2 < r * r && d2 > 1e-9) this.off(o, dx, dy, Math.sqrt(d2), r, g[4], 'c', i); }
    if (w.arc && o.y < w.arc.y) { const a = w.arc, dx = o.x - a.x, dy = o.y - a.y, d = Math.sqrt(dx * dx + dy * dy), lim = a.r - r; if (d > lim) { const nx = dx / d, ny = dy / d, vn = o.vx * nx + o.vy * ny; o.x = a.x + nx * lim; o.y = a.y + ny * lim; if (vn > 0) { const k = 1 + (vn < 60 ? 0 : a.e); o.vx -= nx * vn * k; o.vy -= ny * vn * k; if (vn > 30) this.ev.push(['c', vn, o.x, o.y, o.i, -1]); } } }
  }
  pair(a, b) {
    const w = this.w, s = a.r + b.r, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy; if (d2 >= s * s || d2 < 1e-9) return;
    const d = Math.sqrt(d2);
    if (w.fixed && !(a.m && b.m)) { const o = a.m ? a : b, k = a.m ? 1 : -1; this.off(o, dx * k, dy * k, d, s, w.e, 'b', a.m ? b.i : a.i); return; }
    const nx = dx / d, ny = dy / d, c = (s - d) / 2 + 1e-6; a.x -= nx * c; a.y -= ny * c; b.x += nx * c; b.y += ny * c;
    const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (vn <= 0) return; const j = a.ms === b.ms ? vn * (1 + w.e) / 2 : vn * (1 + w.e) / (a.ms + b.ms), p = a.ms === b.ms ? j : j * b.ms, q = a.ms === b.ms ? j : j * a.ms;
    a.vx -= p * nx; a.vy -= p * ny; b.vx += q * nx; b.vy += q * ny; a.m = b.m = true; this.hits.push([a.i, b.i]); if (vn > 3) this.ev.push(['b', vn, (a.x + b.x) / 2, (a.y + b.y) / 2, a.i, b.i]);
  }
  step() {
    if (this.done) return; const dt = this.dt, w = this.w, b = this.b, n = b.length; this.t += dt; let any = false;
    for (const o of b) {
      if (!o.on || !o.m) continue; any = true; const h = w.hill ? w.hill(o.x, o.y) : null;
      if (h) { o.vx += h[0] * dt; o.vy += h[1] * dt; }
      if (w.g) { o.vy += w.g * dt; const k = 1 - .12 * dt; o.vx *= k; o.vy *= k; }
      else { const s = Math.sqrt(o.vx * o.vx + o.vy * o.vy), d = o.mu * dt; if (s <= d) { o.vx = o.vy = 0; if (!h || h[0] * h[0] + h[1] * h[1] < w.mu * w.mu) o.m = false; } else { const k = 1 - d / s; o.vx *= k; o.vy *= k; } }
      o.x += o.vx * dt; o.y += o.vy * dt;
      // Something leaning on a pin or a wall counts as still once it has not gone anywhere for a while.
      if (w.g && (o.q += dt) > .4) { const mx = o.x - o.qx, my = o.y - o.qy; if (mx * mx + my * my < .5) { if (w.stay && !w.stay(o) && (o.nud = (o.nud || 0) + 1) < 12) { o.vx = (o.nud % 2 ? 1 : -1) * (26 + o.nud * 9); o.vy = -40 - o.nud * 6; } else { o.m = false; o.vx = o.vy = 0; } } o.q = 0; o.qx = o.x; o.qy = o.y; }
    }
    for (let i = 0; i < n; i++) { const p = b[i]; if (p.on) for (let j = i + 1; j < n; j++) { const q = b[j]; if (q.on && (p.m || q.m)) this.pair(p, q); } }
    for (const o of b) if (o.on && o.m) { this.statics(o); if (w.after) w.after(this, o); }
    if (!any || this.t > (w.max || 20)) this.done = true;
  }
  run() { while (!this.done) this.step(); return this; }
}
