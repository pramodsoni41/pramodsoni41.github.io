'use strict';
// Marble chase: one marble each. Creep up behind pots and bricks, and hit the other marble before it hits you.
{
  const R = 8, W = 126, H = 198, { r3 } = U, RIM = Yard.round(W, H, 50), SEG = Yard.walls(RIM.map(([x, y]) => [x * (1 - 5 / W), y * (1 - 5 / H)]), .5), HOME = [[-66, 158], [66, -158]];
  // Yards look the same from both ends. b: bricks [x, y, width, depth, turn]; p: pots [x, y, r]; s: stones [x, y, r].
  const LAY = [{ b: [[-34, 62, 104, 34, .16], [34, -62, 104, 34, .16]], p: [[74, 30, 20], [-74, -30, 20]], s: [[4, 0, 11]] }, { b: [[0, 0, 40, 96, .5]], p: [[-58, 82, 23], [58, -82, 23]], s: [[52, 74, 12], [-52, -74, 12], [-84, 4, 9], [84, -4, 9]] }, { b: [[-62, 40, 80, 30, -.35], [62, -40, 80, 30, -.35]], p: [[0, 0, 26]], s: [[34, 96, 13], [-34, -96, 13]] }, { b: [[0, 88, 86, 30, 0], [0, -88, 86, 30, 0]], p: [[-62, 14, 18], [62, -14, 18]], s: [[0, 22, 10], [0, -22, 10], [92, 62, 9], [-92, -62, 9]] }];
  const corners = ([x, y, w, d, a]) => { const c = 1 - a * a / 2 + a * a * a * a / 24, s = a - a * a * a / 6 + a ** 5 / 120; return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * w / 2 * c - j * d / 2 * s, y + i * w / 2 * s + j * d / 2 * c]); };
  const WORLDS = LAY.map(l => Yard.world({ r: R, mu: 175, segs: [...SEG, ...l.b.flatMap(b => Yard.walls(corners(b), .55))], pins: [...l.p, ...l.s].map(p => [...p, .5]) })), hit = sim => sim.hits.length > 0;
  // Is the straight way between two spots clear?
  const clear = (lay, a, b) => { const w = WORLDS[lay], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, n = Math.ceil(l / 6); for (let i = 1; i < n; i++) { const x = a[0] + dx * i / n, y = a[1] + dy * i / n; for (const p of w.pins) if (Math.hypot(p[0] - x, p[1] - y) < p[2] + R * .4) return false; for (let k = SEG.length; k < w.segs.length; k++) { const s = w.segs[k], ex = s[2] - s[0], ey = s[3] - s[1], q = U.clamp(((x - s[0]) * ex + (y - s[1]) * ey) / (ex * ex + ey * ey), 0, 1); if (Math.hypot(s[0] + ex * q - x, s[1] + ey * q - y) < R * .6) return false; } } return true; };
  const D = Shots({
    id: 'chase', title: 'Marble chase', line: 'Hit the other marble before it hits you', min: 2, max: 2, R, tail: .6, LAY, clear,
    opts: [Yard.LVL, { k: 'd', label: 'Play to', v: [[3, '3'], [5, '5']], d: 3 }],
    how: ['You have one marble, and so does the other player. Take turns to roll.', 'Hit the other marble and you score a point. Both go home, and the yard is laid out again.', 'Stop too close, out in the open, and you are an easy target.', 'Pots, bricks and stones hide you, and you can bounce off them.', 'Whoever was hit goes first next time.'],
    miss: [[.08, .11], [.045, .07], [.013, .03]], speed: Yard.speed, from: (g, s) => g.b[s], idle(g) { const a = g.b[g.t], b = g.b[1 - g.t]; return [0, Yard.turnTo(...a, ...b), 0]; },
    deal(S, g) { g.t = S.no % 2; g.b = HOME.map(p => p.slice()); g.lay = Math.floor(Math.random() * LAY.length); g.k = 0; },
    sim: (g, sh) => new Sim(WORLDS[g.lay], g.b).kick(sh.s, sh.dx, sh.dy, sh.v),
    after(S, g, sim) { const s = g.t; g.b = sim.b.map(o => [r3(o.x), r3(o.y)]); g.k++; g.msg = ''; if (hit(sim)) { g.sc[s]++; g.msg = ['Got it!', 'A hit!', 'Found you!'][g.n % 3]; g.sub = 'over'; g.rl = 1.5; g.lost = 1 - s; if (g.sc[s] >= S.opt.d) g.win = s; } else if (g.k > 23) { g.msg = 'A long hunt. Both go home.'; g.sub = 'over'; g.rl = 1.5; g.lost = 1 - s; } else g.t = 1 - s; },
    next(S, g) { if (Math.max(...g.sc) >= S.opt.d) { S.ph = 'end'; return; } g.t = g.lost; g.b = HOME.map(p => p.slice()); g.lay = (g.lay + 1 + Math.floor(Math.random() * (LAY.length - 1))) % LAY.length; g.k = 0; },
    plans(g, s, lvl) { const a = Yard.turnTo(...g.b[s], ...g.b[1 - s]), o = []; for (const k of [[0], [-.04, 0, .04], [-.05, -.025, 0, .025, .05]][lvl]) o.push([0, a + k, .62]); const n = [22, 44, 80][lvl]; for (let i = 0; i < n; i++) for (const p of [[.35], [.3, .62], [.2, .4, .75]][lvl]) o.push([0, i / n * 6.2832 + .03, p]); return o; },
    rate(g, s, sim) { if (hit(sim)) return 100 - sim.t; const a = sim.b[s], b = sim.b[1 - s], d = Math.hypot(a.x - b.x, a.y - b.y), seen = clear(g.lay, [a.x, a.y], [b.x, b.y]); return (seen ? -7 + d * .03 : 4 - Math.abs(d - 105) * .06) + Math.random() * 4; },
    hint: (S, g, s) => (clear(g.lay, g.b[s], g.b[1 - s]) ? 'You can see it. Take the shot, or hide.' : 'Creep closer, but stay behind something.'), pips: (S, g, i) => ({ n: S.opt.d, on: Math.min(S.opt.d, g.sc[i]), note: '' }), unit: 'Hits',
  });
  D.mid = (S) => `First to ${S.opt.d}`; D.look = { hits: 1, after: 60, len: 150 };

  if (Desk.ok) D.desk = Yard.desk(138, 208);
  D.scene = root => {
    const mat = Yard.ground(root, { seed: 33, marks(c) { HOME.forEach(([x, y], i) => { Yard.flour(c, c => c.arc(x, y, 17, 0, 6.3), 2.4, { seed: i + 5 }); for (let k = 0; k < 10; k++) { const a = k * .6283; Yard.flour(c, c => { c.moveTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); c.lineTo(x + Math.cos(a) * 28, y + Math.sin(a) * 28); }, 1.9, { seed: k }); } }); } }); Yard.ridge(root, RIM, { mat });
    const lay = LAY.map((l, n) => { const g = new Desk.T.Group(); root.add(g); g.visible = false; l.b.forEach(([x, y, w, d, a]) => { Yard.brick(g, x, y, w, d, 21, a); const m = Desk.w.ao(x, y, w, d, 7, .6, g); m.rotation.y = -a; }); l.p.forEach(([x, y, r], i) => { Yard.pot(g, x, y, r * 1.03, ['#a5694a', '#8f5a42'][(i + n) % 2]); Desk.w.ao(x, y, r * 1.1, r * 1.1, 6, .6, g, 1); }); l.s.forEach(([x, y, r], i) => Yard.stone(g, x, y, r * 1.02, i + n)); return g; }); return Yard.kit({ lay });
  };
  D.reset = kit => { kit.at = {}; kit.on = -1; };
  D.paint = c => { const { g, kit, sim } = c; Desk.clear(); if (kit.on !== g.lay && !sim) { kit.on = g.lay; kit.lay.forEach((m, i) => { m.visible = i === g.lay; }); Desk.refresh(); } for (let i = 0; i < 2; i++) { const o = sim?.b[i], [x, y] = o ? [o.x, o.y] : g.b[i]; Yard.show(c, i, x, y, R, COLORS[i], { b: o }); } };
}
