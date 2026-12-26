'use strict';
// Crokinole: flick wooden discs at a hole in the middle of a round board. Brass pegs stand guard around it.
{
  const R = 7.8, R5 = 150, R10 = 100, R15 = 50, EDGE = 162, DITCH = 174, HOLE = 9.2, { r3 } = U;
  const PEGS = Array.from({ length: 8 }, (_, i) => { const a = (i + .5) * Math.PI / 4; return [r3(Math.cos(a) * R15), r3(Math.sin(a) * R15), 2.4, .72]; });
  const worth = (x, y) => { const d = Math.hypot(x, y) + R; return d <= R15 ? 15 : d <= R10 ? 10 : 5; };
  const tally = (g, s) => g.b.reduce((n, p) => n + (p[2] === s ? worth(p[0], p[1]) : 0), 0) + g.tw[s] * 20;
  const WORLD = { r: R, mu: 520, e: .84, pins: PEGS, max: 9, dt: 1 / 700, after(sim, o) {
    const d2 = o.x * o.x + o.y * o.y; if (d2 > EDGE * EDGE) { o.on = false; o.off = 1; sim.ev.push(['x', 0, o.x, o.y, o.i]); }
    else if (d2 < 30 && o.vx * o.vx + o.vy * o.vy < 52000) { o.on = false; o.hole = 1; sim.ev.push(['h', 0, o.x, o.y, o.i]); }
  } };
  // Lay a lost disc in the ditch, beside any that are already there.
  function ditch(g, x, y, s, k) { let a = Math.atan2(y, x); for (let k = 0; k < 60; k++) { const q = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .046; if (g.dt.every(p => Math.hypot(p[0] - Math.cos(q) * DITCH, p[1] - Math.sin(q) * DITCH) > R * 2.02)) { a = q; break; } } g.dt.push([r3(Math.cos(a) * DITCH), r3(Math.sin(a) * DITCH), s, k]); }
  const D = Shots({
    id: 'crokinole', title: 'Crokinole', line: 'Flick discs at the hole in the middle', min: 2, max: 2, place: .68, R, flip: true, disc: true, WORLD, PEGS, R5, R10, R15, EDGE, DITCH, HOLE, worth, tally, tail: .8,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'd', label: 'Discs each', v: [[5, '5'], [8, '8'], [12, '12']], d: 8 }, { k: 'rd', label: 'Rounds', v: [[1, '1'], [2, '2'], [4, '4']], d: 1 }],
    how: ['Pull back anywhere on the board and let go. The disc flies the other way, and a longer pull is a harder flick.', 'Slide the disc along the outer line first, to find a gap between the pegs.', 'Drop a disc in the middle hole for 20 points. Discs left on the board score 15, 10 or 5, from the inside out. One that sits on a line takes the lower score.', 'If the other player has a disc on the board, your shot has to touch one. If it is empty, your disc has to reach the inner circle. Otherwise the disc comes off.'],
    miss: [[.045, .10], [.02, .05], [.006, .02]],
    speed: p => 90 + 900 * Math.pow(p, 1.25),
    from: (g, s, pl) => { const k = s ? -1 : 1; return [Math.sin(pl) * R5, Math.cos(pl) * R5 * k]; },
    idle: g => [0, g.t ? Math.PI / 2 : -Math.PI / 2, 0],
    deal(S, g) { g.rd = (g.rd || 0) + 1; g.t = (g.rd - 1) % 2; g.b = []; g.dt = []; g.tw = [0, 0]; g.left = [S.opt.d, S.opt.d]; g.all = S.opt.d; g.base = g.sc.slice(); g.msg = S.opt.rd > 1 ? `Round ${g.rd} of ${S.opt.rd}` : ''; },
    sim: (g, sh) => new Sim(WORLD, [...g.b, [sh.x, sh.y, sh.s, g.all - g.left[sh.s]]]).kick(g.b.length, sh.dx, sh.dy, sh.v),
    judge(g, s, sim) {
      const me = sim.b.length - 1, o = sim.b[me], rival = g.b.some(p => p[2] !== s), own = i => sim.b[i].meta[2], hit = sim.hits.some(([a, b]) => own(a) !== own(b));
      if (rival) return hit ? '' : 'miss'; return o.hole || o.on && Math.hypot(o.x, o.y) - R <= R15 ? '' : 'far';
    },
    after(S, g, sim) {
      const s = g.t, me = sim.b.length - 1, bad = D.judge(g, s, sim), nm = seatName(S, s), keep = []; let own20 = 0; g.left[s]--;
      for (const o of sim.b) {
        const w = o.meta[2], k = o.meta[3]; if (o.i === me && bad) { ditch(g, o.hole ? 0 : o.x, o.hole ? (s ? -R5 : R5) : o.y, w, k); continue; }
        if (o.hole) { g.tw[w]++; if (w === s) own20++; } else if (!o.on || Math.hypot(o.x, o.y) + R > R5 + .5) ditch(g, o.x, o.y, w, k); else keep.push([r3(o.x), r3(o.y), w, k]);
      }
      g.b = keep; g.sc = [0, 1].map(i => g.base[i] + tally(g, i)); g.t = 1 - s;
      g.msg = own20 ? `${who(S, s, 'drops')} it in. 20 points!` : bad === 'miss' ? `${nm} did not touch a rival disc, so it comes off.` : bad ? `${nm} did not reach the inner circle, so it comes off.` : '';
      if (!g.left[0] && !g.left[1]) { g.sub = 'over'; g.rl = 3.4; g.msg = g.sc[0] === g.sc[1] ? `All square on ${g.sc[0]}.` : `${who(S, g.sc[0] > g.sc[1] ? 0 : 1, 'leads')} ${Math.max(...g.sc)} to ${Math.min(...g.sc)}.`; } else if (!g.left[g.t]) g.t = s;
    },
    next(S, g) { if (g.rd >= S.opt.rd) winner(S, g); else D.deal(S, g); },
    plans(g, s, lvl) {
      const out = [], foes = g.b.filter(p => p[2] !== s), pls = lvl ? [-.62, -.42, -.2, 0, .2, .42, .62] : [-.5, -.2, .1, .4];
      for (const pl of pls) { const [x, y] = D.from(g, s, pl), to = (tx, ty, ps) => { const a = Math.atan2(ty - y, tx - x); for (const p of ps) out.push([pl, a, p]); }; if (foes.length) for (const f of foes) { const n = Math.hypot(f[0] - x, f[1] - y), ox = -(f[1] - y) / n, oy = (f[0] - x) / n; for (const k of lvl ? [-6, 0, 6] : [0]) to(f[0] + ox * k, f[1] + oy * k, lvl ? [.42, .55, .75] : [.5]); } else to(0, 0, [.385, .4, .415, .43]); }
      return out;
    },
    rate(g, s, sim) { const bad = D.judge(g, s, sim), me = sim.b.length - 1; let v = bad ? -12 : 0; for (const o of sim.b) { if (o.i === me && bad) continue; const k = o.meta[2] === s ? 1 : -1; if (o.hole) v += 20 * k; else if (o.on && Math.hypot(o.x, o.y) + R <= R5) v += (worth(o.x, o.y) - Math.hypot(o.x, o.y) * .01) * k; } return v; },
    hint(S, g, s) { const foe = g.b.some(p => p[2] !== s); return foe ? `Touch ${s ? 'an amber' : 'a blue'} disc, or yours comes off.` : 'Reach the inner circle. The hole is worth 20.'; },
    pips: (S, g, i) => ({ n: S.opt.d, on: g.left[i], note: g.tw[i] ? U.plural(g.tw[i], 'twenty').replace('twentys', 'twenties') : '' }),
    unit: 'Points', result: (S, g) => ({ extra: ['Twenties', i => g.tw[i]] }),
  });

  // ---- the board ---------------------------------------------------------------
  D.mid = (S, g) => (S.opt.rd > 1 ? `Round ${g.rd} of ${S.opt.rd}` : 'One round');
  D.desk = { ground: 17, props: { mug: [318, -150], books: [370, 130], plant: [-318, -190], note: null, vase: [402, -290], pencil: [-262, 262, .5], coins: [250, 262] }, foc: [172, 40, 172], box: [[-196, 0, -196], [196, 0, -196], [-196, 0, 196], [196, 0, 196]], pitch: .92 };
  D.look = { hits: 1, after: 34, len: 420 };
  D.scene = root => {
    const { T, put, wood, turned, brass } = Desk, dark = wood('walnut', { coat: .7 }), h = 4.2;
    const face = Desk.top(EDGE * 2, EDGE * 2, 6, (c, pat) => {
      const ring = (q, w, col) => { c.beginPath(); c.arc(0, 0, q, 0, 7); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }, disc = (q, fill) => { c.beginPath(); c.arc(0, 0, q, 0, 7); c.fillStyle = fill; c.fill(); };
      disc(EDGE + 2, pat('cherry', .36)); disc(R5, pat('maple', .46)); c.save(); c.globalAlpha = .5; disc(R15, pat('plane', .3, 90)); c.restore(); for (const q of [R5, R10, R15]) ring(q, 1.5, '#2c170b');
      c.lineWidth = 1.5; c.strokeStyle = '#2c170b'; for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; c.beginPath(); c.moveTo(Math.cos(a) * R10, Math.sin(a) * R10); c.lineTo(Math.cos(a) * R5, Math.sin(a) * R5); c.stroke(); }
      c.fillStyle = '#4a2814b0'; c.font = '600 13px Outfit, Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const k of [0, 1]) { for (const [t, q] of [['15', 31], ['10', 75], ['5', 125]]) c.fillText(t, 0, q); c.rotate(Math.PI); }
    });
    const lac = Desk.phy({ map: face, roughness: .34, clearcoat: .9, clearcoatRoughness: .07 }), flat = new T.RingGeometry(HOLE, EDGE - 1, 160, 1).rotateX(-Math.PI / 2); put(root, flat, lac, 0, 0, 0, 2);
    put(root, turned([[EDGE, -9], [EDGE, -1.2], [EDGE - .3, -.3], [EDGE - 1.02, 0]], 160), wood('cherry', { coat: .8 }));
    put(root, turned([[0, -17], [193, -17], [195, -15], [195, 6.5], [193.5, 8.4], [190, 9], [187.5, 8.2], [186, 6], [186, -6], [184, -8], [EDGE - 2, -8]], 160), dark);
    put(root, turned([[HOLE + .02, 0], [HOLE - .5, -.5], [HOLE - .5, -4.6], [0, -4.6]], 48), wood('walnut'));
    const pin = turned([[2.4, -.2], [2.4, 6.2], [2, 7.3], [1, 7.9], [0, 8]], 24), br = brass(); for (const [x, y] of PEGS) put(root, pin, br, x, 0, y);
    Desk.w.ao(0, 0, 390, 390, 14, .7, root, 1).position.y = -16.7;
    return { h, sets: [0, 1].map(s => Array.from({ length: 12 }, () => { const m = Desk.puck(R, h, s ? '#2f86e6' : '#e8983c', s ? 'ash' : 'maple'); root.add(m); m.visible = false; return m; })) };
  };
  D.paint = c => {
    const { g, kit, sim, am, sg } = c, live = [], moved = [];
    for (const s of [0, 1]) kit.sets[s].forEach((m, k) => {
      if (k >= g.all) { m.visible = false; return; } const next = g.all - g.left[s]; let p = null, snap = 0; const b = sim?.b.find(o => o.meta[2] === s && o.meta[3] === k), at = l => l.find(q => q[2] === s && q[3] === k);
      if (b) { snap = 1; if (b.on) p = [b.x, 0, b.y]; else { const t = Math.min(1, (sim.t - (b.t0 ??= sim.t)) * 5); if (b.hole) p = [b.x * (1 - t), -4.6 * t, b.y * (1 - t)]; else { const d = Math.hypot(b.x, b.y), q = (d + (DITCH - d) * t) / d; p = [b.x * q, -8 * t * t, b.y * q]; } } }
      else if (at(g.b)) { const q = at(g.b); p = [q[0], 0, q[1]]; } else if (at(g.dt)) { const q = at(g.dt); p = [q[0], -8, q[1]]; }
      else if (k === next && g.t === s && c.aiming) { const q = D.from(g, s, am[0]); p = [q[0], 0, q[1]]; } else if (k >= next) { const z = s ? -1 : 1; p = [z * -224, -17 + (g.all - 1 - k) * h1, z * 96]; }
      Desk.glide(m, p && [p[0] * sg, p[1], p[2] * sg], snap, c.dt); if (p && p[1] > -3 && p[1] < 3) live.push([m.position.x, m.position.z, R]);
    });
    Desk.discs(live); void moved;
  };
  const h1 = 4.2;
}
