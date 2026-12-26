'use strict';
// Shuffleboard: glide pucks down a long waxed table and stop them as near the far edge as you dare.
{
  const R = 8.5, W = 52, L = 200, FOUL = 40, Z3 = -L + 38, Z2 = -L + 80, HEAD = L - 24, { r3 } = U;
  const worth = y => (y - R < -L ? 4 : y + R <= Z3 ? 3 : y + R <= Z2 ? 2 : 1);
  const WORLD = { r: R, mu: 88, e: .9, max: 14, dt: 1 / 500, after(sim, o) { if (o.x > W || o.x < -W || o.y < -L || o.y > L) { o.on = false; o.off = 1; sim.ev.push(['x', 0, o.x, o.y, o.i]); } } };
  // Only the player whose puck is furthest scores: every puck of theirs ahead of the rival's best one.
  function count(b) { const best = [0, 1].map(s => Math.min(1e9, ...b.filter(p => p[2] === s).map(p => p[1]))); if (best[0] === best[1]) return { s: -1, n: 0, ids: [] }; const s = best[0] < best[1] ? 0 : 1, ids = b.flatMap((p, i) => (p[2] === s && p[1] < best[1 - s] ? [i] : [])); return { s, ids, n: ids.reduce((n, i) => n + worth(b[i][1]), 0) }; }
  const D = Shots({
    id: 'shuffle', title: 'Shuffleboard', line: 'Glide pucks to the far edge', min: 2, max: 2, place: 34, disc: true, R, W, L, FOUL, Z2, Z3, HEAD, WORLD, worth, count, tail: .9,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'goal', label: 'Play to', v: [[5, '5'], [9, '9'], [15, '15']], d: 9 }],
    how: ['Pull back and let go. The puck glides a long way, so a short pull is often enough.', 'Slide the puck left or right first, to find a clear lane.', 'The furthest puck wins the round. It scores 1, 2 or 3 by where it rests, and so does every other puck of that colour that is ahead of the rival\'s best.', 'A puck that hangs over the far edge scores 4. One that falls off, or stops short of the near line, is out.'],
    miss: [[.024, .075], [.012, .042], [.006, .022]],
    speed: p => 95 + 260 * p, from: (g, s, pl) => [pl, HEAD], idle: () => [0, -Math.PI / 2, 0],
    deal(S, g) { g.rd = (g.rd || 0) + 1; g.first = g.first ?? 0; g.t = g.first; g.b = []; g.dt = []; g.left = [4, 4]; if (g.rd > 1) g.msg = `Round ${g.rd}. ${who(S, g.t, 'goes')} first.`; },
    sim: (g, sh) => new Sim(WORLD, [...g.b, [sh.x, sh.y, sh.s, 4 - g.left[sh.s]]]).kick(g.b.length, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, o = sim.b.at(-1), nm = seatName(S, s); g.left[s]--; g.b = []; for (const p of sim.b) { const m = p.meta.slice(2, 4); if (p.on && p.y <= FOUL) g.b.push([r3(p.x), r3(p.y), ...m]); else if (p.on) g.dt.push([(m[0] ? 1 : -1) * (W + 13), r3(p.y), ...m]); else g.dt.push([r3(U.clamp(p.x, -W, W) + (p.x > W ? 13 : p.x < -W ? -13 : 0)), r3(p.y < -L ? -L - 13 : p.y), ...m]); } g.t = 1 - s;
      g.msg = o.on && o.y > FOUL ? `${whose(S, s)} puck stopped short, so it comes off.` : o.off ? `${whose(S, s)} puck slides off the ${o.y < -L ? 'end' : 'side'}.` : o.y - R < -L ? `${whose(S, s)} puck hangs over the edge. That is worth 4!` : '';
      if (!g.left[0] && !g.left[1]) { const c = count(g.b); g.sub = 'over'; g.rl = 4; if (c.n) { g.sc[c.s] += c.n; g.first = c.s; g.msg = `${who(S, c.s, 'scores')} ${c.n}.`; } else g.msg = 'Nobody scores this round.'; }
    },
    next(S, g) { if (Math.max(...g.sc) >= S.opt.goal) winner(S, g); else D.deal(S, g); },
    plans(g, s, lvl) {
      const out = [], reach = (d, k = 1) => U.clamp((Math.sqrt(2 * WORLD.mu * d) * k - 95) / 260, .05, 1);
      for (const pl of lvl ? [-34, -20, -7, 7, 20, 34] : [-20, 0, 20]) { for (const ty of lvl ? [-L + 8, -L + 24, -L + 54, -L + 85] : [-L + 40, -L + 70]) for (const tx of lvl ? [-34, -12, 12, 34] : [0]) out.push([pl, Math.atan2(ty - HEAD, tx - pl), reach(Math.hypot(tx - pl, ty - HEAD))]); for (const p of g.b) if (p[2] !== s) for (const k of lvl ? [1.12, 1.35] : [1.2]) out.push([pl, Math.atan2(p[1] - HEAD, p[0] - pl), reach(Math.hypot(p[0] - pl, p[1] - HEAD), k)]); }
      return out;
    },
    rate(g, s, sim) { const b = sim.b.filter(p => p.on && p.y <= FOUL).map(p => [p.x, p.y, p.meta[2]]), c = count(b); let v = c.s < 0 ? 0 : c.n * 10 * (c.s === s ? 1 : -1); for (const p of b) v += (p[2] === s ? 1 : -1) * (worth(p[1]) === 4 ? 2.4 : worth(p[1])); return v; },
    hint: () => 'Stop as close to the far edge as you can.',
    pips: (S, g, i) => ({ n: 4, on: g.left[i], note: '' }), unit: 'Points',
  });

  // ---- the table -----------------------------------------------------------------
  D.mid = S => `First to ${S.opt.goal}`;
  D.desk = { ground: 30, over: 300, props: { mug: [262, -96], books: [300, 120], plant: [-232, -196], note: [-300, 60], vase: [318, -250], coins: [170, 214], pencil: null }, foc: [96, 40, 236], box: [[-78, 0, -226], [78, 0, -226], [-78, 0, 226], [78, 0, 226]], pitch: .62, pitchTall: .8 };
  D.look = { hits: 1, after: 20, len: 210 };
  D.scene = root => {
    const { T, put, wood } = Desk, dark = wood('walnut', { coat: .7, turn: 1 });
    const face = Desk.top(W * 2, L * 2, 4.4, (c, pat) => {
      const n = 8, w = W * 2 / n; for (let i = 0; i < n; i++) { c.save(); c.beginPath(); c.rect(-W + i * w, -L, w, L * 2); c.clip(); c.translate(i * 37, i * 91); c.fillStyle = pat(i % 3 === 1 ? 'plane' : 'maple', .5, 90); c.fillRect(-900, -900, 1800, 1800); c.restore(); c.fillStyle = '#3a200e40'; c.fillRect(-W + i * w - .2, -L, .4, L * 2); }
      c.fillStyle = '#2c170b'; for (const y of [FOUL, Z2, Z3]) c.fillRect(-W, y - .7, W * 2, 1.4); c.font = '600 27px Outfit, Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3a1d0cd0'; for (const [t, y] of [['3', (-L + Z3) / 2 + 1], ['2', (Z3 + Z2) / 2 + 1], ['1', Z2 + 30]]) c.fillText(t, 0, y);
      c.globalAlpha = .55; c.beginPath(); c.arc(0, HEAD, 13, 0, 7); c.lineWidth = 1; c.strokeStyle = '#2c170b'; c.stroke();
    });
    const lac = Desk.phy({ map: face, roughness: .26, clearcoat: 1, clearcoatRoughness: .05 }); put(root, new T.PlaneGeometry(W * 2 - 2, L * 2 - 2).rotateX(-Math.PI / 2), lac, 0, 0, 0, 2);
    const box = (a, b) => Desk.path([[-a, -b], [a, -b], [a, b], [-a, b]]); put(root, Desk.slab(box(W, L), -.02, 11, 1), wood('plane', { turn: 1, coat: .8 }));
    const well = Desk.path([[-W - 25, -L - 25], [W + 25, -L - 25], [W + 25, L + 25], [-W - 25, L + 25]]), gap = box(W + 24, L + 24); put(root, new T.PlaneGeometry(W * 2 + 49, L * 2 + 49).rotateX(-Math.PI / 2), Desk.felt('#2e5a49'), 0, -11, 0, 2);
    void well; const rim = Desk.path([[-W - 36, -L - 36], [W + 36, -L - 36], [W + 36, L + 36], [-W - 36, L + 36]]); rim.holes.push(gap); put(root, Desk.slab(rim, 4, 34, 2.4), dark);
    Desk.w.ao(0, 0, W * 2 + 72, L * 2 + 72, 14, .7, root).position.y = -29.7;
    return { sets: [0, 1].map(s => Array.from({ length: 4 }, () => { const m = Desk.puck(R, 5.6, s ? '#2f86e6' : '#ea9235', s ? 'ash' : 'maple'); root.add(m); m.visible = false; return m; })) };
  };
  D.paint = c => {
    const { g, kit, sim, am } = c, live = [];
    for (const s of [0, 1]) kit.sets[s].forEach((m, k) => {
      const next = 4 - g.left[s], b = sim?.b.find(o => o.meta[2] === s && o.meta[3] === k), at = l => l.find(q => q[2] === s && q[3] === k); let p, snap = 0, tip = 0;
      if (b) { snap = 1; if (b.on) p = [b.x, 0, b.y]; else { const t = Math.min(1, (sim.t - (b.t0 ??= sim.t)) * 4.5), ox = b.x > W ? 13 : b.x < -W ? -13 : 0, oy = b.y < -L ? -13 : b.y > L ? 13 : 0; p = [b.x + ox * t, -11 * t * t, b.y + oy * t]; tip = Math.sin(t * Math.PI) * .5; } }
      else if (at(g.b)) { const q = at(g.b); p = [q[0], 0, q[1]]; } else if (at(g.dt)) { const q = at(g.dt); p = [q[0], -11, q[1]]; }
      else if (k === next && g.t === s && c.aiming) { const q = D.from(g, s, am[0]); p = [q[0], 0, q[1]]; } else p = [(s ? 1 : -1) * (W + 60), -30 + (3 - k) * 5.6, L - 46];
      Desk.glide(m, p, snap, c.dt); m.rotation.x = tip * (b && b.y < -L ? -1 : 0); m.rotation.z = tip * (b && Math.abs(b.x) > W ? -Math.sign(b.x) : 0); if (p[1] > -2 && p[1] < 3) live.push([m.position.x, m.position.z, R]);
    });
    Desk.discs(live);
  };
  // Ride along behind a gliding puck, then look down at the scoring end.
  D.cam = (c, wide) => { const o = c.sim?.b.at(-1); if (!o && c.g.sub !== 'over') return null; const y = o ? Math.max(o.y, -L * .55) : -L * .55, k = U.clamp((HEAD - y) / 230, 0, 1), V = Desk.T.Vector3, q = k * k * (3 - 2 * k) * .9; return { pos: wide.pos.clone().lerp(new V(0, 150, y + 210), q), at: wide.at.clone().lerp(new V(0, 0, y - 20), q), fov: wide.fov, off: wide.off }; };
}
