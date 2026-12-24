'use strict';
// Kho Kho: one chaser runs, the rest squat along the lane facing alternate ways. A tap and a "Kho!" swaps the runner.
{
  const { on, dist, side, star, fx, say, nm, move, go, push, make } = Desi, W = 960, H = 500, L = H / 2, P0 = 90, P1 = W - 90, DREAM = 20;
  const slotX = (g, i) => P0 + (P1 - P0) * (i + 1) / side(g, g.ch).length, face = i => (i % 2 ? 1 : -1), half = e => (e.y < L ? -1 : 1), inLane = x => x > P0 && x < P1;
  function seat(g) { side(g, g.ch).forEach((e, i) => { e.k = 0; e.d = 0; if (i === 0) { e.s = 0; e.x = P0 - 40; e.y = L - 30; star(g, e.id); } else { e.s = 1; e.k = i; e.x = slotX(g, i - 1); e.y = L; e.a = face(i - 1) * Math.PI / 2; } }); }
  const size = g => Math.min(3, Math.ceil(side(g, 1 - g.ch).length / 2));
  function batch(g) { const l = side(g, 1 - g.ch), n = size(g), c = g.pl[g.star]; for (const e of l) { e.s = 2; e.k = 0; } for (let i = 0; i < n; i++) { const e = l[(g.bn + i) % l.length], far = c && c.x > W / 2 ? 170 : W - 170; e.s = 0; e.d = 0; e.cd = 0; e.x = far + (i - 1) * 60; e.y = i % 2 ? 80 : H - 80; } g.bn = (g.bn + n) % l.length; g.im = 1; g.dr = 0; }
  const bench = (g, e) => [W / 2 + (side(g, e.id % 2).indexOf(e) - 2.5) * 44, -42];
  // Sitters the chaser may tap: close by, and facing away from the chaser's side.
  const ready = (g, e) => g.pl.filter(x => x.s === 1 && x.id % 2 === g.ch && face(x.k - 1) === -half(e) && dist(x, e) < 54).sort((a, b) => dist(a, e) - dist(b, e))[0];
  function kho(g, e, x) { const k = x.k, f = face(k - 1); x.s = 0; x.k = 0; x.y = L + f * 20; x.a = f * Math.PI / 2; x.vx = x.vy = 0; x.cd = .25; e.s = 1; e.k = k; e.d = 0; e.x = slotX(g, k - 1); e.y = L; e.a = f * Math.PI / 2; e.vx = e.vy = e.m = 0; fx(g, 'o', x.x, L, e.id, x.id); star(g, x.id); }
  function turn(S, g) { seat(g); batch(g); g.sub = 'gap'; g.tm = 3; g.tt = S.opt.secs; g.nb = 0; say(g, `${Desi.TEAM[g.ch]} chase, ${Desi.TEAM[1 - g.ch]} run`, 2.8); }
  const D = {
    W, H, L, P0, P1, slotX, face, ready, bench, half, DREAM,
    info: {
      id: 'khokho', title: 'Kho Kho',
      how: ['Chasers: run down the runners and touch them. Each one out is a point.', 'The chaser cannot cross the middle lane or turn back until they round a pole.', 'So give a Kho: press Space or click behind a teammate who faces the other way, and they take over the chase.', 'Runners: slip between the squatting players, where the chaser cannot follow. Space or a click is a quick dodge.', 'A group of runners that lasts 20 seconds scores a Dream Run point, and another every 20 seconds.', 'Move with W A S D or the arrow keys. On a phone, drag to run and tap the big button.'],
      opts: [{ k: 'secs', label: 'Each chase', v: [[45, '45 sec'], [60, '60 sec'], [90, '90 sec']], d: 60 }, { k: 'inn', label: 'Chases per team', v: [[1, '1'], [2, '2'], [3, '3']], d: 2 }, { k: 'fill', label: 'Team size', v: [[8, '4 a side'], [10, '5 a side'], [12, '6 a side']], d: 12 }], demoN: 12,
    },
    live: g => g.sub === 'run',
    begin(S, g) { Object.assign(g, { ch: Math.random() < .5 ? 0 : 1, bn: 0, no: 0, tt: S.opt.secs, im: 0, dr: 0, nb: 0 }); turn(S, g); for (const e of g.pl) if (e.s === 2) [e.x, e.y] = bench(g, e); },
    speed: (g, e) => (e.id === g.star ? 206 : e.s === 2 ? 190 : 192), dash: (g, e) => (e.id === g.star ? 400 : 390),
    clamp(g, e, x0, y0) {
      if (e.s === 2) return; e.x = U.clamp(e.x, 12, W - 12); e.y = U.clamp(e.y, 12, H - 12);
      if (e.id === g.star) {
        if (inLane(e.x)) { if (!e.k && inLane(x0) && Math.abs(e.vx) > 70) e.k = e.vx > 0 ? 1 : 2; if (e.k && (e.x - x0) * (e.k === 1 ? 1 : -1) < 0) { e.x = x0; e.vx = 0; } const s = y0 < L ? -1 : 1; if ((e.y - L) * s < 17) { e.y = L + s * 17; if (e.vy * s < 0) e.vy = 0; } } else e.k = 0;
      } else for (const x of g.pl) if (x.s === 1) push(e, x.x, x.y, 23);
      push(e, P0, L, 15); push(e, P1, L, 15);
    },
    sim(S, g, dt, I) {
      for (const e of g.pl) if (e.s === 2) { const [x, y] = bench(g, e), n = go(e, x, y); move(D, g, e, n.x, n.y, dt); if (!n.x && !n.y) e.a = Math.PI / 2; }
      if (g.sub === 'gap') { g.tm -= dt; if (g.tm <= 0) { if (g.no >= S.opt.inn * 2) { S.ph = 'end'; fx(g, 'e'); return; } g.sub = 'run'; fx(g, 'g', W / 2, L, g.ch); } return; }
      g.tt -= dt; g.im = Math.max(0, g.im - dt); g.tl = g.tt; const c = g.pl[g.star], n = I[c.id];
      if (n.p && c.cd <= 0) { const x = ready(g, c); if (x) { kho(g, c, x); say(g, 'Kho!', .7); return; } c.d = .17; c.cd = .95; if (Math.hypot(n.x, n.y) > .2) c.a = Math.atan2(n.y, n.x); fx(g, 'l', c.x, c.y, c.id); }
      move(D, g, c, n.x, n.y, dt); const run = side(g, 1 - g.ch).filter(e => e.s === 0);
      for (const e of run) {
        const m = I[e.id]; if (m.p && e.cd <= 0) { e.d = .17; e.cd = 1.8; if (Math.hypot(m.x, m.y) > .2) e.a = Math.atan2(m.y, m.x); fx(g, 'l', e.x, e.y, e.id); } move(D, g, e, m.x, m.y, dt);
        if (g.im <= 0 && dist(e, c) < (c.d > 0 ? 33 : 27)) { e.s = 2; g.sc[g.ch]++; c.pt++; fx(g, 'x', e.x, e.y, c.id, e.id); say(g, `${nm(S, e.id)} is out!`, 1.6); }
      }
      const left = run.filter(e => e.s === 0).length; if (left) { g.dr += dt; if (g.dr >= DREAM) { g.dr -= DREAM; g.sc[1 - g.ch]++; for (const e of run) if (e.s === 0) e.pt++; say(g, `Dream Run! A point for ${Desi.TEAM[1 - g.ch]}`); fx(g, 'w', W / 2, L, 1 - g.ch); } } else { g.nb += dt; if (g.nb > 1.1) { g.nb = 0; batch(g); } }
      if (g.tt <= 0) { fx(g, 'e'); g.no++; if (g.no >= S.opt.inn * 2) { g.sub = 'gap'; g.tm = 1.2; return; } g.ch = 1 - g.ch; g.bn = 0; turn(S, g); }
    },
    bot(S, g, e, dt, b) {
      if (e.id === g.star) {
        const run = side(g, 1 - g.ch).filter(x => x.s === 0); if (!run.length) return go(e, W / 2, e.y); if (b.st !== g.fi && (b.last !== g.star || !b.r)) { b.last = g.star; b.r = .12 + Math.random() * .22; } b.r = Math.max(0, (b.r || 0) - dt); const h = half(e), cost = x => dist(x, e) + (half(x) !== h ? 45 : 0) + (e.k && (x.x - e.x) * (e.k === 1 ? 1 : -1) < -10 ? 90 : 0), c = run.sort((p, q) => cost(p) - cost(q))[0];
        const wrong = half(c) !== h && inLane(c.x), behind = e.k && (c.x - e.x) * (e.k === 1 ? 1 : -1) < -14, x = ready(g, e);
        if (x && b.r <= 0 && (wrong || behind) && !(e.k && (c.x - e.x) * (e.k === 1 ? 1 : -1) > 150)) { b.r = 0; return { x: 0, y: 0, p: Math.random() < dt * 14 ? 1 : 0 }; }
        const tx = c.x + c.vx * .18, ty = c.y + c.vy * .18; if (wrong || behind) { const s = e.k ? (e.k === 1 ? 1 : -1) : Math.sign(tx - e.x) || 1; return { x: s, y: U.clamp((L + h * 30 - e.y) / 40, -1, 1) * .8, p: 0 }; }
        return { ...go(e, tx, ty, 1), p: dist(c, e) < 62 && e.cd <= 0 && Math.random() < dt * 4 ? 1 : 0 };
      }
      b.t = (b.t || 0) - dt; const c = g.pl[g.star], h = half(c);
      if (b.t <= 0) {
        b.t = .13 + Math.random() * .1; let best = -1e9; for (let i = 0; i < 17; i++) {
          const a = i / 16 * Math.PI * 2, q = i === 16 ? 0 : 1, x = e.x + Math.cos(a) * 74 * q, y = e.y + Math.sin(a) * 74 * q; let v = 0; if (x < 20 || x > W - 20 || y < 20 || y > H - 20) v -= 200; const same = (y < L ? -1 : 1) === h || !inLane(c.x), back = c.k && (x - c.x) * (c.k === 1 ? 1 : -1) < -20; v += Math.min(230, Math.hypot(x - c.x, y - c.y)) * (same ? back ? .5 : 1 : .35) + (same ? back ? 95 : 0 : 165);
          for (const s of g.pl) if (s.s === 1) { const d = Math.hypot(x - s.x, y - s.y); if (d < 26) v -= 60; if (face(s.k - 1) === (y < L ? -1 : 1) && d < 105 && Math.abs(c.x - s.x) < 130) v -= (105 - d) * .75; } v -= Math.hypot(x - W / 2, (y - L) * 1.2) * .06; v += Math.random() * 16; if (v > best) { best = v; b.m = [Math.cos(a) * q, Math.sin(a) * q]; }
        }
      }
      return { x: b.m[0], y: b.m[1], p: e.cd <= 0 && half(e) === h && dist(c, e) < 62 && Math.random() < dt * 5 ? 1 : 0 };
    },
    pack: g => [g.ch, g.bn, g.no, +g.tt.toFixed(1), +g.im.toFixed(1), +g.dr.toFixed(1), +g.nb.toFixed(1)], unpack: z => ({ ch: z[0], bn: z[1], no: z[2], tt: z[3], im: z[4], dr: z[5], nb: z[6] }),
  };
  Arcade.games.khokho = make(D);
}
