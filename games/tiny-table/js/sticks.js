'use strict';
// Pick-up sticks: only a stick with nothing lying across it can be lifted. Look closely, and leave the good ones hard to reach.
{
  const L = 158, R = 2.5, KIND = [[20, '#2a5fb0', 1], [10, '#2f9a5a', 3], [5, '#d9a21c', 6], [3, '#c8402a', 8], [2, '#7a4a2a', 30]], { r3 } = U, piles = new Map();
  // Drop sticks one after another. Each comes to rest across whatever it touches, balanced on either side of its middle.
  function pile(seed, n) {
    const key = seed + '.' + n; if (piles.has(key)) return piles.get(key); const rn = U.rng(seed), out = [], kinds = rn.shuffle(KIND.flatMap(([, , k], i) => Array(k).fill(i)).slice(0, n));
    // Of several ways it could fall, a stick ends up in the one that lies lowest.
    const lay = o => {
      const pts = [[-L / 2, R], [L / 2, R]], over = [];
      out.forEach((p, j) => { const det = o.dx * p.dz - o.dz * p.dx; if (Math.abs(det) < .03) return; const ex = p.x - o.x, ez = p.z - o.z, s = (ex * p.dz - ez * p.dx) / det, t = (ex * o.dz - ez * o.dx) / det; if (Math.abs(s) < L / 2 - 2 && Math.abs(t) < L / 2 - 2) { pts.push([s, p.a + p.b * t + R * 1.9]); over.push(j); } });
      // The highest line through the pile that passes under the middle: the upper hull edge that spans it.
      let top = null; const l = pts.filter(p => p[0] <= 0), r = pts.filter(p => p[0] > 0); for (const p of l) for (const w of r) { const m = (w[1] - p[1]) / (w[0] - p[0]), c = p[1] - m * p[0]; if (!top || c > top[0]) top = [c, m]; } o.a = top[0]; o.b = top[1]; o.over = over; return o;
    };
    for (let i = 0; i < n; i++) { let best = null; for (let k = 0; k < 7; k++) { const a = rn() * Math.PI, o = lay({ k: kinds[i], x: (rn() + rn() - 1) * 92, z: (rn() + rn() - 1) * 54, dx: Math.cos(a), dz: Math.sin(a), on: [] }), v = o.a + Math.abs(o.b) * 60; if (!best || v < best.v) { best = o; o.v = v; } } best.over.forEach(j => out[j].on.push(i)); out.push(best); }
    if (piles.size > 6) piles.clear(); piles.set(key, out); return out;
  }
  const at = g => pile(g.seed, g.all), free = (g, i) => g.p[i] < 0 && at(g)[i].on.every(j => g.p[j] >= 0), opens = g => g.p.flatMap((v, i) => (free(g, i) ? [i] : [])), worth = (g, i) => KIND[at(g)[i].k][0];
  const D = Turns({
    id: 'sticks', title: 'Pick-up sticks', line: 'Lift the one with nothing on top', min: 1, max: 2, alone: true, pile, free, opens, worth, pace: 1.5,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'd', label: 'Sticks', v: [[15, '15'], [25, '25'], [35, '35']], d: 25 }],
    how: ['Press and slide to choose a stick, then let go to lift it.', 'It only comes away if no other stick lies across it. If one does, the pile shakes and you lose your turn.', 'Blue is worth 20, green 10, yellow 5, red 3 and brown 2.', 'Take turns, one stick each. Think about what you are uncovering.'],
    deal(S, g) { g.all = S.opt.d; g.p = Array(g.all).fill(-1); for (let k = 0; k < 40; k++) { g.seed = U.seed(); if (opens(g).length > 3) break; } g.t = 0; g.slip = S.seats.map(() => 0); g.jog = [0, -1]; g.lift = -1; },
    move(S, g, s, a) { if (a.t !== 'lift' || !(g.p[a.i] === -1)) return false; if (!free(g, a.i)) { g.slip[s]++; g.jog = [g.n + 1, a.i]; g.msg = 'Something is lying across it. The pile shakes.'; } else { g.p[a.i] = s; g.sc[s] += worth(g, a.i); g.lift = a.i; g.msg = worth(g, a.i) > 5 ? `${worth(g, a.i)} points` : ''; } if (g.p.every(v => v >= 0)) g.fin = 1; D.wait(g, g.fin ? 1.3 : .7); return true; },
    next(S, g) { if (g.fin) { winner(S, g); return; } D.pass(S, g); },
    think(g, s, lvl) { const o = opens(g), wrong = Math.random() < [.22, .08, .01][lvl]; if (wrong) { const no = g.p.flatMap((v, i) => (v < 0 && !free(g, i) && at(g)[i].on.filter(j => g.p[j] < 0).length === 1 ? [i] : [])); if (no.length) return { step: () => true, move: { t: 'lift', i: no[Math.floor(Math.random() * no.length)] } }; } const v = i => { let n = worth(g, i); if (lvl) { g.p[i] = s; const best = Math.max(0, ...opens(g).map(j => worth(g, j))); g.p[i] = -1; n -= best * (lvl > 1 ? .95 : .5); } return n + Math.random(); }; return { step: () => true, move: { t: 'lift', i: o.map(i => [v(i), i]).sort((a, b) => b[0] - a[0])[0][1] } }; },
    hint: S => (S.seats.length > 1 ? 'Slide to a stick with nothing across it, then let go.' : 'Slide to a free stick, then let go to lift it.'), pips: (S, g, i) => { const n = g.p.filter(v => v === i).length; return { n: 0, on: 0, note: n ? U.plural(n, 'stick') : '' }; }, unit: 'Points', result: (S, g) => ({ extra: ['Slips', i => g.slip[i]] }), low: false, best: (S, g) => g.slip[0], bestLow: true, bestText: v => (v ? `Best ${U.plural(v, 'slip')}` : 'Cleared without a slip'), bestKey: S => S.opt.d,
  });
  D.ending1 = (S, g) => [g.slip[0] ? `Cleared, with ${U.plural(g.slip[0], 'slip')}` : 'Cleared without a slip'];
  D.mid = (S, g) => `${U.plural(g.p.filter(v => v < 0).length, 'stick')} left`;

  // ---- the pile ------------------------------------------------------------------------------
  D.desk = { ground: 6, over: 200, props: { mug: [300, -130], books: [336, 120], plant: [-292, -180], note: null, vase: [350, -250], coins: [230, 216], pencil: null }, foc: [140, 40, 120], box: [[-150, 0, -122], [150, 0, -122], [-150, 0, 122], [150, 0, 122]], pitch: .98 };
  D.scene = root => {
    const { T, put } = Desk, cloth = Desk.top(312, 256, 4, c => { c.fillStyle = '#d9d2bf'; c.fillRect(-160, -130, 320, 260); c.fillStyle = '#c4bba2'; for (let i = -156; i < 156; i += 5.2) c.fillRect(i, -130, 1, 260); c.fillStyle = '#6f7f63'; for (const z of [-116, 110]) c.fillRect(-160, z, 320, 6); }); put(root, new T.PlaneGeometry(312, 256).rotateX(-Math.PI / 2), Desk.std({ map: cloth, roughness: 1 }, { felt: 1 }), 0, 0, 0, 2); put(root, G3.rbox(313, 4, 257, 1.4), Desk.std({ color: '#c9c0a8', roughness: 1 }), 0, -2.3, 0);
    const body = Desk.wood('maple', { coat: .5, tile: [160, 20] }), tip = L / 2, shape = new T.CylinderGeometry(R, R, L - 22, 18), cone = new T.ConeGeometry(R, 11, 18), band = new T.CylinderGeometry(R * 1.03, R * 1.03, 7, 18), paint = KIND.map(([, c]) => Desk.phy({ color: c, roughness: .35, clearcoat: .7 }));
    const sticks = Array.from({ length: 35 }, () => { const g = new T.Group(), add = (q, m, y, sh = 1) => { const x = put(g, q, m, 0, y, 0, sh ? 3 : 2); return x; }; add(shape, body, 0); const c = []; for (const s of [-1, 1]) { const m = add(cone, paint[0], s * (tip - 5.5)); if (s < 0) m.rotation.x = Math.PI; c.push(m); for (const d of [17, 27, 37]) c.push(add(band, paint[0], s * (tip - d - 4), 0)); } g.userData = { c }; root.add(g); g.visible = false; return g; });
    return { sticks, paint, body, glow: Desk.phy({ color: '#fff0c8', emissive: '#ff9d2a', emissiveIntensity: 1.1, roughness: .4 }), hot: -1, jt: 0, seen: 0, cur: 0 };
  };
  D.reset = kit => { kit.hot = -1; kit.seen = null; kit.sticks.forEach(m => { m._a = 0; m._k = -1; }); };
  D.paint = c => {
    const { g, kit, dt, now, demo } = c, P = at(g), yy = kit.yy ||= new Desk.T.Vector3(0, 1, 0), d = kit.d ||= new Desk.T.Vector3(), rn = Math.sin; Desk.clear(); if (kit.seen === null) kit.seen = g.jog[0]; if (g.jog[0] !== kit.seen) { kit.seen = g.jog[0]; kit.jt = .6; if (!demo) { Tune.clack(200, 0); Tune.oops(); } } kit.jt = Math.max(0, kit.jt - dt); if (!c.my) kit.hot = -1; 
    kit.sticks.forEach((m, i) => {
      if (i >= g.all) { m.visible = false; return; } const o = P[i]; m.visible = true; if (m._k !== o.k || m._s !== g.seed) { m._k = o.k; m._s = g.seed; m._a = 0; m.userData.c.forEach(q => { q.material = kit.paint[o.k]; }); } const s = g.p[i], took = s >= 0; if (took && !m._a && !demo && i === g.lift) Tune.clack(140, o.x / 140); m._a = took ? Math.min(1, m._a + dt / .7) : 0; const e = m._a * m._a * (3 - 2 * m._a), j = kit.jt ? rn(now / 22 + i * 2) * kit.jt * (i === g.jog[1] ? 2.4 : .7) : 0, hot = kit.hot === i || c.kb && c.my && kit.cur === i, k = took ? g.p.slice(0, i).filter(v => v === s).length : 0; m.children[0].material = hot && !took ? kit.glow : kit.body;
      const tx = (s ? 1 : -1) * (168 + k * 5.6), tz = 0; let x = o.x + (tx - o.x) * e, z = o.z + (tz - o.z) * e, y = o.a + Math.sin(Math.PI * m._a) * 60 + (R - 5 - o.a) * e + (hot && !took ? 3 : 0) + Math.abs(j) * .5; d.set(o.dx + (0 - o.dx) * e, o.b * (1 - e), o.dz + ((o.dz < 0 ? -1 : 1) - o.dz) * e).normalize(); m.position.set(x + j, y, z); m.quaternion.setFromUnitVectors(yy, d);
    });
  };
  // The nearest stick on screen, with a small preference for the ones on top.
  const nearest = (c, sx, sy) => { const { g } = c, P = at(g); let b = -1, d = 26; g.p.forEach((v, i) => { if (v >= 0) return; const o = P[i], h = L / 2, a = c.scr([o.x - o.dx * h, o.a - o.b * h, o.z - o.dz * h]), e = c.scr([o.x + o.dx * h, o.a + o.b * h, o.z + o.dz * h]), ux = e[0] - a[0], uy = e[1] - a[1], q = U.clamp(((sx - a[0]) * ux + (sy - a[1]) * uy) / (ux * ux + uy * uy || 1), 0, 1), w = Math.hypot(a[0] + ux * q - sx, a[1] + uy * q - sy) - o.a * .06; if (w < d) { d = w; b = i; } }); return b; };
  D.drag = (c, how, x, z, ex, ey, sx, sy) => { const { kit } = c; if (how === 'cancel') { kit.hot = -1; return; } const i = nearest(c, sx, sy); if (how !== 'up') { if (i !== kit.hot && i >= 0) Tune.tick(); kit.hot = i; return; } const k = kit.hot; kit.hot = -1; if (k >= 0) c.act({ t: 'lift', i: k }); };
  D.key = (c, k) => { const { g, kit } = c, l = g.p.flatMap((v, i) => (v < 0 ? [i] : [])); if (!l.length) return; if (!l.includes(kit.cur)) kit.cur = l.at(-1); const v = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[k]; if (v) { kit.cur = l[(l.indexOf(kit.cur) + v + l.length) % l.length]; return true; } if (k === 'Enter' || k === 'Space') { c.act({ t: 'lift', i: kit.cur }); return true; } };
  D.keysHelp = 'left and right to choose a stick, Enter to lift it, V for top view'; void r3;
}
