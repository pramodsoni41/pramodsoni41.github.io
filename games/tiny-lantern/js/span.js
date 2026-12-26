'use strict';
// Hand span: bounce off the mud wall and stop within a hand's reach of a marble to take it.
{
  const R = 7, REACH = 33, WY = -158, LINE = 162, W = 134, H = 200, MAX = 12, NEAR = 124, { r3 } = U, IN = W - 5, RIM = [[-W, WY + 2], ...Yard.round(W, H, 40).filter(p => p[1] > 40).reverse(), [W, WY + 2]], SEG = [...Yard.walls([[-IN, WY - 20], ...Yard.round(IN, H - 6, 36).filter(p => p[1] > 40).reverse(), [IN, WY - 20]], .35, true)];
  const WORLD = Yard.world({ segs: SEG, e: .8, then(sim, o) { if (o.y < WY + o.r) { o.y = WY + o.r; if (o.vy < 0) { sim.ev.push(['w', -o.vy, o.x, o.y, o.i, -1]); o.vy *= -.70; o.vx *= .92; if (o.i === sim.shot) sim.wall = sim.wall || 1; } } } });
  const kissed = sim => sim.hits.some(h => h[0] === sim.shot || h[1] === sim.shot), shot = sim => sim.b[sim.shot];
  // Marbles in reach of the rolled one when everything has stopped; touching any on the way in spoils it.
  const near = sim => { const p = shot(sim); return sim.wall && !sim.early ? sim.b.filter(o => o !== p && Math.hypot(o.x - p.x, o.y - p.y) <= REACH + .01) : []; };
  class Span extends Sim { pair(a, b) { const n = this.hits.length; super.pair(a, b); if (this.hits.length > n && !this.wall && (a.i === this.shot || b.i === this.shot)) this.early = 1; } }
  const D = Shots({
    id: 'span', title: 'Hand span', line: 'Off the wall, then stop close by', min: 2, max: 2, R, place: 100, tail: .9, REACH, near,
    opts: [Yard.LVL, { k: 'd', label: 'Play to', v: [[7, '7'], [12, '12']], d: 7 }],
    how: ['Bounce your marble off the painted wall and let it roll back.', 'If it stops inside the circle round another marble, a hand’s span away, that marble is yours.', 'Stop within reach of two or three and you take them all.', 'You must touch the wall before you touch a marble.', 'If you reach nothing, your own marble stays in the yard for someone to win later.'],
    miss: [[.09, .09], [.045, .045], [.015, .018]], speed: p => 160 + 560 * Math.pow(p, 1.1), from: (g, s, pl) => [pl, LINE], idle: () => [0, -Math.PI / 2, 0],
    deal(S, g) { g.t = S.no % 2; g.got = [[], []]; g.b = []; g.dry = 0; D.fill(g, 6); },
    // Marbles that rolled back to the start line are nudged up the yard, clear of each other.
    tidy(g) { for (const p of g.b) if (p[1] > NEAR) { p[1] = NEAR; for (let k = 1; k < 30 && g.b.some(q => q !== p && Math.hypot(q[0] - p[0], q[1] - p[1]) < R * 2 + 1); k++) p[0] = r3(U.clamp(p[0] + (k % 2 ? k : -k) * 5, -112, 112)); } },
    fill(g, n) { const used = new Set([...g.b.map(p => p[2]), ...g.got[0].slice(-9), ...g.got[1].slice(-9)]), free = Array.from({ length: 34 }, (_, i) => i).filter(i => !used.has(i)); for (let k = 0; g.b.length < n && k < 400; k++) { const x = (Math.random() - .5) * 200, y = -96 + Math.random() * 190; if (g.b.every(p => Math.hypot(p[0] - x, p[1] - y) > 46)) g.b.push([r3(x), r3(y), free.shift()]); } },
    sim: (g, sh) => new Span(WORLD, [...g.b, [sh.x, sh.y, -1]]).kick(g.b.length, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, l = near(sim).map(o => o.meta[2]), p = shot(sim), used = new Set([...g.b.map(q => q[2]), ...g.got[0].slice(-9), ...g.got[1].slice(-9)]); g.b = sim.b.filter(o => o !== p && !l.includes(o.meta[2])).map(o => [r3(o.x), r3(o.y), o.meta[2]]); g.got[s].push(...l); g.sc[s] += l.length; g.join = -1;
      g.dry = l.length ? 0 : g.dry + 1; if (!l.length && g.b.length < MAX && Math.abs(p.x) < W && p.y < H) { g.join = Array.from({ length: 34 }, (_, k) => k).find(k => !used.has(k)); g.b.push([r3(p.x), r3(p.y), g.join]); }
      g.msg = l.length > 1 ? `${l.length} within reach!` : l.length ? 'Within a hand’s span!' : sim.early ? 'It touched a marble before the wall.' : !sim.wall ? 'It never reached the wall.' : 'Out of reach. It stays in the yard.'; if (g.sc[s] >= S.opt.d) { g.win = s; g.sub = 'over'; g.rl = 1.8; return; } g.t = 1 - s; if (g.dry > 9) { g.dry = 0; g.b = []; g.join = -1; g.msg = 'The yard is swept, and six new marbles go down.'; D.fill(g, 6); } else { D.tidy(g); if (g.b.length < 4) D.fill(g, 5); }
    },
    next(S) { S.ph = 'end'; },
    plans(g, s, lvl) { const o = []; for (const pl of [[-50, 0, 50], [-80, -40, 0, 40, 80], [-100, -66, -33, 0, 33, 66, 100]][lvl]) for (let i = lvl ? 0 : 1; i < g.b.length; i++) { const [x, y] = g.b[i], my = WY + R, k = (LINE - my) / ((LINE - my) + (y - my)), wx = pl + (x - pl) * k; for (const d of lvl > 1 ? [-16, 0, 16] : [0]) for (const q of [[0], [0, .06], [-.05, 0, .05, .1]][lvl]) { const back = y - my, v1 = Math.sqrt(2 * 170 * Math.max(6, back + 4)) / .7, v0 = Math.sqrt(v1 * v1 + 2 * 170 * (LINE - my)); o.push([pl, Yard.turnTo(pl, LINE, wx + d, my), U.clamp(Math.pow(Math.max(0, v0 - 160) / 560, 1 / 1.1) + q, .05, 1)]); } } return o; },
    rate(g, s, sim) { const l = near(sim), p = shot(sim); if (l.length) return l.length * 10 - Math.min(...l.map(o => Math.hypot(o.x - p.x, o.y - p.y))) * .12; let m = 999; for (const o of sim.b) if (o !== p) m = Math.min(m, Math.hypot(o.x - p.x, o.y - p.y)); return -m * .02 - (sim.early ? 3 : 0); },
    hint: () => 'Bounce off the wall and stop inside a circle.', pips: () => ({ n: 0, on: 0, note: '' }), unit: 'Marbles',
  });
  D.mid = (S) => `First to ${S.opt.d}`; D.look = { hits: 1, after: 64, len: 480 }; D.hear = (e, x) => { const [k, v, , , i, j] = e; if (k === 'b') Tune.hit(i, j, v, x); else if (k === 'c') Tune.bump(v, x); else if (k === 'w') Tune.bump(v * 1.5, x); };

  if (Desk.ok) D.desk = Yard.desk(146, 208, { pitch: .8 });
  D.scene = root => {
    const { T, put } = Desk, mat = Yard.ground(root, { seed: 25, marks(c) { Yard.flour(c, c => { c.moveTo(-108, LINE); c.lineTo(108, LINE); }, 2.8); } }); Yard.ridge(root, RIM, { mat, open: 1 });
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 176; const c = cv.getContext('2d'), q = U.rng(4); c.fillStyle = '#b9713f'; c.fillRect(0, 0, 1024, 176); for (let i = 0; i < 300; i++) { c.fillStyle = q() < .5 ? '#8f522b22' : '#e0a06a22'; c.beginPath(); c.ellipse(q() * 1024, q() * 176, 14 + q() * 50, 5 + q() * 12, 0, 0, 7); c.fill(); } c.strokeStyle = c.fillStyle = '#f8ecd4'; c.lineWidth = 5; c.lineCap = 'round'; for (let x = 32; x < 1024; x += 64) { c.beginPath(); c.moveTo(x - 32, 150); c.quadraticCurveTo(x, 96, x + 32, 150); c.stroke(); for (let k = -2; k < 3; k++) { c.beginPath(); c.moveTo(x, 90); c.lineTo(x + k * 13, 44 + Math.abs(k) * 9); c.stroke(); c.beginPath(); c.arc(x + k * 14.5, 36 + Math.abs(k) * 9, 4.4, 0, 7); c.fill(); } } c.beginPath(); c.moveTo(0, 14); c.lineTo(1024, 14); c.stroke();
    const face = Desk.std({ map: Desk.picture(cv), roughness: 1 }), w = put(root, G3.rbox(W * 2 + 26, 48, 26, 5), Yard.earth(), 0, 22, WY - 13); void w; put(root, new T.PlaneGeometry(W * 2 + 12, 40), face, 0, 23, WY + .25, 2); Desk.w.ao(0, WY - 13, W * 2 + 26, 26, 9, .6, root);
    return Yard.kit({ ring: Array.from({ length: MAX + 1 }, () => { const m = Yard.halo(root, REACH - 1.6, '#fff2d8', 1.6); m.material.opacity = .34; m.position.y = .7; return m; }) });
  };
  D.reset = kit => { kit.at = {}; };
  D.paint = c => {
    const { g, kit, sim, am } = c; Desk.clear(); const ps = sim ? sim.b.slice(0, -1).map(o => [o.x, o.y, o.meta[2], o]) : g.b; kit.ring.forEach((m, i) => { const p = ps[i]; m.visible = !!p; if (p) { m.position.x = p[0]; m.position.z = p[1]; } });
    for (const [x, y, id, o] of ps) { if (!o && !kit.at[id] && id === g.join && kit.end) kit.at[id] = { x: kit.end[0], y: R, z: kit.end[1] }; Yard.show(c, id, x, y, R, Yard.HUE[id % 13], { b: o }); }
    g.got.forEach((l, s) => l.slice(-9).forEach((id, i) => { if (!ps.some(p => p[2] === id)) Yard.show(c, id, (s ? 1 : -1) * 149, 132 - (i % 9) * 16.5, R, Yard.HUE[id % 13]); }));
    const o = sim && shot(sim), s = sim ? g.sh.s : g.t; if (o) { kit.end = [o.x, o.y]; Yard.show(c, 35, o.x, o.y, R + .6, COLORS[s], { b: o }); } else if (g.sub !== 'over') { if (kit.who !== g.n) { kit.who = g.n; if (g.join >= 0) delete kit.at[35]; } Yard.show(c, 35, am[0], LINE, R + .6, COLORS[s], { hard: kit.own === g.n }); kit.own = kit.at[35].t ? -1 : g.n; }
  };
}
