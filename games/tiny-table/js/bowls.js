'use strict';
// Table bowls: roll glass marbles up the green and stop them near the white one.
{
  const R = 9, W = 88, L = 176, HEAD = L - 24, { r3, clamp } = U, edge = [[-W, -L, W, -L], [W, -L, W, L], [W, L, -W, L], [-W, L, -W, -L]].map(s => [...s, .45]);
  const WORLD = { r: R, mu: 62, e: .84, segs: edge, max: 16, dt: 1 / 500 }, far = (b, s) => Math.min(1e9, ...b.filter(q => q[2] === s).map(q => Math.hypot(q[0] - b[0][0], q[1] - b[0][1])));
  // Every marble nearer to the white one than the other side's best counts.
  const tally = b => { const d = [far(b, 0), far(b, 1)]; if (Math.min(...d) > 1e8) return { s: -1, n: 0, d }; const s = d[0] < d[1] ? 0 : 1; return { s, n: b.filter(q => q[2] === s && Math.hypot(q[0] - b[0][0], q[1] - b[0][1]) < d[1 - s]).length, d }; };
  const D = Shots({
    id: 'bowls', title: 'Table bowls', line: 'Roll closest to the white marble', min: 2, max: 2, place: 56, R, WORLD, tally, tail: .8,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'goal', label: 'Play to', v: [[3, '3'], [5, '5'], [9, '9']], d: 5 }],
    how: ['Pull back and let go. The marble rolls a long way on the cloth, so be gentle.', 'Whoever is further from the white marble rolls next, so there is always a chance to answer.', 'You may knock other marbles, and the white one, somewhere better.', 'After four each, every marble closer than the rival\'s best scores a point.'],
    miss: [[.042, .11], [.02, .055], [.008, .022]], speed: p => 60 + 240 * p, from: (g, s, pl) => [pl, HEAD], idle: () => [0, -Math.PI / 2, 0],
    deal(S, g) { g.rd = (g.rd || 0) + 1; g.first = g.first ?? S.no % 2; g.t = g.first; g.b = [[r3((Math.random() - .5) * 104), r3(-134 + Math.random() * 100), -1, 0]]; g.left = [4, 4]; if (g.rd > 1) g.msg = `Round ${g.rd}. ${who(S, g.t, 'goes')} first.`; },
    sim: (g, sh) => new Sim(WORLD, [...g.b, [sh.x, sh.y, sh.s, 4 - g.left[sh.s]]]).kick(g.b.length, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t; g.left[s]--; g.b = sim.b.map(o => [r3(o.x), r3(o.y), o.meta[2], o.meta[3]]); const c = tally(g.b); g.t = !g.left[0] ? 1 : !g.left[1] ? 0 : c.d[0] > c.d[1] ? 0 : 1; g.msg = c.s === s && c.d[s] < R * 2.6 ? 'Right beside it!' : '';
      if (!g.left[0] && !g.left[1]) { g.sub = 'over'; g.rl = 3.8; g.sc[c.s] += c.n; g.first = c.s; g.msg = `${who(S, c.s, 'scores')} ${c.n}.`; }
    },
    next(S, g) { if (Math.max(...g.sc) >= S.opt.goal) winner(S, g); else D.deal(S, g); },
    plans(g, s, lvl) { const [jx, jy] = g.b[0], out = [], go = (pl, x, y, k) => { const d = Math.hypot(x - pl, y - HEAD); out.push([pl, Math.atan2(y - HEAD, x - pl), clamp((Math.sqrt(2 * WORLD.mu * d) * k - 60) / 240, .04, 1)]); }; for (const pl of lvl ? [-56, -28, 0, 28, 56] : [-25, 25]) { for (const [dx, dy] of lvl ? [[0, 14], [14, 4], [-14, 4], [0, 24], [0, 0]] : [[0, 18]]) go(pl, jx + dx, jy + dy, 1); for (const k of lvl ? [1.06, 1.25, 1.7] : [1.1]) go(pl, jx, jy, k); if (lvl) for (const q of g.b.slice(1)) if (q[2] !== s && Math.hypot(q[0] - jx, q[1] - jy) < 60) for (const k of [1.15, 1.5]) go(pl, q[0], q[1], k); } return out; },
    rate(g, s, sim) { const b = sim.b.map(o => [o.x, o.y, o.meta[2]]), c = tally(b); return (c.s === s ? c.n : -c.n) * 10 - Math.min(200, c.d[s]) * .08 + Math.min(200, c.d[1 - s]) * .04; },
    hint: (S, g) => (g.b.length < 2 ? 'Stop as close to the white marble as you can.' : `${who(S, tally(g.b).s, 'is')} closest.`), pips: (S, g, i) => ({ n: 4, on: g.left[i], note: '' }), unit: 'Points',
  });
  D.mid = S => `First to ${S.opt.goal}`; D.look = { hits: 1, after: 30, len: 230 };
  D.desk = { ground: 24, over: 260, props: { mug: [286, -110], books: [320, 130], plant: [-262, -196], note: [-316, 90], vase: [334, -260], coins: [190, 214], pencil: null }, foc: [110, 40, 210], box: [[-112, 0, -194], [112, 0, -194], [-124, 0, 196], [124, 0, 196]], pitch: .66, pitchTall: .8 };
  D.scene = root => {
    const { T, put, wood } = Desk, face = Desk.top(W * 2, L * 2, 3, c => { c.fillStyle = '#3f7a52'; c.fillRect(-W, -L, W * 2, L * 2); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff0d' : '#00000012'; c.fillRect(-W + i * W / 4, -L, W / 4, L * 2); } c.strokeStyle = '#e8efd8'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-W, 20); c.lineTo(W, 20); c.stroke(); c.setLineDash([5, 4]); c.beginPath(); c.moveTo(-70, HEAD); c.lineTo(70, HEAD); c.stroke(); });
    put(root, new T.PlaneGeometry(W * 2 + 1, L * 2 + 1).rotateX(-Math.PI / 2), Desk.std({ map: face, roughness: 1 }, { felt: 1 }), 0, 0, 0, 2); Desk.tray(root, W * 2, L * 2, 8, null, 24, wood('cherry', { coat: .8, turn: 1 }), { m: 14, q: 8 });
    return { q: Array.from({ length: 9 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.3, i * 2.1, i))), at: [] };
  };
  D.reset = kit => { kit.at = []; };
  D.paint = c => {
    const { g, kit, sim, am, dt, demo, S } = c; Desk.clear(); const slot = (s, k) => (s < 0 ? 0 : 1 + s * 4 + k), seen = new Set(), show = (s, k, x, y, body, z = R) => { const i = slot(s, k); seen.add(i); if (body) Desk.spin(kit.q[i], body, dt, R); Desk.marble(i, x, z, y, R, s < 0 ? '#f7f2e6' : s ? '#2f86e6' : '#f08a10', { q: kit.q[i], kind: 1, solid: s < 0 }); };
    if (sim) for (const o of sim.b) show(o.meta[2], o.meta[3], o.x, o.y, o); else for (const [x, y, s, k] of g.b) show(s, k, x, y);
    for (const s of [0, 1]) for (let k = 4 - g.left[s], n = 0; k < 4; k++) { if (seen.has(slot(s, k))) continue; if (c.aiming && g.t === s && k === 4 - g.left[s]) { const [x, y] = D.from(g, s, am[0]); show(s, k, x, y); } else show(s, k, (s ? 1 : -1) * (W + 34), L - 30 - (n++) * 20, null, R - 24); }
    if (!sim && !demo && S.ph === 'play' && g.b.length > 1) { const t = tally(g.b), [jx, jy] = g.b[0], q = g.b.find(b => b[2] === t.s && Math.hypot(b[0] - jx, b[1] - jy) < t.d[t.s] + .01); if (q) { c.guide.ring(c.guide.mouth, q[0], .8, q[1], R + 4.5, t.s ? '#9ad0ff' : '#ffd08a', .9, .07); if (!c.guide.aim.visible) c.guide.lay(c.guide.aim, [q[0], .6, q[1]], [jx, .6, jy], { px: 5, o: .45, tail: 0, c: '#fff2cc', hot: 1 }); } }
  };
}
