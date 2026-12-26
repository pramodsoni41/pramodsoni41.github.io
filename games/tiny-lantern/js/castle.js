'use strict';
// Marble castles: three marbles with one on top. Guard your four, and roll the other four down.
{
  const R = 7, RS = 9, X = [-84, -28, 28, 84], CY = 92, LINE = 160, W = 126, H = 200, { r3 } = U, RIM = Yard.round(W, H, 34), SEG = Yard.walls(RIM.map(([x, y]) => [x * (1 - 5 / W), y * (1 - 5 / H)]), .3), TOP = R + 11.4;
  const BASE = [[0, -8.2], [-7.1, 4.1], [7.1, 4.1]], centre = i => [X[i % 4], i < 4 ? CY : -CY], up = i => (i < 4 ? 1 : -1);
  const list = g => g.up.flatMap((on, i) => { const [x, y] = centre(i), k = up(i); return on ? [...BASE.map(([a, b]) => [x + a * k, y + b * k, i]), null] : [null, null, null, null]; });
  const WORLD = Yard.world({ mu: 320, e: .5, segs: SEG, body(o) { if (o.i === 32) { o.r = RS; o.ms = 1.9; } }, then(sim, o) {
    // A nudged castle lets its top marble fall in among the others.
    if (o.i < 32 && o.i % 4 < 3) { const c = o.i >> 2; if (!sim.fall[c]) { sim.fall[c] = sim.t; sim.lean[c] = [o.vx, o.vy]; sim.ev.push(['k', 60, o.x, o.y, o.i, c]); } } for (let c = 0; c < 8; c++) { const t = sim.fall[c]; if (t && !sim.b[c * 4 + 3].on && sim.t > t + .13) { const p = sim.b[c * 4 + 3], [x, y] = centre(c), l = sim.lean[c]; p.on = p.m = true; p.x = x + l[0] * .02; p.y = y + l[1] * .02; p.vx = l[0] * .3 + 14; p.vy = l[1] * .3 - 9; } }
  } });
  const D = Shots({
    id: 'castle', title: 'Marble castles', line: 'Knock the other castles down', min: 2, max: 2, R: RS, place: 104, flip: true, tail: .7,
    opts: [Yard.LVL, { k: 'd', label: 'Win', v: [[1, '1 round'], [2, '2 rounds']], d: 2 }], how: ['Each castle is three marbles with one more on top.', 'The four nearest you are yours. Roll between them and knock down the four at the far end.', 'Touch a castle and it falls. One falling castle can take its neighbour with it.', 'Mind your own: a castle you knock over yourself is gone too.', 'The last player with a castle standing wins.'],
    miss: [[.20, .12], [.11, .08], [.045, .03]], speed: p => 150 + 570 * Math.pow(p, 1.2), from: (g, s, pl) => [pl, s ? -LINE : LINE], idle: g => [0, g.t ? Math.PI / 2 : -Math.PI / 2, 0],
    deal(S, g) { g.t = S.no % 2; g.up = Array(8).fill(1); g.w = [0, 0]; g.r = 1; },
    sim(g, sh) { const s = new Sim(WORLD, [...list(g), [sh.x, sh.y]]); s.fall = Array(8).fill(0); s.lean = []; return s.kick(32, sh.dx, sh.dy, sh.v); },
    after(S, g, sim) { const s = g.t, d = sim.fall.map((t, i) => (t && g.up[i] ? i : -1)).filter(i => i >= 0), his = d.filter(i => (i < 4 ? 0 : 1) !== s).length, own = d.length - his; d.forEach(i => { g.up[i] = 0; }); const left = [0, 1].map(k => g.up.slice(k * 4, k * 4 + 4).filter(Boolean).length); g.sc = left; g.msg = own && his ? 'One of theirs, and one of your own.' : own ? 'Oh! That one was your own.' : his > 1 ? `${his} castles in one roll!` : his ? 'Down it goes!' : ''; if (!left[1 - s] || !left[s]) { const w = left[1 - s] ? 1 - s : s; g.w[w]++; g.lw = w; if (g.w[w] >= S.opt.d) g.win = w; else g.msg = `${seatName(S, w)} ${seatName(S, w) === 'You' ? 'win' : 'wins'} round ${g.r}.`; g.sub = 'over'; g.rl = 2; } else g.t = 1 - s; },
    next(S, g) { if (g.win !== undefined) { S.ph = 'end'; return; } g.r++; g.t = 1 - g.lw; g.up = Array(8).fill(1); g.sc = [4, 4]; },
    plans(g, s, lvl) { const o = [], y0 = s ? -LINE : LINE; for (let i = s ? 0 : 4; i < (s ? 4 : 8); i++) if (g.up[i]) { const [x, y] = centre(i); for (const pl of [[-56, 0, 56], [-100, -56, 0, 56, 100], [-104, -80, -56, -30, 0, 30, 56, 80, 104]][lvl]) for (const k of lvl > 1 ? [-10, 0, 10] : [0]) o.push([pl, Yard.turnTo(pl, y0, x + k, y), lvl ? .8 : .66]); } return o; },
    rate(g, s, sim) { let v = Math.random(); sim.fall.forEach((t, i) => { if (t) v += (i < 4 ? 0 : 1) === s ? -14 : 10; }); return v; },
    hint: () => 'Roll between your own castles.', pips: (S, g, i) => ({ n: 4, on: g.sc[i], note: '' }), unit: 'Castles left',
  });
  { const start = D.start; D.start = S => { const g = start(S); g.sc = [4, 4]; return g; }; }
  D.mid = (S, g) => (S.opt.d > 1 ? `Round ${g.r}, ${g.w[0]}–${g.w[1]}` : 'Keep one standing'); D.look = { hits: 1, after: 40, len: 170 }; D.hear = (e, x) => { const [k, v, , , i, j] = e; if (k === 'b') Tune.hit(i, j, v, x); else if (k === 'c') Tune.bump(v, x); else if (k === 'k') [0, 1, 2].forEach(n => setTimeout(() => Tune.hit(i, n, 90 + n * 40, x), 60 + n * 55)); };

  if (Desk.ok) D.desk = Yard.desk(140, 212, { pitch: .8 });
  D.scene = root => {
    const mat = Yard.ground(root, { seed: 21, marks(c) { for (const k of [-1, 1]) { Yard.flour(c, c => { c.moveTo(-112, k * LINE); c.lineTo(112, k * LINE); }, 2.6, { seed: k + 3 }); X.forEach((x, i) => { Yard.flour(c, c => c.arc(x, k * CY, 21, 0, 6.3), 1.9, { seed: i + 3 }); for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4; Yard.flour(c, c => c.arc(x + Math.cos(a) * 26.5, k * CY + Math.sin(a) * 26.5, .9, 0, 6.3), 1.6, { seed: j }); } }); } Yard.groove(c, c => { c.moveTo(-112, 0); c.bezierCurveTo(-40, 5, 40, -5, 112, 0); }, 2.6); } }); Yard.ridge(root, RIM, { mat }); return Yard.kit();
  };
  D.reset = kit => { kit.at = {}; kit.gone = {}; };
  D.paint = c => {
    const { g, kit, sim, sg, am } = c; Desk.clear(); const col = (i, k) => (i < 4 ? ['#ff6d78', '#ff9b8e', '#e8485c', '#ffd34a'] : ['#2fd0bd', '#6fe0c4', '#1ba594', '#ffd34a'])[k];
    for (let i = 0; i < 8; i++) { const [cx, cy] = centre(i), k = up(i), here = sim ? sim.b[i * 4].on : g.up[i]; if (here) kit.gone[i] = 0; else continue; for (let j = 0; j < 4; j++) { const id = i * 4 + j, o = sim?.b[id], t = sim?.fall[i]; if (j < 3) Yard.show(c, id, (o ? o.x : cx + BASE[j][0] * k) * sg, (o ? o.y : cy + BASE[j][1] * k) * sg, R, col(i, j), { b: o, hard: !sim }); else if (o?.on) Yard.show(c, id, o.x * sg, o.y * sg, R, col(i, 3), { b: o }); else { const f = t ? Math.min(1, (sim.t - t) / .13) : 0; Yard.show(c, id, cx * sg, cy * sg, R, col(i, 3), { up: (TOP - R) * (1 - f * f), hard: true, kind: 2 }); } } }
    const o = sim?.b[32], s = sim ? g.sh.s : g.t; if (o) Yard.show(c, 32, o.x * sg, o.y * sg, RS, COLORS[s], { b: o }); else if (g.sub !== 'over') { Yard.show(c, 32, am[0] * sg, (g.t ? -LINE : LINE) * sg, RS, COLORS[s], { hard: kit.own === g.n }); kit.own = kit.at[32].t ? -1 : g.n; }
  };
}
