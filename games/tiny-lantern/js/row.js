'use strict';
// Marble row: hit one marble in the row and you win it and every marble behind it. Miss, and yours joins the tail.
{
  const R = 7, RS = 8.5, N = 9, MAX = 13, GAP = 18.5, X0 = 111, LINE = 158, W = 132, H = 196, { r3 } = U, RIM = Yard.round(W, H, 40), SEG = Yard.walls(RIM.map(([x, y]) => [x * (1 - 5 / W), y * (1 - 5 / H)]), .4);
  const spot = (g, i) => [(g.f ? 1 : -1) * (X0 - i * GAP), -136 + i * 4.2], put = (g, id) => g.row.push(id);
  const WORLD = Yard.world({ r: R, body(o) { if (o.meta?.[2] === 1) { o.r = RS; o.ms = 1.5; } }, segs: SEG }), first = sim => { const n = sim.b.length - 1; for (const e of sim.ev) if (e[0] === 'b' && (e[4] === n || e[5] === n)) return e[4] === n ? e[5] : e[4]; return -1; };
  const D = Shots({
    id: 'row', title: 'Marble row', line: 'Hit one, win it and all behind it', min: 2, max: 2, R: RS, place: 100, tail: .8, spot, first,
    opts: [Yard.LVL, { k: 'd', label: 'Play to', v: [[20, '20'], [35, '35']], d: 20 }],
    how: ['Marbles lie in a row. The lamp marks the head of the row.', 'The first marble you touch is yours, and so is every marble behind it, all the way to the tail.', 'So the head marble wins the whole row, but stones lie in the way.', 'Miss them all and your marble joins the tail.', 'Slide along the white line to find a way through.'],
    miss: [[.042, .1], [.022, .06], [.010, .03]], speed: Yard.speed, from: (g, s, pl) => [pl, LINE], idle: g => [0, -Math.PI / 2 + (g.f ? .2 : -.2), 0],
    deal(S, g) { g.t = S.no % 2; g.got = [[], []]; g.f = S.no % 2; g.row = []; D.lay(g); },
    // Free marble numbers go into a new row, and three stones are dropped in front of its head.
    lay(g) { const used = new Set([...g.row, ...g.got[0].slice(-9), ...g.got[1].slice(-9)]), free = Array.from({ length: 35 }, (_, i) => i).filter(i => !used.has(i)); g.row = []; g.f = 1 - g.f; for (let i = 0; i < N; i++) put(g, free[i]); const s = g.f ? 1 : -1, q = Math.random; g.st = [[s * (96 - q() * 18), -74 - q() * 12, 9 + q() * 2.5], [s * (56 - q() * 16), -50 - q() * 26, 9.5 + q() * 2.5], [s * (10 - q() * 60), -26 - q() * 40, 8 + q() * 3]].map(p => p.map(r3)); g.r = (g.r || 0) + 1; },
    sim: (g, sh) => new Sim({ ...WORLD, pins: g.st.map(p => [...p, .5]) }, [...g.row.map((_, i) => spot(g, i)), [sh.x, sh.y, 1]]).kick(g.row.length, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, i = first(sim); g.join = -1; if (i >= 0) { const l = g.row.splice(i); g.got[s].push(...l); g.sc[s] += l.length; g.msg = i ? U.plural(l.length, 'marble') + '!' : `The head! All ${l.length} marbles!`; }
      else if (g.row.length < MAX) { const used = new Set([...g.row, ...g.got[0].slice(-9), ...g.got[1].slice(-9)]), id = Array.from({ length: 35 }, (_, k) => k).find(k => !used.has(k)); put(g, id); g.join = id; g.msg = 'Missed. It joins the tail.'; } else g.msg = 'Missed.';
      if (g.sc[s] >= S.opt.d) { g.win = s; g.sub = 'over'; g.rl = 2; return; } g.t = 1 - s; if (g.row.length < 4) { g.sub = 'over'; g.rl = 1.2; }
    },
    next(S, g) { if (Math.max(...g.sc) >= S.opt.d) S.ph = 'end'; else { D.lay(g); g.msg = 'A new row.'; } },
    plans(g, s, lvl) { const o = []; for (let i = 0; i < g.row.length; i += lvl ? 1 : 2) { const [x, y] = spot(g, i); for (const pl of [[-50, 50], [-90, -45, 0, 45, 90], [-100, -75, -50, -25, 0, 25, 50, 75, 100]][lvl]) o.push([pl, Yard.turnTo(pl, LINE, x, y), .62]); } return o; },
    rate(g, s, sim, m) { const i = first(sim); if (i < 0) return -5; return g.row.length - i - Math.abs(m[0]) * .002; },
    hint: (S, g, s) => (g.row.length > N ? 'The row has grown. Aim near the lamp.' : 'The nearer the lamp, the more you win.'), pips: () => ({ n: 0, on: 0, note: '' }), unit: 'Marbles',
  });
  D.mid = (S, g) => `First to ${S.opt.d}`; D.look = { hits: 1, after: 40, len: 170 };

  if (Desk.ok) D.desk = Yard.desk(150, 206);
  D.scene = root => {
    const mat = Yard.ground(root, { seed: 12, marks(c) { Yard.flour(c, c => { c.moveTo(-108, LINE); c.lineTo(108, LINE); }, 2.8); } }); Yard.ridge(root, RIM, { mat });
    const st = [0, 1, 2].map(i => Yard.stone(root, 0, 0, 10, i + 1)), lamp = Yard.diya(root, 0, -164, .62, { size: 110 }); return Yard.kit({ st, lamp });
  };
  D.reset = kit => { kit.at = {}; kit.lay = ''; };
  D.paint = c => {
    const { g, kit, sim, am } = c; Desk.clear(); const key = g.st.join(); if (kit.lay !== key && !sim) { kit.lay = key; g.st.forEach(([x, y, r], i) => { const m = kit.st[i]; m.position.set(x, r * .22, y); m.scale.setScalar(r * 1.02); }); const h = spot(g, 0); kit.lamp.position.set(h[0], 0, h[1] - 27); Desk.refresh(); }
    g.row.forEach((id, i) => { const o = sim?.b[i], [x, y] = spot(g, i); if (!o && !kit.at[id] && id === g.join && kit.end) kit.at[id] = { x: kit.end[0], y: R, z: kit.end[1] }; Yard.show(c, id, o ? o.x : x, o ? o.y : y, R, Yard.HUE[id % 13], { b: o }); });
    // Won marbles go to the winner's side of the yard, the last nine in sight.
    g.got.forEach((l, s) => l.slice(-9).forEach((id, i) => { const at = i % 9; Yard.show(c, id, (s ? 1 : -1) * 146, 128 - at * 16.5, R, Yard.HUE[id % 13]); }));
    const n = sim ? sim.b.length - 1 : 0, o = sim?.b[n], s = sim ? g.sh.s : g.t; if (o) { kit.end = [o.x, o.y]; Yard.show(c, 35, o.x, o.y, RS, COLORS[s], { b: o }); } else if (g.sub !== 'over') { if (kit.who !== g.n) { kit.who = g.n; if (g.join >= 0) delete kit.at[35]; } Yard.show(c, 35, am[0], LINE, RS, COLORS[s], { hard: kit.own === g.n }); kit.own = kit.at[35].t ? -1 : g.n; }
  };
}
