'use strict';
// Sky marble: hold your marble high over the ring and let go. The hand sways a little, so wait for the moment.
{
  const RR = 88, R = 7.2, RS = 9.5, HT = 118, FALL = .34, HIT = 520, { r3, clamp } = U;
  const WORLD = Yard.world({ r: R, e: .86, mu: 165 });
  // The marble falls straight down. Whatever it lands against is pushed aside, hardest when caught on the shoulder.
  class Drop extends Sim {
    constructor(b, x, y) { super(WORLD, b); this.px = x; this.py = y; this.shot = -1; this.top = 0; }
    step() {
      if (this.done) return; if (this.t < FALL) { this.t += this.dt; if (this.t >= FALL) this.land(); return; } super.step();
    }
    land() { const l = []; for (const o of this.b) { const dx = o.x - this.px, dy = o.y - this.py, d = Math.sqrt(dx * dx + dy * dy); if (d < R + RS) l.push([o, dx, dy, d]); } for (const [o, dx, dy, d] of l) { const h = d / (R + RS), v = HIT * h * Math.sqrt(1 - h * h) / Math.sqrt(l.length); this.top++; if (d > .3) { o.vx = dx / d * v; o.vy = dy / d * v; o.m = true; } this.ev.push(['b', 200 + v, o.x, o.y, o.i, o.i + 3]); } if (!l.length) this.ev.push(['c', 150, this.px, this.py, 0, -1]); this.b.forEach(o => { if (o.m) o.m = true; }); if (!this.b.some(o => o.m)) this.done = true; }
  }
  const out = o => Math.hypot(o.x, o.y) > RR + 1, spots = q => { const o = [[0, 0]]; for (let i = 0; i < 6; i++) o.push([Math.cos(i * 1.0472 + .3) * 24, Math.sin(i * 1.0472 + .3) * 24]); for (let i = 0; i < 6; i++) o.push([Math.cos(i * 1.0472 + .82) * 47, Math.sin(i * 1.0472 + .82) * 47]); return o.map(([x, y], i) => [r3(x + (q() - .5) * 7), r3(y + (q() - .5) * 7), i]); };
  const hand = { x: 0, y: 40, n: -1 }, sway = now => [Math.sin(now / 610) * 6.5 + Math.sin(now / 371 + 1) * 2.2, Math.cos(now / 743) * 5.5 + Math.sin(now / 433) * 2.4], held = now => { const [a, b] = sway(now), x = hand.x + a, y = hand.y + b, l = Math.hypot(x, y), k = Math.min(1, RR / (l || 1)); return [x * k, y * k]; }, code = ([x, y]) => [0, Math.atan2(y, x), clamp(Math.hypot(x, y) / RR, .021, 1)];
  const D = Shots({
    id: 'sky', title: 'Sky marble', line: 'Let it fall, and scatter the ring', min: 2, max: 2, R: RS, free: null, tail: 1, RR,
    opts: [Yard.LVL], how: ['Hold your marble high above the ring. Press and slide to move your hand.', 'Your hand sways a little. The ring of light on the ground shows where the marble will land.', 'Let go and it drops. Catch a marble on its shoulder to send it flying; right on top only pushes it down.', 'Every marble that leaves the white circle is yours. Win one and you drop again, up to two drops in a turn.', 'Whoever has more than half of the marbles wins.'],
    miss: [[.30, .24], [.14, .12], [.04, .04]], speed: p => p * RR, from: () => [0, 0], idle: () => [0, Math.PI / 2, .45],
    deal(S, g) { g.t = S.no % 2; g.b = spots(Math.random); g.got = [[], []]; g.run = 0; g.goal = 7; }, sim: (g, sh) => new Drop(g.b, sh.dx * sh.v, sh.dy * sh.v),
    after(S, g, sim) { const s = g.t, keep = []; let n = 0; for (const o of sim.b) { if (out(o)) { g.got[s].push(o.meta[2]); n++; } else keep.push([r3(o.x), r3(o.y), o.meta[2]]); } g.b = keep; g.sc = g.got.map(l => l.length); g.run++; const more = n && g.run < 2; g.msg = n > 1 ? `${n} marbles out!` : n ? more ? 'One out. Drop again.' : 'One out.' : !sim.top ? 'It landed on bare earth.' : ''; if (g.sc[s] >= g.goal) { g.win = s; g.sub = 'over'; g.rl = 1.8; } else if (!more) { g.t = 1 - s; g.run = 0; } },
    next(S) { S.ph = 'end'; },
    plans(g, s, lvl) { const o = [], n = [3, 8, 16][lvl]; for (const [x, y] of g.b) for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + .4, q = lvl ? [9, 12][i % 2] : 11, X = x - Math.cos(a) * q, Y = y - Math.sin(a) * q; if (Math.hypot(X, Y) < RR - 1) o.push(code([X, Y])); } return o; },
    rate(g, s, sim) { let v = Math.random() * .5; for (const o of sim.b) v += out(o) ? 10 : (o.x * o.x + o.y * o.y) * .00006; return v; },
    hint: (S, g) => (g.n < 2 ? 'Slide to move your hand. Let go to drop.' : 'Aim between two marbles, not right on top.'), pips: (S, g, i) => ({ n: g.goal, on: Math.min(g.goal, g.sc[i]), note: '' }), unit: 'Marbles',
  });
  D.mid = (S, g) => `${U.plural(g.b.length, 'marble')} in the ring`; D.look = null; let now0 = 0;
  // The hand: it follows the finger from wherever it was, and lets go when the finger lifts.
  D.free = c => { now0 = c.now; if (hand.n !== c.g.n) { hand.n = c.g.n; hand.x = 0; hand.y = 40; hand.grab = null; } if (c.kb) { const k = q => (c.keys.has(q) ? 1 : 0), v = 70 * c.dt; hand.x += (k('ArrowRight') - k('ArrowLeft')) * v; hand.y += (k('ArrowDown') - k('ArrowUp')) * v; } const l = Math.hypot(hand.x, hand.y); if (l > RR - 4) { hand.x *= (RR - 4) / l; hand.y *= (RR - 4) / l; } if (c.tip && !hand.grab && !c.kb) { const [, a, p] = c.tip, x = Math.cos(a) * p * RR, y = Math.sin(a) * p * RR, e = 1 - Math.exp(-c.dt * 3); hand.x += (x - hand.x) * e; hand.y += (y - hand.y) * e; } return code(held(c.now)); };
  const drop = c => { if (c.my) c.act({ t: 'shot', n: c.g.n, m: code(held(now0 || c.now)).map(U.r6) }); };
  D.drag = (c, how, x, y, ex, ey) => { if (!c.my) { hand.grab = null; return; } if (how === 'down') hand.grab = { x: hand.x - x, y: hand.y - y, far: false }; else if (hand.grab && how === 'move') { if (Math.hypot(ex, ey) > 7) hand.grab.far = true; if (hand.grab.far) { hand.x = hand.grab.x + x; hand.y = hand.grab.y + y; } } else { const g = hand.grab; hand.grab = null; if (how === 'up' && g) drop(c); } };
  D.key = (c, code) => { if (/^Arrow/.test(code)) return true; if (code === 'Space' || code === 'Enter') { drop(c); return true; } if (code === 'KeyB') document.querySelector('#game [data-k=best]')?.click(); return false; };

  if (Desk.ok) D.desk = Yard.desk(150, 160, { box: [[-150, 0, -132], [150, 0, -132], [-150, 0, 132], [150, 0, 132], [0, 130, -60]], pitch: .74, pitchTall: .86, foc: [150, 130, 130] });
  D.scene = root => {
    const { T } = Desk, mat = Yard.ground(root, { seed: 52, marks(c) { Yard.flour(c, c => c.arc(0, 0, RR, 0, 6.3), 3.4); Yard.flour(c, c => c.arc(0, 0, RR + 7, 0, 6.3), 1.5, { seed: 9 }); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, p = (q, b) => [Math.cos(a + b) * q, Math.sin(a + b) * q]; Yard.flour(c, c => { c.moveTo(...p(RR + 12, 0)); c.quadraticCurveTo(...p(RR + 24, -.13), ...p(RR + 34, 0)); c.quadraticCurveTo(...p(RR + 24, .13), ...p(RR + 12, 0)); }, 2, { seed: i }); Yard.flour(c, c => c.arc(...p(RR + 24, .196), 1.1, 0, 6.3), 2.2, { seed: i }); } } }); void mat;
    const spot = Yard.halo(root, RS - 1, '#fff2d8', 2.2), gold = Yard.halo(root, RS + 3, '#ffc24a', 2.6), dots = Array.from({ length: 11 }, () => { const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: new T.Color(2, 1.9, 1.7), transparent: true, opacity: .75 })); m.visible = false; root.add(m); return m; }); return Yard.kit({ spot, gold, dots });
  };
  D.reset = kit => { kit.at = {}; hand.n = -1; };
  D.paint = c => {
    const { g, kit, sim, am, dt, my, tip } = c; Desk.clear(); for (const [x, y, id] of g.b) { const o = sim?.b.find(b => b.meta[2] === id); Yard.show(c, id, o ? o.x : x, o ? o.y : y, R, Yard.HUE[id], { b: o }); } if (sim) for (const o of sim.b) if (!g.b.some(p => p[2] === o.meta[2])) Yard.show(c, o.meta[2], o.x, o.y, R, Yard.HUE[o.meta[2]], { b: o });
    g.got.forEach((l, s) => l.forEach((id, i) => { if (!sim) Yard.show(c, id, (s ? 1 : -1) * 140, 96 - i * 17, R, Yard.HUE[id]); })); const s = sim ? g.sh.s : g.t; let x = 0, y = 0, h = HT, aim = false;
    if (sim) { x = sim.px; y = sim.py; const t = sim.t; if (t < FALL) h = RS + (HT - RS) * (1 - (t / FALL) ** 2) + (sim.top ? 8 : 0) * (t / FALL); else { const u = t - FALL; h = RS + (sim.top ? 8 * Math.exp(-u * 5) : 0) + Math.abs(Math.sin(u * 7)) * 20 * Math.exp(-u * 3.4); } } else { aim = g.sub === 'aim' && c.S.ph === 'play'; x = Math.cos(am[1]) * am[2] * RR; y = Math.sin(am[1]) * am[2] * RR; }
    kit.h = sim || kit.h === undefined ? h : kit.h + (h - kit.h) * (1 - Math.exp(-dt * 5)); if (sim || !kit.p) kit.p = [x, y]; else { const e = my ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 9); kit.p = [kit.p[0] + (x - kit.p[0]) * e, kit.p[1] + (y - kit.p[1]) * e]; } if (aim || sim || kit.h > 20) Yard.show(c, 20, kit.p[0], kit.p[1], RS, COLORS[s], { up: kit.h - RS, hard: true });
    kit.spot.visible = aim; kit.spot.position.set(kit.p[0], 1.1, kit.p[1]); kit.spot.material.color.copy(Desk.w ? G3.col(COLORS[s]) : 0).multiplyScalar(2.6); kit.gold.visible = !!(my && tip && !sim); if (tip) kit.gold.position.set(Math.cos(tip[1]) * tip[2] * RR, 1.2, Math.sin(tip[1]) * tip[2] * RR); kit.dots.forEach((m, i) => { m.visible = aim; m.position.set(kit.p[0], 5 + i * (kit.h - RS - 8) / 11, kit.p[1]); });
  };
}
