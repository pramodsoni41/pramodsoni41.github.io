'use strict';
// Table croquet: roll your marble through the hoops in order, then touch the peg.
{
  const R = 7, W = 112, L = 168, GAP = 11.5, LEG = 1.7, PEG = 4, { r3, clamp } = U;
  // Hoops in the order they are run: x, y. Everything runs up and down the lawn, from either side.
  const HOOPS = [[-70, 82], [-46, -92], [54, -72], [72, 88], [14, 56], [-14, -46]], hoops = n => HOOPS.slice(0, n), worlds = {};
  const world = n => worlds[n] ||= {
    r: R, mu: 112, e: .88, dt: 1 / 500, max: 16, n, segs: [[-W, -L, W, -L], [W, -L, W, L], [W, L, -W, L], [-W, L, -W, -L]].map(s => [...s, .55]), pins: [...hoops(n).flatMap(([x, y]) => [[x - GAP, y, LEG, .5], [x + GAP, y, LEG, .5]]), [0, 0, PEG, .5]],
    body(o) { o.k = o.meta[2]; o.py = o.y; },
    after(sim, o) { const h = HOOPS[o.k]; if (o.k < n) { if ((o.py - h[1]) * (o.y - h[1]) <= 0 && o.py !== o.y && Math.abs(o.x - h[0]) < GAP - LEG) { o.k++; sim.ev.push(['g', 0, o.x, o.y, o.i, o.k]); } } else if (o.k === n && Math.hypot(o.x, o.y) < R + PEG + .6) { o.k++; sim.ev.push(['w', 0, o.x, o.y, o.i, o.k]); } o.py = o.y; },
  };
  const goal = (n, k) => HOOPS[k < n ? k : -1] || [0, 0];
  // How good a place is for the next hoop: near it, and lined up with it.
  const place = (n, k, x, y) => { if (k > n) return 0; if (k === n) return -Math.hypot(x, y); const h = HOOPS[k], q = Math.abs(y - h[1]), dx = Math.abs(x - h[0]), at = k + 1 < n ? HOOPS[k + 1] : [0, 0]; return -(dx * (q < 26 ? 2.4 : 1.25) + Math.abs(q - 34) + (q < 14 ? 40 : 0)) - .06 * Math.abs(y - (h[1] * 2 - at[1])); };
  const D = Shots({
    id: 'croquet', title: 'Table croquet', line: 'Through the hoops, then the peg', min: 2, max: 2, R, HOOPS, world, tail: .5,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'n', label: 'Lawn', v: [[4, '4 hoops'], [6, '6 hoops']], d: 6 }],
    how: ['Roll your marble through the hoops in order. The glowing ring shows your next one, and you may go through from either side.', 'Each hoop you run earns another shot, up to three shots in a turn.', 'You may knock the other marble out of the way. If you push it through its own hoop, that counts for them.', 'After the last hoop, touch the peg in the middle to win.'],
    miss: [[.10, .19], [.045, .09], [.016, .04]], speed: p => 40 + 520 * Math.pow(p, 1.3), from: (g, s) => g.b[s],
    aimAt: (g, s) => { const [x, y, k] = g.b[s], [hx, hy] = goal(g.hn, k); return Math.atan2(hy - y, hx - x); }, idle: g => [0, r3(D.aimAt(g, g.t)), 0],
    deal(S, g) { g.hn = S.opt.n; g.t = S.no % 2; g.b = [[-44, 146, 0], [-20, 146, 0]]; g.go = 1; g.st = [0, 0]; },
    sim: (g, sh) => new Sim(world(g.hn), g.b).kick(sh.s, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, was = g.b.map(b => b[2]); g.st[s]++; g.b = sim.b.map(o => [r3(o.x), r3(o.y), o.k]); g.sc = g.b.map(b => b[2]); const w = g.sc.findIndex(k => k > g.hn); if (w >= 0) { g.msg = `${who(S, w, 'touches')} the peg!`; g.sub = 'over'; g.rl = 2; return; }
      const ran = g.b[s][2] - was[s], gift = g.b[1 - s][2] > was[1 - s]; if (ran && g.go < 3) { g.go++; g.msg = ran > 1 ? `${ran} hoops in one! Play again.` : 'Through! Play again.'; return; } g.msg = ran ? 'Through! Three shots is the limit.' : gift ? `That helped ${seatName(S, 1 - s)} through.` : ''; g.t = 1 - s; g.go = 1;
    },
    next(S, g) { winner(S, g); },
    plans(g, s, lvl) {
      const [x, y, k] = g.b[s], [hx, hy] = goal(g.hn, k), out = [], pw = d => clamp(Math.pow(clamp((Math.sqrt(2 * 112 * Math.max(4, d)) - 40) / 520, 0, 1), 1 / 1.3), .03, 1), go = (tx, ty, ks) => { const a = Math.atan2(ty - y, tx - x), d = Math.hypot(tx - x, ty - y); for (const q of ks) out.push([0, a, pw(d + q)]); };
      for (const o of [0, -4, 4, -8, 8]) go(hx + o, hy, [14, 34, 70, 130]); for (const q of [-34, 34]) for (const o of [0, -10, 10]) go(hx + o, hy + q, [0, 12]); const o = g.b[1 - s]; if (lvl) go(o[0], o[1], [30, 120]); const n = [20, 44, 72][lvl]; for (let i = 0; i < n; i++) for (const p of [.2, .36, .55, .8]) out.push([0, i / n * Math.PI * 2, p]); return out;
    },
    rate(g, s, sim, m) { const o = sim.b[s], r = sim.b[1 - s], n = g.hn; return (o.k - g.b[s][2]) * 1000 + place(n, o.k, o.x, o.y) - (r.k - g.b[1 - s][2]) * 700 - .25 * (place(n, r.k, r.x, r.y) - place(n, r.k, ...g.b[1 - s])) - m[2] * 3; },
    hint: (S, g) => { const k = g.b[g.t][2]; return k < g.hn ? `Hoop ${k + 1} next.` : 'Now touch the peg.'; }, pips: (S, g, i) => ({ n: g.hn + 1, on: Math.min(g.hn + 1, g.sc[i]), note: '' }), unit: 'Points', result: (S, g) => ({ extra: ['Shots', i => g.st[i]] }),
  });
  D.mid = (S, g) => `${g.hn} hoops`; D.look = { hits: 2, after: 40, len: 420 }; D.num = (S, g, i) => Math.min(g.hn, g.sc[i]);
  D.hear = ([k, v, , , i, j], X) => { if (k === 'b') Tune.hit(i, j, v, X); else if (k === 'p') Tune.peg(v, X); else if (k === 'c') Tune.bump(v * 1.2, X); else if (k === 'g') Tune.note(j + 2, X); else if (k === 'w') Tune.bell(X); };
  D.desk = { ground: 20, over: 250, props: { mug: [290, -120], books: [330, 126], plant: [-274, -196], note: [-330, 86], vase: [340, -260], coins: [200, 226], pencil: null }, foc: [130, 40, 190], box: [[-128, 0, -184], [128, 0, -184], [-128, 0, 186], [128, 0, 186]], pitch: .8 };
  D.scene = root => {
    const { T, put, wood } = Desk, face = Desk.top(W * 2, L * 2, 3, c => {
      c.fillStyle = '#5f9a4e'; c.fillRect(-W, -L, W * 2, L * 2); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#ffffff12' : '#0c2a0a12'; c.fillRect(-W, -L + i * L / 6, W * 2, L / 6); } const r = U.rng(5); c.strokeStyle = '#eef3dc'; c.lineWidth = 1.4; c.strokeRect(-W + 12, -L + 12, W * 2 - 24, L * 2 - 24);
      for (let i = 0; i < 90; i++) { const x = (r() - .5) * W * 1.96, y = (r() - .5) * L * 1.96, q = 1 + r() * .5; c.fillStyle = '#f8f6ec'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.05) * q, y + Math.sin(k * 1.05) * q, q * .55, 0, 7); c.fill(); } c.fillStyle = '#efbd3a'; c.beginPath(); c.arc(x, y, q * .6, 0, 7); c.fill(); }
    }); put(root, new T.PlaneGeometry(W * 2 + 1, L * 2 + 1).rotateX(-Math.PI / 2), Desk.std({ map: face, roughness: 1 }, { felt: 1 }), 0, 0, 0, 2); Desk.tray(root, W * 2, L * 2, 7, null, 20, wood('cherry', { coat: .8, turn: 1 }), { m: 14, q: 8 });
    const pts = [[-GAP, -2], [-GAP, 8], [-GAP, 18]]; for (let i = 1; i < 12; i++) { const a = Math.PI - i * Math.PI / 12; pts.push([Math.cos(a) * GAP, 20 + Math.sin(a) * 11]); } pts.push([GAP, 18], [GAP, 8], [GAP, -2]); const wire = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], 0))), 90, LEG, 14), white = Desk.phy({ color: '#fbf8ef', roughness: .25, clearcoat: 1 }), tag = Desk.phy({ color: '#d8433a', roughness: .3, clearcoat: .8 });
    const list = HOOPS.map(([x, y], i) => { const g = new T.Group(); g.position.set(x, 0, y); root.add(g); put(g, wire, white); const n = G3.tex(96, 96, (c, w) => { c.fillStyle = '#f7f1e0'; c.fillRect(0, 0, w, w); c.fillStyle = '#3a2a1c'; c.font = `600 ${w * .72}px Outfit,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, w / 2, w * .54); }), f = put(g, new T.CircleGeometry(5.6, 32).rotateX(-Math.PI / 2 + .55), Desk.phy({ map: n, roughness: .4, clearcoat: .5 }), GAP + 11, 3.4, 0, 2); f.renderOrder = 1; put(g, new T.CylinderGeometry(6.6, 7.2, 2.2, 32).rotateX(.55), tag, GAP + 11, 2, -.5); return g; });
    const peg = new T.Group(); root.add(peg); ['#2f86e6', '#f3ead6', '#f08a10', '#f3ead6'].forEach((c, i) => put(peg, new T.CylinderGeometry(PEG, PEG, 9, 32), Desk.phy({ color: c, roughness: .3, clearcoat: .8 }), 0, 4.5 + i * 9, 0)); put(peg, new T.SphereGeometry(PEG + 1, 32, 20), Desk.brass(), 0, 38, 0);
    return { list, q: [0, 1].map(() => new T.Quaternion()), n: 0 };
  };
  D.reset = kit => { kit.at = []; };
  D.paint = c => {
    const { g, kit, sim, dt, now, demo, S } = c, col = ['#f08a10', '#2f86e6']; Desk.clear(); if (kit.n !== g.hn) { kit.n = g.hn; kit.list.forEach((h, i) => { h.visible = i < g.hn; }); Desk.refresh(); }
    g.b.forEach((b, i) => { const o = sim?.b[i], x = o ? o.x : b[0], y = o ? o.y : b[1]; if (o) Desk.spin(kit.q[i], o, dt, R); Desk.marble(i, x, R, y, R, col[i], { kind: i ? 2 : 1, q: kit.q[i] }); const k = o ? o.k : b[2], [hx, hy] = goal(g.hn, k), a = Arcade.games.pyramid.hop(kit, i, hx + (k < g.hn ? i ? 5 : -5 : 0), k < g.hn ? 35.4 : 46 + i * 7, hy, dt, true); Desk.marble(2 + i, a.x, a.y, a.z, 3.6, col[i], { kind: 1 }); });
    if (c.aiming && !demo && S.ph === 'play') { const k = g.b[g.t][2], [x, y] = goal(g.hn, k); c.guide.ring(c.guide.mouth, x, 1, y, (k < g.hn ? GAP + 4 : 13) + Math.sin(now / 420) * .8, g.t ? '#9ad0ff' : '#ffd08a', 1, .06); }
  };
}
