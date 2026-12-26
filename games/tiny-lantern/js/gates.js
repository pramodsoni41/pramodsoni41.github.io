'use strict';
// Mud gates: a low wall with five openings. Roll through every one of them to light your lamps.
{
  const R = 7, GY = -72, T2 = 13, W = 128, H = 196, LINE = 156, { r3 } = U, OPEN = [[-92, 27], [-47, 21], [3, 38], [52, 24], [96, 19]], RIM = Yard.round(W, H, 34);
  const POSTS = (() => { const o = []; let x = -W + 4; for (const [c, w] of OPEN) { o.push([x, c - w / 2]); x = c + w / 2; } o.push([x, W - 4]); return o; })();
  const SEG = [...Yard.walls(RIM.map(([x, y]) => [x * (1 - 5 / W), y * (1 - 5 / H)]), .35), ...POSTS.flatMap(([a, b]) => { const c = 3; return Yard.walls([[a + c, GY + T2], [b - c, GY + T2], [b, GY + T2 - c], [b, GY - T2 + c], [b - c, GY - T2], [a + c, GY - T2], [a, GY - T2 + c], [a, GY + T2 - c]], .5); })];
  const WORLD = Yard.world({ segs: SEG, e: .84, then(sim, o) { if (!o.g && o.y < GY) { let n = 0; OPEN.forEach(([x], i) => { if (Math.abs(x - o.x) < Math.abs(OPEN[n][0] - o.x)) n = i; }); o.g = n + 1; sim.ev.push(['g', 60, o.x, o.y, o.i, n]); } if (o.g) { const k = 1 - 1.6 * sim.dt; o.vx *= k; o.vy *= k; } } });
  const D = Shots({
    id: 'gates', title: 'Mud gates', line: 'Roll through all five gates', min: 2, max: 2, R, place: 104, tail: .7, OPEN,
    opts: [Yard.LVL], how: ['Five gates are cut in the mud wall, some wide and some narrow.', 'Roll a marble through a gate and your lamp above it lights.', 'Light a new lamp and you roll again, up to two rolls in a turn.', 'A marble that stops short stays in the yard. Anyone can knock it through, and its owner’s lamp lights.', 'First to light all five lamps wins.'],
    miss: [[.055, .1], [.024, .06], [.009, .03]], speed: Yard.speed, idle: () => [0, -Math.PI / 2, 0],
    from: (g, s, pl) => { let x = pl; for (let k = 0; k < 12 && g.m.some(m => Math.hypot(m[0] - x, m[1] - LINE) < R * 2 + 1); k++) x = pl + (k % 2 ? 1 : -1) * (k + 1) * 4; return [x, LINE]; },
    deal(S, g) { g.t = S.no % 2; g.lit = [Array(5).fill(0), Array(5).fill(0)]; g.m = []; g.run = 0; g.id = 0; },
    sim: (g, sh) => new Sim(WORLD, [...g.m, [sh.x, sh.y, sh.s, -1]]).kick(g.m.length, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t; let mine = 0, his = 0; const keep = []; for (const o of sim.b) { const p = o.meta[2]; if (o.g) { if (!g.lit[p][o.g - 1]) { g.lit[p][o.g - 1] = 1; if (p === s) mine++; else his++; } } else { if (o.meta[3] < 0) { g.id = (g.id + 1) % 12; o.meta = [0, 0, p, g.id]; } keep.push([r3(o.x), r3(o.y), p, o.meta[3]]); } }
      g.m = keep.slice(-6); g.sc = g.lit.map(l => l.reduce((a, b) => a + b)); g.run++; const more = mine && g.run < 2; g.msg = g.sc[s] > 4 ? 'All five lamps!' : mine > 1 ? 'Two lamps at once!' : mine ? more ? 'Your lamp lights. Roll again.' : 'Your lamp lights.' : his ? `That lit ${whose(S, 1 - s).toLowerCase() === 'your' ? 'your' : seatName(S, 1 - s) + '’s'} lamp.` : '';
      const w = g.sc[s] > 4 ? s : g.sc[1 - s] > 4 ? 1 - s : -1; if (w >= 0) { g.win = w; g.sub = 'over'; g.rl = 1.8; } else if (!more) { g.t = 1 - s; g.run = 0; }
    },
    next(S) { S.ph = 'end'; },
    plans(g, s, lvl) { const o = []; OPEN.forEach(([x], i) => { if (g.lit[s][i]) return; for (const pl of [[x * .8], [x - 30, x, x + 30], [x - 46, x - 24, x, x + 24, x + 46]][lvl]) { const q = U.clamp(pl, -104, 104); for (const p of lvl ? [.5, .72] : [.6]) o.push([q, Yard.turnTo(q, LINE, x, GY), p]); } }); if (lvl) for (const m of g.m) if (m[2] === s) for (const pl of [m[0] - 30, m[0], m[0] + 30]) { const q = U.clamp(pl, -104, 104); o.push([q, Yard.turnTo(q, LINE, m[0], m[1]), .85]); } return o; },
    rate(g, s, sim) { let v = Math.random(); const seen = new Set(); for (const o of sim.b) if (o.g && !g.lit[o.meta[2]][o.g - 1] && !seen.has(o.meta[2] + '.' + o.g)) { seen.add(o.meta[2] + '.' + o.g); v += o.meta[2] === s ? 10 + (30 - OPEN[o.g - 1][1]) * .1 : -9; } return v; },
    hint: (S, g, s) => (g.sc[s] === 4 ? 'One lamp to go.' : 'Pick a gate and slide in front of it.'), pips: (S, g, i) => ({ n: 5, on: g.sc[i], note: '' }), unit: 'Lamps',
  });
  D.mid = () => 'Light all five'; D.look = { hits: 1, after: 50, len: 130 }; D.hear = (e, x) => { const [k, v, , , i, j] = e; if (k === 'b') Tune.hit(i, j, v, x); else if (k === 'c') Tune.bump(v * 1.4, x); else if (k === 'g') Tune.cup(x, true); };

  if (Desk.ok) D.desk = Yard.desk(138, 206, { pitch: .8, pitchTall: .96 });
  D.scene = root => {
    const { T, put } = Desk, mat = Yard.ground(root, { seed: 17, marks(c) { Yard.flour(c, c => { c.moveTo(-112, LINE); c.lineTo(112, LINE); }, 2.8); } }); Yard.ridge(root, RIM, { mat });
    const HT = 44, sh = new T.Shape(), a = -W + 3, b = W - 3; sh.moveTo(a, -2); for (const [x, w] of OPEN) { sh.lineTo(x - w / 2, -2); sh.lineTo(x - w / 2, 17); sh.absellipse(x, 17, w / 2, Math.min(15, w * .55), Math.PI, 0, true); sh.lineTo(x + w / 2, -2); } sh.lineTo(b, -2); sh.lineTo(b, HT - 6); sh.quadraticCurveTo(b, HT, b - 6, HT); sh.lineTo(a + 6, HT); sh.quadraticCurveTo(a, HT, a, HT - 6);
    const g = new T.ExtrudeGeometry(sh, { depth: T2 * 2 - 5, bevelEnabled: true, bevelThickness: 2.5, bevelSize: 2.2, bevelOffset: -2.2, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, GY - T2 + 2.5); put(root, Desk.smooth(g), Yard.earth()); const w = Desk.std({ color: '#f6ead2', roughness: 1 }); for (let x = a + 9; x < b - 4; x += 11.5) put(root, new T.SphereGeometry(1.5, 10, 8).scale(1, 1, .4), w, x, HT - 6.5, GY + T2 + .2, 0); for (const [x, q] of OPEN) { put(root, new T.TorusGeometry(q / 2 + 3.6, .9, 6, 40, Math.PI).scale(1, Math.min(15, q * .55) / (q / 2) * .98, .5), w, x, 17, GY + T2 + .2, 0); }
    const lamp = OPEN.map(([x]) => [0, 1].map(s => { const d = Yard.diya(root, x + (s ? 9 : -9), GY + 1, .36, { y: HT, a: -Math.PI / 2 + (s ? .3 : -.3), size: 190, c: ['#ff5a6e', '#2fe0c4'][s], g: .7, flame: new T.MeshBasicMaterial({ color: s ? new T.Color(1.2, 6, 4.6) : new T.Color(7, 1.7, 1.8) }) }); d.f.visible = false; return d; })); return Yard.kit({ lamp });
  };
  D.reset = kit => { kit.at = {}; kit.on = [[], []]; };
  D.paint = c => {
    const { g, kit, sim, am, now } = c; Desk.clear(); for (let i = 0; i < 5; i++) for (let s = 0; s < 2; s++) { let on = g.lit[s][i]; if (sim) for (const o of sim.b) if (o.g === i + 1 && o.meta[2] === s) on = 1; if (sim && g.sub === 'aim' && !sim.done) on = kit.on[s][i] || on; const f = kit.lamp[i][s].f; f.visible = !!on; if (on) f.scale.set(1, .92 + .14 * Math.sin(now / 130 + i * 2 + s), 1); }
    for (const m of g.m) { const o = sim?.b.find(b => b.meta[3] === m[3]); Yard.show(c, m[3], o ? o.x : m[0], o ? o.y : m[1], R, COLORS[m[2]], { b: o, hard: true }); } if (sim) for (const o of sim.b) if (o.meta[3] >= 0 && !g.m.some(m => m[3] === o.meta[3])) Yard.show(c, o.meta[3], o.x, o.y, R, COLORS[o.meta[2]], { b: o });
    const o = sim?.b.find(b => b.i === sim.b.length - 1), s = sim ? g.sh.s : g.t; if (o && !(g.sub !== 'roll' && o.meta[3] >= 0)) Yard.show(c, 30, o.x, o.y, R, COLORS[s], { b: o }); else if (!sim && g.sub !== 'over') { if (kit.who !== g.n) { kit.who = g.n; delete kit.at[30]; } Yard.show(c, 30, D.from(g, g.t, am[0])[0], LINE, R, COLORS[s], { hard: true }); }
  };
}
