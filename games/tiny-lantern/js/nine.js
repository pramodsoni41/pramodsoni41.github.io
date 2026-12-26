'use strict';
// Nine pits: every pit holds one marble. Fill three in a row before the other player does.
{
  const R = 7, GAP = 58, TOP = -122, PITS = Array.from({ length: 9 }, (_, i) => [(i % 3 - 1) * GAP, TOP + Math.floor(i / 3) * GAP, 15.5, 10]), W = 116, H = 188, LINE = 152, N = 9, { r3 } = U, RIM = Yard.round(W, H, 40), SEG = Yard.walls(RIM.map(([x, y]) => [x * (1 - 5 / W), y * (1 - 5 / H)]), .42);
  const ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], line = (c, s) => ROWS.find(l => l.every(i => c[i] === s));
  // Full pits are level ground with the top of a marble poking out.
  const world = c => { const free = PITS.filter((_, i) => c[i] < 0); return Yard.world({ r: R, mu: 185, drag: 4, pits: free, pins: PITS.filter((_, i) => c[i] >= 0).map(p => [p[0], p[1], 4, .4]), segs: SEG }); }, where = o => (o.on && !o.m && o.in !== undefined ? PITS.findIndex(p => Math.hypot(p[0] - o.x, p[1] - o.y) < 1) : -1);
  const D = Shots({
    id: 'nine', title: 'Nine pits', line: 'Fill three pits in a row', min: 2, max: 2, R, place: 88, tail: .6, PITS, line,
    opts: [Yard.LVL, { k: 'd', label: 'Win', v: [[1, '1 round'], [2, '2 rounds']], d: 1 }],
    how: ['Slide along the white line, then pull back and let go.', 'A gentle marble drops into the first pit on its way. A quicker one runs over it to the next.', 'Each pit holds one marble, and it stays there.', 'Get three of yours in a line, across, down or slanting, to win.', 'You have nine marbles each. If nobody makes a line, whoever filled more pits wins.'],
    miss: [[.06, .10], [.028, .055], [.009, .02]], speed: Yard.speed, from: (g, s, pl) => [pl, LINE], idle: () => [0, -Math.PI / 2, 0],
    deal(S, g) { g.t = S.no % 2; g.w = [0, 0]; g.r = 0; D.lay(g); }, lay(g) { g.c = Array(9).fill(-1); g.u = [0, 0]; g.sc = g.w.slice(); g.line = null; g.r++; },
    sim: (g, sh) => new Sim(world(g.c), [[sh.x, sh.y]]).kick(0, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, i = where(sim.b[0]); g.u[s]++; if (i >= 0) g.c[i] = s; const l = i >= 0 && line(g.c, s), full = g.c.every(v => v >= 0) || g.u[0] >= N && g.u[1] >= N; g.msg = '';
      if (l || full) { const n = [0, 1].map(k => g.c.filter(v => v === k).length), w = l ? s : n[0] === n[1] ? -1 : n[0] > n[1] ? 0 : 1; g.line = l || null; if (w >= 0) g.w[w]++; g.sc = g.w.slice(); g.msg = l ? 'Three in a row!' : w < 0 ? 'Even. Nobody takes this round.' : `${seatName(S, w)} filled more pits.`; g.lw = w; g.sub = 'over'; g.rl = 2.4; } else g.t = 1 - s;
    },
    next(S, g) { if (Math.max(...g.w) >= S.opt.d || g.r > 5 || S.opt.d === 1) return winner(S, g); g.t = (S.no + g.r) % 2; D.lay(g); },
    plans(g, s, lvl) { const o = [], f = PITS.map((_, i) => i).filter(i => g.c[i] < 0); for (const i of f) for (const pl of [[0], [-60, 0, 60], [-84, -58, -28, 0, 28, 58, 84]][lvl]) { const [x, y] = PITS[i], d = Math.hypot(x - pl, LINE - y), a = Yard.turnTo(pl, LINE, x, y); for (const v of [[90], [60, 130], [40, 90, 140]][lvl]) o.push([pl, a, Yard.reach(d, v, 185)]); } return o; },
    rate(g, s, sim) { const i = where(sim.b[0]); if (i < 0) return -20; const c = g.c.slice(); c[i] = s; if (line(c, s)) return 200; let v = 0; const o = g.c.slice(); o[i] = 1 - s; if (line(o, 1 - s)) v += 90; for (const l of ROWS) { const a = l.filter(k => c[k] === s).length, b = l.filter(k => c[k] === 1 - s).length; if (l.includes(i)) v += b ? a > 1 ? 0 : 3 : a * a * 4; } return v + Math.random() * 2; },
    hint: (S, g) => (g.u[0] + g.u[1] < 2 ? 'Roll into any empty pit. Softer for the near ones.' : 'Fill three pits in a row, or block.'), pips: (S, g, i) => ({ n: N, on: N - g.u[i], note: '' }), unit: 'Rounds', num: (S, g, i) => (S.opt.d > 1 ? g.w[i] : g.c.filter(v => v === i).length),
  });
  D.mid = (S, g) => (S.opt.d > 1 ? `Round ${g.r}` : 'Three in a row'); D.look = { hits: 1, after: 40, len: 110 };

  if (Desk.ok) D.desk = Yard.desk(130, 206);
  D.scene = root => {
    const mat = Yard.ground(root, { pits: PITS, seed: 8, marks(c) { Yard.flour(c, c => { c.moveTo(-96, LINE); c.lineTo(96, LINE); }, 2.8); const a = GAP * 1.5; for (const k of [-1, 1]) { Yard.flour(c, c => { c.moveTo(k * GAP / 2, TOP - GAP / 2 - 4); c.lineTo(k * GAP / 2, TOP + GAP * 2.5 + 4); }, 2.2, { seed: k + 4 }); Yard.flour(c, c => { c.moveTo(-a - 4, TOP + GAP + k * GAP / 2); c.lineTo(a + 4, TOP + GAP + k * GAP / 2); }, 2.2, { seed: k + 9 }); } for (const x of [-1, 1]) for (const y of [0, 1]) { const X = x * (a + 10), Y = TOP - GAP / 2 - 4 + y * (GAP * 3 + 8); for (let k = 0; k < 6; k++) Yard.flour(c, c => c.ellipse(X + Math.cos(k * 1.047) * 6, Y + Math.sin(k * 1.047) * 6, 4.4, 2, k * 1.047, 0, 6.3), 1.1, { seed: k }); } } });
    Yard.ridge(root, RIM, { mat }); return Yard.kit({ lit: PITS.map(([x, y, r]) => { const m = Yard.halo(root, r + 1, '#ffd98a', 2.4); m.position.set(x, 1.1, y); return m; }) });
  };
  D.reset = kit => { kit.at = {}; };
  D.paint = c => {
    const { g, kit, sim, am } = c; Desk.clear(); kit.lit.forEach((m, i) => { m.visible = !sim && !!g.line?.includes(i); }); g.c.forEach((s, i) => { if (s >= 0) Yard.show(c, i, PITS[i][0], PITS[i][1], R, COLORS[s], { up: -6.5, hard: true }); });
    const o = sim?.b[0], mover = sim ? g.sh.s : g.t; for (let s = 0; s < 2; s++) { const id = 10 + s, turn = s === mover && g.sub !== 'over'; if (o && s === mover) { if (o.on) Yard.show(c, id, o.x, o.y, R, COLORS[s], { b: o, up: Yard.dip(PITS.filter((_, i) => g.c[i] < 0 || g.sub !== 'roll' && where(o) === i), o.x, o.y) }); kit.sunk = where(o) >= 0; kit.last = s; continue; } if (kit.sunk && kit.last === s) { delete kit.at[id]; kit.sunk = false; } if (turn && !sim) Yard.show(c, id, am[0], LINE, R, COLORS[s], { hard: kit.own === g.n && !kit.at[id]?.t }); else Yard.show(c, id, s ? 74 : -74, 176, R, COLORS[s]); } kit.own = kit.at[10 + g.t]?.t ? -1 : g.n;
  };
}
