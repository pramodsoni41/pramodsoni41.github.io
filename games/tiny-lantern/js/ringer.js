'use strict';
// Ring marbles: knock glass marbles out of the circle and keep the ones that leave it.
{
  const RR = 112, OUTER = 176, R = 7.2, RS = 10, { r3, clamp } = U;
  const HUE = ['#f0485c', '#ff9a3a', '#ffd34a', '#63d06a', '#2ec4b6', '#3b9cf0', '#7a5cf0', '#c14fd8', '#ff7fae', '#8fe3f2', '#f2e6b0', '#4fa36a', '#e0633a'];
  const WORLD = { r: R, mu: 380, e: .78, dt: 1 / 500, max: 9, body(o) { if (o.meta?.[2] === 3) { o.r = RS; o.ms = 1.7; } }, after(sim, o) { const d2 = o.x * o.x + o.y * o.y, lim = OUTER - o.r; if (d2 > lim * lim) { const d = Math.sqrt(d2), nx = o.x / d, ny = o.y / d, vn = o.vx * nx + o.vy * ny; o.x = nx * lim; o.y = ny * lim; if (vn > 0) { o.vx -= nx * vn * 1.35; o.vy -= ny * vn * 1.35; if (vn > 14) sim.ev.push(['c', vn, o.x, o.y, o.i, -1]); } } } };
  const rack = n => { const l = [[0, 0]], d = R * 2 + 1.6; for (let k = 1; k <= (n - 1) / 4; k++) for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) l.push([x * k * d, y * k * d]); return l.map(([x, y], i) => [r3(x), r3(y), 0, i]); };
  const out = o => Math.hypot(o.x, o.y) > RR, D = Shots({
    id: 'ringer', title: 'Ring marbles', line: 'Knock marbles out of the circle', min: 2, max: 2, place: .9, R: RS, flip: true, WORLD, tail: .7,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'd', label: 'Marbles', v: [[13, '13'], [21, '21']], d: 13 }],
    how: ['Pull back and let go to roll your big marble into the circle.', 'Every marble you knock over the golden stitching is yours to keep.', 'Knock at least one out and you roll again, up to two rolls in a turn.', 'Slide along the edge of the circle first to choose your side.', 'Whoever has more than half of the marbles wins.'],
    miss: [[.075, .12], [.03, .06], [.01, .02]], speed: p => 110 + 430 * Math.pow(p, 1.15),
    from(g, s, pl) { const k = s ? -1 : 1, x = Math.sin(pl), y = Math.cos(pl) * k; for (let q = RR; q < RR + 40; q += 2) if (g.b.every(p => Math.hypot(p[0] - x * q, p[1] - y * q) > R + RS + .3)) return [x * q, y * q]; return [x * RR, y * RR]; },
    idle: g => [0, g.t ? Math.PI / 2 : -Math.PI / 2, 0],
    deal(S, g) { g.t = S.no % 2; g.b = rack(S.opt.d); g.all = g.b.length; g.goal = (g.all + 1) / 2; g.got = [[], []]; g.run = 0; },
    sim: (g, sh) => new Sim(WORLD, [...g.b, [sh.x, sh.y, 3, -1]]).kick(g.b.length, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, keep = []; let n = 0; for (const o of sim.b) { if (o.meta[2] === 3) continue; if (out(o)) { g.got[s].push(o.meta[3]); n++; } else keep.push([r3(o.x), r3(o.y), 0, o.meta[3]]); } g.b = keep; g.sc = g.got.map(l => l.length); g.run++; const more = n && g.run < 2;
      g.msg = n > 1 ? `${n} marbles in one roll!` : n ? more ? 'One for the pouch. Roll again.' : 'One for the pouch.' : ''; if (g.sc[s] >= g.goal) { g.win = s; g.sub = 'over'; g.rl = 1.8; } else if (!more) { g.t = 1 - s; g.run = 0; }
    },
    next(S) { S.ph = 'end'; },
    plans(g, s, lvl) { const o = [], pls = lvl ? [-.7, -.35, 0, .35, .7] : [-.3, .3], off = lvl ? [-5, 0, 5] : [0], l = g.b.slice().sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1])).slice(0, lvl ? 9 : 6); for (const pl of pls) { const [x, y] = D.from(g, s, pl); for (const [tx, ty] of l) { const d = Math.hypot(tx - x, ty - y) || 1; for (const k of off) for (const p of lvl ? [.6, .95] : [.7]) o.push([pl, Math.atan2(ty + (tx - x) / d * k - y, tx - (ty - y) / d * k - x), p]); } } return o; },
    rate(g, s, sim) { let v = 0; for (const o of sim.b) if (o.meta[2] !== 3) { const d = Math.hypot(o.x, o.y); v += d > RR ? 10 : -d * .004; } return v; },
    hint: () => 'Roll your big marble in, and knock some out.', pips: (S, g, i) => ({ n: g.goal, on: Math.min(g.goal, g.sc[i]), note: '' }), unit: 'Marbles',
  });
  D.mid = (S, g) => `${U.plural(g.b.length, 'marble')} in the ring`; D.look = { hits: 1, after: 56, len: 420 };

  // ---- the cloth ---------------------------------------------------------------
  D.desk = { ground: 16, over: 250, props: { lantern: [356, -140, .3], cup: [366, 110], fern: [-350, -206], jar: [-356, 116], plums: null, leaves: [-262, 250], string: [0, -312] }, foc: [180, 40, 180], box: [[-196, 0, -196], [196, 0, -196], [-196, 0, 196], [196, 0, 196]], pitch: .92 };
  D.scene = root => {
    const { T, put, wood, turned } = Desk, S = OUTER * 2 + 6, face = Desk.top(S, S, 5, c => {
      const g = c.createRadialGradient(0, 0, 10, 0, 0, OUTER); g.addColorStop(0, '#7a4794'); g.addColorStop(.58, '#613782'); g.addColorStop(1, '#46286a'); c.fillStyle = g; c.fillRect(-S / 2, -S / 2, S, S); c.lineCap = 'round';
      const stitch = (q, w, col, on, off) => { c.setLineDash([on, off]); c.strokeStyle = '#0004'; c.lineWidth = w + 1; c.beginPath(); c.arc(.6, 1, q, 0, 7); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); c.setLineDash([]); }; stitch(RR, 3, '#ffcf80', 6, 4.2); stitch(RR + 6, 1.2, '#ffcf80', 2, 4); stitch(OUTER - 8, 1.6, '#e59ab0', 5, 5);
      const r = U.rng(5); for (let i = 0; i < 40; i++) { const a = i * 2.39996, q = 126 + r() * 36, x = Math.cos(a) * q, y = Math.sin(a) * q, l = 1.6 + r() * 3; c.strokeStyle = ['#ffe2b0', '#f2b0c0', '#9fded4'][i % 3]; c.lineWidth = 1.1; for (let k = 0; k < 3; k++) { const b = k * Math.PI / 3 + a; c.beginPath(); c.moveTo(x - Math.cos(b) * l, y - Math.sin(b) * l); c.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); c.stroke(); } }
    }); put(root, new T.CircleGeometry(OUTER + 3, 120).rotateX(-Math.PI / 2), Desk.std({ map: face, roughness: 1 }, { felt: 1 }), 0, 0, 0, 2);
    put(root, turned([[0, -16], [OUTER + 20, -16], [OUTER + 23, -14], [OUTER + 23, 4], [OUTER + 21.500, 6.4], [OUTER + 19, 7.2], [OUTER + 16, 6.4], [OUTER + 11, 3.4], [OUTER + 6, 6.4], [OUTER + 3, 7.2], [OUTER + 1, 6.6], [OUTER, 5], [OUTER, -4]], 160), wood('cherry', { coat: .85 })); Desk.w.ao(0, 0, 384, 384, 14, .7, root, 1).position.y = -15.7;
    return { q: Array.from({ length: 22 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.3, i * 2.1, i * .7))), at: {} };
  };
  D.reset = kit => { kit.at = {}; };
  D.paint = c => {
    const { g, kit, sim, am, sg, dt } = c; Desk.clear(); const show = (i, x, y, z, r, col, o, hard) => { let p = kit.at[i]; if (!p || hard) p = kit.at[i] = { x, y, z }; else { const far = Math.hypot(p.x - x, p.z - z); if (!p.t && far > 14) p.t = { k: 0, x: p.x, y: p.y, z: p.z }; if (p.t) { const t = p.t; t.k = Math.min(1, t.k + dt / .7); const e = t.k * t.k * (3 - 2 * t.k); p.x = t.x + (x - t.x) * e; p.y = t.y + (y - t.y) * e + Math.sin(Math.PI * t.k) * 34; p.z = t.z + (z - t.z) * e; if (t.k >= 1) p.t = null; } else Object.assign(p, { x, y, z }); } if (o && sim) Desk.spin(kit.q[i], { vx: o.vx * sg, vy: o.vy * sg, on: o.on }, dt, r); Desk.marble(i, p.x, p.y, p.z, r, col, { kind: i === 21 ? 2 : 1, q: kit.q[i] }); };
    for (let id = 0; id < g.all; id++) { const o = sim?.b.find(b => b.meta[3] === id), q = g.b.find(p => p[3] === id); if (o) show(id, o.x * sg, R, o.y * sg, R, HUE[id % 13], o, true); else if (q) show(id, q[0] * sg, R, q[1] * sg, R, HUE[id % 13]); else { const s = g.got[0].includes(id) ? 0 : 1, i = g.got[s].indexOf(id), a = (s ? -1 : 1) * Math.PI / 2 + (i - (g.goal - 1) / 2) * (g.all > 13 ? .078 : .086) * (s ? 1 : -1), l = OUTER + 11; show(id, Math.cos(a) * l * sg, 3.4 + R, Math.sin(a) * l * sg, R, HUE[id % 13]); } }
    const o = sim?.b[sim.b.length - 1], col = COLORS[sim ? g.sh.s : g.t]; if (o) show(21, o.x * sg, RS, o.y * sg, RS, col, o, true); else if (c.aiming) { const [x, y] = D.from(g, g.t, am[0]); show(21, x * sg, RS, y * sg, RS, col, null, kit.own === g.n); kit.own = kit.at[21].t ? -1 : g.n; }
  };
}
