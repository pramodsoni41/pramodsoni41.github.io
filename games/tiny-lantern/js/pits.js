'use strict';
// Three pits: roll into each pit in turn, up the yard and back again.
{
  const R = 7.5, PITS = [[-22, 74, 14, 10], [44, -28, 14, 10], [-34, -136, 14, 10]], ORDER = [0, 1, 2, 1, 0], W = 116, H = 192, { r3 } = U, RIM = Yard.round(W, H, 46);
  const WORLD = Yard.world({ r: R, drag: 2.2, pits: PITS, segs: Yard.walls(RIM.map(([x, y]) => [x * (1 - 5 / W), y * (1 - 5 / H)]), .55) });
  const goal = (g, s) => PITS[ORDER[Math.min(g.k[s], 4)]];
  // A marble that rested in a pit is set on the lip, on the side it has to go next.
  const lip = (g, s, i) => { const p = PITS[i], [tx, ty] = goal(g, s), o = g.b[1 - s]; let a = tx === p[0] && ty === p[1] ? Math.PI / 2 : Yard.turnTo(p[0], p[1], tx, ty), d = p[2] + R + 3, x, y; for (const k of [0, .6, -.6, 1.2, -1.2]) { x = p[0] + Math.cos(a + k) * d; y = p[1] + Math.sin(a + k) * d; if (Math.hypot(o[0] - x, o[1] - y) > R * 2 + 1) break; } return [r3(x), r3(y)]; };
  const D = Shots({
    id: 'pits', title: 'Three pits', line: 'Roll into every pit, there and back', min: 2, max: 2, R, WORLD, tail: .6, PITS, ORDER,
    opts: [Yard.LVL], how: ['Three pits are dug in the yard. Visit them in order: near, middle, far, middle, near.', 'The glowing pit is your next one. A marble that comes in gently stays; a fast one rolls over.', 'Reach your pit and you roll again, up to three rolls in a turn.', 'Your marble plays on from where it stopped. Bump the other marble out of your way if you like.', 'First to finish all five wins.'],
    miss: [[.24, .22], [.135, .13], [.05, .06]], speed: Yard.speed, from: (g, s) => g.b[s],
    idle(g) { const [x, y] = g.b[g.t], p = goal(g, g.t); return [0, Yard.turnTo(x, y, p[0], p[1]), 0]; },
    deal(S, g) { g.t = S.no % 2; g.k = [0, 0]; g.run = 0; g.b = [[-34, 158], [34, 158]]; },
    sim: (g, sh) => new Sim(WORLD, g.b).kick(sh.s, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, had = g.k[s]; g.b = sim.b.map(o => [r3(o.x), r3(o.y)]); g.run++; const into = i => Yard.pitAt(PITS, sim.b[i].x, sim.b[i].y), a = into(s), b = into(1 - s);
      if (a === ORDER[g.k[s]]) g.k[s]++; if (b === ORDER[g.k[1 - s]] && g.k[1 - s] < 4) { g.k[1 - s]++; g.gift = 1; } else g.gift = 0; if (b >= 0) g.b[1 - s] = lip(g, 1 - s, b); if (a >= 0 && g.k[s] < 5) g.b[s] = lip(g, s, a); g.sc = g.k.slice(); const ok = g.k[s] > had;
      g.msg = g.k[s] > 4 ? 'All five pits!' : ok ? g.run < 3 ? ['', 'In! Roll again.', 'In again. Keep going.'][g.run] : 'Three in one turn!' : g.gift ? `Oops, that helped ${seatName(S, 1 - s)}.` : ''; if (g.k[s] > 4) { g.win = s; g.sub = 'over'; g.rl = 1.8; } else if (!ok || g.run > 2) { g.t = 1 - s; g.run = 0; }
    },
    next(S) { S.ph = 'end'; },
    plans(g, s, lvl) { const [x, y] = g.b[s], p = goal(g, s), d = Math.hypot(p[0] - x, p[1] - y), a = Yard.turnTo(x, y, p[0], p[1]), o = []; for (const k of [[0, .03], [-.05, -.02, 0, .02, .05], [-.09, -.06, -.04, -.02, 0, .02, .04, .06, .09]][lvl]) for (const v of [[60, 110], [40, 80, 120], [20, 50, 80, 110, 140]][lvl]) o.push([0, a + k, Yard.reach(d, v)]); if (lvl) for (let i = 0; i < 24; i++) for (const q of [.45, .7]) o.push([0, i * Math.PI / 12 + .07, q]); return o; },
    rate(g, s, sim) { const o = sim.b[s], p = goal(g, s), q = goal(g, 1 - s), e = sim.b[1 - s], d = Math.hypot(o.x - p[0], o.y - p[1]), z = Math.hypot(e.x - q[0], e.y - q[1]) - Math.hypot(g.b[1 - s][0] - q[0], g.b[1 - s][1] - q[1]); return (d < 1 ? 100 : -d * .2) + Math.min(80, z) * .07 - (Math.hypot(e.x - q[0], e.y - q[1]) < 1 ? 40 : 0); },
    hint: (S, g, s) => (g.k[s] ? `Next: the ${['near', 'middle', 'far'][ORDER[g.k[s]]]} pit.` : 'Roll gently into the glowing pit.'), pips: (S, g, i) => ({ n: 5, on: g.k[i], note: '' }), unit: 'Pits', num: (S, g, i) => g.k[i],
  });
  D.mid = (S, g) => (g.sub === 'over' ? '' : `Pit ${Math.min(5, g.k[g.t] + 1)} of 5`); D.look = { hits: 1, after: 30, len: 80 };

  // ---- the yard ---------------------------------------------------------------
  if (Desk.ok) D.desk = Yard.desk(130, 206);
  D.scene = root => {
    const mat = Yard.ground(root, { pits: PITS, seed: 4, marks(c) { const line = (a, b, w = 2.6) => Yard.flour(c, c => { c.moveTo(...a); c.lineTo(...b); }, w, { seed: a[0] + 90 }); line([-80, 158], [80, 158]); PITS.forEach(([x, y, r], i) => { Yard.flour(c, c => c.arc(x, y, r + 10, 0, 6.3), 2.2, { seed: i + 2 }); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; Yard.flour(c, c => { c.moveTo(x + Math.cos(a) * (r + 14), y + Math.sin(a) * (r + 14)); c.quadraticCurveTo(x + Math.cos(a + .16) * (r + 21), y + Math.sin(a + .16) * (r + 21), x + Math.cos(a) * (r + 27), y + Math.sin(a) * (r + 27)); }, 1.8, { seed: k }); } for (let k = 0; k <= i; k++) Yard.flour(c, c => { const X = x + r + 42 + k * 9; c.moveTo(X, y - 8); c.lineTo(X, y + 8); }, 2.6, { seed: k + 7 }); }); } });
    Yard.ridge(root, RIM, { mat }); return Yard.kit({ lit: COLORS.map(c => PITS.map(([x, y, r]) => { const m = Yard.halo(root, r + 1.5, c, 2.4); m.position.set(x, 1.1, y); return m; })) });
  };
  D.reset = kit => { kit.at = {}; };
  D.paint = c => { const { g, kit, sim, now } = c; Desk.clear(); kit.lit.forEach((l, s) => l.forEach((m, i) => { m.visible = !sim && g.sub === 'aim' && s === g.t && ORDER[g.k[s]] === i; m.material.opacity = .65 + .3 * Math.sin(now / 380); })); for (let i = 0; i < 2; i++) { const o = sim?.b[i], x = o ? o.x : g.b[i][0], y = o ? o.y : g.b[i][1]; Yard.show(c, i, x, y, R, COLORS[i], { b: o, up: Yard.dip(PITS, x, y) }); } };
}
