'use strict';
// Button football: flick one of your four buttons and knock the ball into the far goal.
{
  const W = 96, L = 150, GW = 33, DEEP = 24, R = 13, BR = 7, { r3, clamp } = U, e = .62;
  const segs = [[-W, -L, -W, L, e], [W, -L, W, L, e], ...[-1, 1].flatMap(k => [[-W, k * L, -GW, k * L, e], [GW, k * L, W, k * L, e], [-GW, k * L, -GW, k * (L + DEEP), .2], [GW, k * L, GW, k * (L + DEEP), .2], [-GW, k * (L + DEEP), GW, k * (L + DEEP), .1]])];
  const WORLD = {
    r: R, mu: 250, e: .84, dt: 1 / 500, max: 12, segs, gate: 1, gated: [...segs, [-GW, -L, GW, -L, e], [-GW, L, GW, L, e]], pins: [[-GW, -L, 2.6, .5], [GW, -L, 2.6, .5], [-GW, L, 2.6, .5], [GW, L, 2.6, .5]],
    body(o) { if (o.i) { o.ms = 2.4; o.gate = 1; } else { o.r = BR; o.mu = 84; } },
    after(sim, o) { if (o.i) return; if (sim.goal === undefined && Math.abs(o.y) > L + 3) { sim.goal = o.y < 0 ? 0 : 1; sim.ev.push(['g', 0, o.x, o.y, 0, 0]); } if (sim.goal !== undefined) o.mu = 420; },
  };
  const SIDE = [[0, L - 18], [-46, 88], [46, 88], [0, 40]], line = () => [[0, 0], ...SIDE, ...SIDE.map(([x, y]) => [-x || 0, -y])], mine = (g, s) => g.b.slice(1 + s * 4, 5 + s * 4), to = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  // Is the way from a to b free of buttons? Counts those within reach of the path.
  const clear = (b, a, t, skip) => { const dx = t[0] - a[0], dy = t[1] - a[1], l = Math.hypot(dx, dy) || 1; let n = 0; b.forEach((q, i) => { if (i === 0 || i === skip) return; const u = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l, v = Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l; if (u > 0 && u < l && v < R + BR) n++; }); return n; };
  const D = Shots({
    id: 'footy', title: 'Button football', line: 'Flick a button, score a goal', min: 2, max: 2, R, BR, WORLD, picks: 4, flip: true, disc: true, tail: .4,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'goal', label: 'Play to', v: [[1, '1 goal'], [3, '3 goals'], [5, '5 goals']], d: 3 }],
    how: ['Take turns. Touch one of your buttons, pull back and let go to flick it.', 'Knock the ball into the goal at the far end. Only the ball fits through.', 'Buttons stay where they stop, so a well placed one makes a good defender.', 'After a goal everyone lines up again, and the side that let it in starts.'],
    miss: [[.075, .14], [.032, .07], [.010, .03]], speed: p => 70 + 600 * p, from: (g, s, k) => g.b[1 + s * 4 + (k | 0)], aim: (g, s, k) => r3(to(g.b[1 + s * 4 + k], g.b[0])),
    pick(g, s, x, y) { let b, d = R * 1.9; mine(g, s).forEach((q, k) => { const v = Math.hypot(q[0] - x, q[1] - y); if (v < d) { d = v; b = k; } }); return b; },
    idle(g) { const s = g.t, f = s ? 1 : -1; let b = 0, t = 1e9; mine(g, s).forEach((q, k) => { const v = Math.hypot(q[0] - g.b[0][0], q[1] - g.b[0][1]) + ((g.b[0][1] - q[1]) * f < 0 ? 120 : 0); if (v < t) { t = v; b = k; } }); return [b, D.aim(g, s, b), 0]; },
    deal(S, g) { g.first = g.first ?? S.no % 2; g.t = g.first; g.b = line(); },
    sim: (g, sh) => new Sim(WORLD, g.b).kick(1 + sh.s * 4 + (sh.k | 0), sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t; g.b = sim.b.map(o => [r3(o.x), r3(o.y)]); if (sim.goal !== undefined) { const w = sim.goal; g.sc[w]++; g.first = 1 - w; g.sub = 'over'; g.rl = 2.8; g.msg = w === s ? `Goal! ${who(S, w, 'scores')}.` : `Own goal. ${who(S, w, 'takes')} it.`; return; } g.msg = ''; g.t = 1 - s;
    },
    next(S, g) { if (Math.max(...g.sc) >= S.opt.goal) winner(S, g); else D.deal(S, g); },
    plans(g, s, lvl) {
      const f = s ? 1 : -1, b = g.b[0], out = [], pow = lvl ? [.3, .5, .72, 1] : [.4, .8], ts = [-20, 0, 20].map(x => [x, f * L]); if (lvl) for (const k of [-1, 1]) ts.push([k * (2 * (W - BR)) - 0, f * L]);
      mine(g, s).forEach((q, k) => { const base = to(q, b); for (const t of ts) { const a = to(b, t), gx = b[0] - Math.cos(a) * (R + BR), gy = b[1] - Math.sin(a) * (R + BR), c = to(q, [gx, gy]); if (Math.abs(U.angDiff(c, a)) > 1.35) continue; for (const p of pow) out.push([k, c, p]); } for (const o of lvl ? [-.09, 0, .09] : [0]) for (const p of lvl ? [.35, .75] : [.5]) out.push([k, base + o, p]); if (k) { const t = [b[0] * .5, b[1] * .5 - f * L * .5], d = Math.hypot(t[0] - q[0], t[1] - q[1]); out.push([k, to(q, t), clamp((Math.sqrt(2 * 250 * d) - 70) / 600, .03, 1)]); } }); return out;
    },
    rate(g, s, sim) {
      if (sim.goal !== undefined) return sim.goal === s ? 1e4 : -1e4; const f = s ? 1 : -1, b = sim.b.map(o => [o.x, o.y]), p = b[0]; let v = p[1] * f * .55; const own = [0, -f * L], far = [0, f * L];
      b.forEach((q, i) => { if (!i) return; const me = (i < 5 ? 0 : 1) === s, t = me ? far : own, d = Math.hypot(q[0] - p[0], q[1] - p[1]), cut = Math.abs(U.angDiff(to(q, p), to(p, t))); if (cut > 1.1) return; v += (me ? .45 : -1) * Math.max(0, 1.1 - cut) * 90 / (1 + clear(b, q, p, i) * 2 + clear(b, p, t, i) * 1.5) * (1 - Math.min(.7, d / 320)); }); return v;
    },
    hint: () => 'Touch one of your buttons, pull back and let go.', pips: () => ({ n: 0, on: 0, note: 'goals' }), unit: 'Goals',
  });
  D.buttons = [['best', 'Best shot'], ['next', 'Next button']]; D.off = (k, c) => !c.my; D.mid = S => (S.opt.goal > 20 ? 'Friendly' : S.opt.goal === 1 ? 'Next goal wins' : `First to ${S.opt.goal}`); D.look = { hits: 1, after: 90, len: 300 };
  D.hear = ([k, v, , , i, j], X) => { if (k === 'b') i && j ? Tune.clack(v, X) : Tune.hit(0, 1, v, X); else if (k === 'p') Tune.peg(v, X); else if (k === 'c') Tune.bump(v * .8, X); else if (k === 'g') Tune.cup(X, true); };
  D.desk = { ground: 18, over: 250, props: { mug: [286, -116], books: [324, 128], plant: [-270, -200], note: [-322, 90], vase: [336, -262], coins: [196, 230], pencil: null }, foc: [120, 40, 200], box: [[-112, 0, -190], [112, 0, -190], [-112, 0, 190], [112, 0, 190]], pitch: .92 };
  D.scene = root => {
    const { T, put, wood } = Desk, H = L + DEEP + 2, face = Desk.top(W * 2, H * 2, 3, c => { c.fillStyle = '#357a4a'; c.fillRect(-W, -H, W * 2, H * 2); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#ffffff10' : '#00000010'; c.fillRect(-W, -L + i * L / 5, W * 2, L / 5); } c.strokeStyle = c.fillStyle = '#f1f4e6'; c.lineWidth = 1.6; c.strokeRect(-W + 5, -L, W * 2 - 10, L * 2); c.beginPath(); c.moveTo(-W + 5, 0); c.lineTo(W - 5, 0); c.stroke(); c.beginPath(); c.arc(0, 0, 32, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 2.2, 0, 7); c.fill(); for (const k of [-1, 1]) { c.strokeRect(-56, k > 0 ? L - 46 : -L, 112, 46); c.beginPath(); c.arc(0, k * (L - 46), 18, k > 0 ? Math.PI : 0, k > 0 ? 0 : Math.PI); c.stroke(); } });
    put(root, new T.PlaneGeometry(W * 2 + 1, H * 2 + 1).rotateX(-Math.PI / 2), Desk.std({ map: face, roughness: 1 }, { felt: 1 }), 0, 0, 0, 2);
    const o = new T.Shape(), x = W + 13, y = L + DEEP + 13, q = 14; o.moveTo(-x + q, -y); o.lineTo(x - q, -y); o.quadraticCurveTo(x, -y, x, -y + q); o.lineTo(x, y - q); o.quadraticCurveTo(x, y, x - q, y); o.lineTo(-x + q, y); o.quadraticCurveTo(-x, y, -x, y - q); o.lineTo(-x, -y + q); o.quadraticCurveTo(-x, -y, -x + q, -y); o.holes.push(Desk.path([[-W, -L], [-GW, -L], [-GW, -L - DEEP], [GW, -L - DEEP], [GW, -L], [W, -L], [W, L], [GW, L], [GW, L + DEEP], [-GW, L + DEEP], [-GW, L], [-W, L]], new T.Path())); const wd = wood('walnut', { coat: .8, turn: 1 }); put(root, Desk.slab(o, 8, 25.5, 1.6), wd); Desk.w.ao(0, 0, x * 2 - 6, y * 2 - 6, 12, .65, root).position.y = -17.7;
    // Goals: brass frames with a net over the pocket.
    const br = Desk.brass(), net = G3.tex(64, 64, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(0, 0, w, w); }); net.wrapS = net.wrapT = T.RepeatWrapping; net.repeat.set(12, 5); const mesh = new T.MeshStandardMaterial({ map: net, transparent: true, alphaTest: .35, side: T.DoubleSide, roughness: .8, color: '#fbf8ef' });
    for (const k of [-1, 1]) { for (const s of [-1, 1]) put(root, new T.CylinderGeometry(2.6, 2.6, 27, 24), br, s * GW, 13.5, k * L); put(root, new T.CylinderGeometry(2.6, 2.6, GW * 2 + 5, 24).rotateZ(Math.PI / 2), br, 0, 27, k * L); const g = new T.PlaneGeometry(GW * 2, 1, 1, 1), p = g.attributes.position; [[-GW, 26, 0], [GW, 26, 0], [-GW, 8, DEEP], [GW, 8, DEEP]].forEach((v, i) => p.setXYZ(i, v[0], v[1], k * (L + v[2]))); g.computeVertexNormals(); put(root, g, mesh, 0, 0, 0, 1); }
    // Shirt buttons with a rolled rim, a dished middle and four holes.
    const but = col => { const g = new T.Group(), m = Desk.phy({ color: col, roughness: .2, clearcoat: 1, clearcoatRoughness: .05 }); put(g, new T.LatheGeometry([[0, .6], [R - 2, 0], [R - .4, 1], [R, 2.8], [R - .8, 4.8], [R - 2.4, 5.6], [R - 4, 5], [R - 5, 3.9], [0, 3.6]].map(v => new T.Vector2(...v)), 64), m); const dk = Desk.std({ color: '#2a1a12', roughness: .9 }); for (const a of [-1, 1]) for (const b of [-1, 1]) put(g, new T.CylinderGeometry(1.25, 1.25, .3, 20), dk, a * 2.6, 3.75, b * 2.6, 2); for (const a of [-1, 1]) put(g, G3.rbox(1, .7, 6, .3, 2), Desk.std({ color: '#f6efdf', roughness: .8 }), a * 2.6, 4, 0); root.add(g); return g; };
    const ball = new T.SphereGeometry(BR, 48, 32), bt = G3.tex(512, 256, (c, w, h) => { c.fillStyle = '#fbf9f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b2b30'; const hh = h || w / 2; for (const [u, v, n] of [[.5, .02, 9], [.5, .98, 9], [.05, .34, 1], [.25, .34, 1], [.45, .34, 1], [.65, .34, 1], [.85, .34, 1], [.15, .66, 1], [.35, .66, 1], [.55, .66, 1], [.75, .66, 1], [.95, .66, 1]]) { if (n > 1) { c.fillRect(0, v < .5 ? 0 : hh * .9, w, hh * .1); continue; } c.beginPath(); for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4 - Math.PI / 2; c.lineTo(u * w + Math.cos(a) * 24, v * hh + Math.sin(a) * 21); } c.fill(); } });
    return { but: Array.from({ length: 8 }, (_, i) => but(i < 4 ? '#ee7f1f' : '#2b7fd8')), ball: put(root, ball, Desk.phy({ map: bt, roughness: .3, clearcoat: .8 }), 0, BR, 0) };
  };
  D.reset = kit => { kit.but.forEach(b => { b.visible = false; }); };
  D.paint = c => {
    const { g, kit, sim, dt, sg, am, aiming } = c, b = sim ? sim.b : g.b.map(q => ({ x: q[0], y: q[1] })); Desk.clear(); const B = b[0], q = kit.ball; if (sim) Desk.spin(q.quaternion, { vx: B.vx * sg, vy: B.vy * sg, on: true }, dt, BR); const f = Math.hypot(q.position.x - B.x * sg, q.position.z - B.y * sg); if (sim || f > 60 || f < .5) q.position.set(B.x * sg, BR, B.y * sg); else { const k = 1 - Math.exp(-dt * 6); q.position.x += (B.x * sg - q.position.x) * k; q.position.z += (B.y * sg - q.position.z) * k; }
    const disc = [[B.x * sg, B.y * sg, BR * .7]]; kit.but.forEach((m, i) => { const o = b[i + 1], up = aiming && g.t === (i >> 2) && (am[0] | 0) === i % 4 ? 2.2 : 0; Desk.glide(m, [o.x * sg, up, o.y * sg], !!sim, dt); disc.push([m.position.x, m.position.z, R]); }); Desk.discs(disc);
  };
}
