'use strict';
// Bagatelle: spring a glass marble round the arch and let it tick down through brass pins. Every pin is a note.
{
  const R = 5.8, X0 = -115, X1 = 97, X2 = 115, BOT = 188, AY = -95, AR = 115, C = (X0 + X1) / 2, { r3 } = U;
  const HOLES = [[C, -118, 100], [C - 58, -72, 50], [C + 58, -72, 50], [C, -38, 75], [C - 74, 14, 30], [C + 74, 14, 30], [C, 58, 60], [C - 48, 98, 25], [C + 48, 98, 25]].map(([x, y, v]) => ({ x, y, v }));
  const SLOT = [5, 10, 20, 20, 10, 5], SW = (X1 - X0) / 6, SH = 34, PINS = [], HR = 7.6;
  const pin = (x, y) => PINS.push([r3(x), r3(y), 1.4, .56]);
  for (const h of HOLES) for (const a of h.v === 100 ? [-28, 6, 38, 70, 110, 142, 174, 208] : [18, 54, 90, 126, 162]) pin(h.x + Math.cos(a * Math.PI / 180) * 14.5, h.y + Math.sin(a * Math.PI / 180) * 14.5);
  // Brass rails: a stop at the top left that turns marbles back into play, and ledges that send wall-huggers inwards.
  const RAILS = [[-91, -165, -76, -148], [X0, -62, X0 + 17, -42], [X0, 38, X0 + 17, 58], [X1, -30, X1 - 17, -10], [X1, 50, X1 - 17, 70]];
  const near = (x, y) => Math.min(...RAILS.map(([a, b, c, d]) => { const q = U.clamp(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1); return Math.hypot(a + (c - a) * q - x, b + (d - b) * q - y); }));
  // Loose pins between the cups, never so close to anything that a marble could jam.
  for (let j = 0, y = -166; y < 132; y += 24, j++) for (let x = C - 108 + (j % 2) * 17; x < C + 108; x += 34) { const top = y < AY ? AR - Math.hypot(x, y - AY) : 99; if (top < 27 || x - X0 < 15 || X1 - x < 15 || near(x, y) < 15.5 || HOLES.some(h => Math.hypot(h.x - x, (h.y - 5 - y) * (y < h.y ? .8 : 1)) < 31) || PINS.some(p => Math.hypot(p[0] - x, p[1] - y) < 15.5)) continue; pin(x, y); }
  const SEGS = [...RAILS.map((r, i) => [...r, i ? .3 : .55]), [X0, AY, X0, BOT, .4], [X2, AY, X2, BOT, .3], [X0, BOT, X2, BOT, .25], [X1, BOT, X1, -58, .4]]; for (let i = 1; i < 6; i++) SEGS.push([X0 + SW * i, BOT, X0 + SW * i, BOT - SH, .35]);
  const GATE = [X1, -58, 111.5, -122, .3], WORLD = { r: R, g: 250, e: .45, fixed: true, pins: PINS, segs: SEGS, gate: GATE, gated: [...SEGS, GATE], arc: { x: 0, y: AY, r: AR, e: .3 }, max: 24, stay: o => !o.gate || o.y > BOT - 70, dt: 1 / 600, after(sim, o) {
    if (o.x < 88) o.gate = 1;
    if (!o.gate && o.y > BOT - R - 6 && o.vy > 0 && sim.t > .3) { o.m = false; o.back = 1; }
    for (let i = 0; i < HOLES.length; i++) { const h = HOLES[i], dx = h.x - o.x, dy = h.y - o.y, d2 = dx * dx + dy * dy; if (d2 < 40 && o.vx * o.vx + o.vy * o.vy < 42000 && !sim.b.some(q => q !== o && q.meta && q.meta[3] === i + 1)) { o.m = false; o.x = h.x; o.y = h.y; o.cup = i + 1; sim.ev.push(['h', 0, o.x, o.y, o.i, i]); return; } }
  } };
  const worth = o => (o.cup ? HOLES[o.cup - 1].v : SLOT[U.clamp(Math.floor((o.x - X0) / SW), 0, 5)]);
  const D = Shots({
    id: 'bagatelle', title: 'Bagatelle', line: 'Marbles tick down through brass pins', min: 1, max: 2, alone: true, R, HOLES, HR, SLOT, SW, SH, PINS, SEGS, RAILS, GATE, X0, X1, X2, BOT, AY, AR, C, WORLD, worth, tail: .6, spring: true,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'd', label: 'Marbles each', v: [[3, '3'], [5, '5'], [8, '8']], d: 5 }],
    how: ['Pull down and let go to spring the marble up the lane.', 'It rolls round the arch and falls through the pins. Then there is nothing to do but listen.', 'Cups score 25 to 100. The slots at the bottom score 5 to 20.', 'A cup holds one marble, so the good ones fill up.'],
    miss: [[0, .06], [0, .03], [0, .004]],
    speed: p => 395 + 270 * p, from: () => [(X1 + X2) / 2, BOT - R], idle: () => [0, -Math.PI / 2, 0],
    deal(S, g) { g.b = []; g.left = S.seats.map(() => S.opt.d); g.top = S.seats.map(() => 0); },
    sim: (g, sh) => new Sim(WORLD, [...g.b, [sh.x, sh.y, sh.s, 0]]).kick(g.b.length, 0, -1, sh.v),
    after(S, g, sim) {
      const s = g.t, o = sim.b.at(-1); if (o.back || !o.gate) { g.msg = 'Not quite over the top. Try a longer pull.'; return; }
      const v = worth(o); g.b.push([r3(o.x), r3(o.y), s, o.cup || 0]); g.left[s]--; g.sc[s] += v; g.top[s] = Math.max(g.top[s], v); g.msg = `${v} points`; const n = S.seats.length; if (n > 1) g.t = 1 - s; if (!g.left.some(Boolean)) { g.sub = 'over'; g.rl = 2.8; }
    },
    next: (S, g) => winner(S, g),
    plans: (g, s, lvl) => Array.from({ length: [3, 8, 20][lvl] }, () => [0, -Math.PI / 2, .2 + Math.random() * .8]),
    rate: (g, s, sim) => { const o = sim.b.at(-1); return o.gate ? worth(o) : -50; },
    hint: () => 'Pull down and let go.',
    pips: (S, g, i) => ({ n: S.opt.d, on: g.left[i], note: '' }), unit: 'Points', result: (S, g) => ({ extra: ['Best marble', i => g.top[i]] }), best: (S, g) => g.sc[0], bestText: v => `Best ${v}`, bestKey: S => S.opt.d,
  });

  // ---- the board ------------------------------------------------------------------
  D.mid = (S, g) => `${U.plural(g.left.reduce((a, b) => a + b, 0), 'marble')} to go`;
  D.desk = { ground: 26, tilt: .085, over: 270, props: { mug: [262, -90], books: [310, 150], plant: [-252, -190], note: [-318, 110], vase: [320, -250], coins: [196, 236], pencil: null }, foc: [140, 40, 226], box: [[-134, 0, -224], [134, 0, -224], [-134, 0, 226], [134, 0, 226]], pitch: 1.02 };
  const AMB = ['#f08a10', '#dc4a16', '#f5bd2c', '#e2642c'], BLU = ['#1c62c8', '#12a0b4', '#3b49c0', '#62b4ea'];
  D.scene = root => {
    const { T, put, wood, turned, brass } = Desk, dark = wood('walnut', { coat: .7, turn: 1 }), br = brass(), arch = (m, y1) => { const s = new T.Shape(), q = AR + m; s.moveTo(-q, y1); s.lineTo(-q, AY); s.absarc(0, AY, q, Math.PI, Math.PI * 2, false); s.lineTo(q, y1); s.lineTo(-q, y1); return s; };
    // The scores are painted straight on the wood, as on the old pub boards.
    const face = Desk.top(260, 440, 5, (c, pat) => {
      c.fillStyle = pat('maple', .5, 90); c.fillRect(-130, -220, 260, 440); const cols = { 100: '#a8321f', 75: '#1f5f8c', 60: '#b8691a', 50: '#2f6b52', 30: '#6b4a86', 25: '#8a5a2c' };
      c.strokeStyle = '#5a2c1488'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, AY, AR - 14, Math.PI * 1.02, Math.PI * 1.98); c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const h of HOLES) { const g = c.createRadialGradient(h.x, h.y, 8, h.x, h.y, 24); g.addColorStop(0, cols[h.v]); g.addColorStop(.72, cols[h.v]); g.addColorStop(.74, cols[h.v] + '00'); c.fillStyle = g; c.beginPath(); c.arc(h.x, h.y, 24, 0, 7); c.fill(); c.lineWidth = 1; c.strokeStyle = cols[h.v]; c.beginPath(); c.arc(h.x, h.y, 21.5, 0, 7); c.stroke(); c.font = '600 11px Outfit, Figtree, sans-serif'; c.fillStyle = cols[h.v]; c.fillText(h.v, h.x, h.y + 28.5); }
      SLOT.forEach((v, i) => { const x = X0 + SW * i; c.fillStyle = ['#c9832e', '#2f6b52', '#a8321f'][Math.min(i, 5 - i)] + '55'; c.fillRect(x, BOT - SH - 4, SW, SH + 4); c.fillStyle = '#3a1d0c'; c.font = '600 14px Outfit, Figtree, sans-serif'; c.fillText(v, x + SW / 2, BOT - SH + 6); });
      c.fillStyle = '#5a2c1422'; c.fillRect(X1, -58, X2 - X1, 260);
    });
    const plane = new T.ShapeGeometry(arch(1, BOT + 30), 64), lac = Desk.phy({ map: face, roughness: .36, clearcoat: .8, clearcoatRoughness: .08 }), uv = plane.attributes.uv, ps = plane.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 260 + .5, .5 - ps.getY(i) / 440); const holes = arch(1, BOT + 30); for (const h of HOLES) holes.holes.push(new T.Path().absarc(h.x, h.y, HR, 0, Math.PI * 2, true)); const pg = new T.ShapeGeometry(holes, 64), pu = pg.attributes.uv, pp = pg.attributes.position; for (let i = 0; i < pu.count; i++) pu.setXY(i, pp.getX(i) / 260 + .5, .5 - pp.getY(i) / 440); pg.rotateX(Math.PI / 2); { const ix = pg.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } pg.computeVertexNormals(); } put(root, pg, lac, 0, 0, 0, 2);
    const cup = turned([[HR + .6, .15], [HR, .5], [HR - .6, .1], [HR - .9, -1.5], [HR - 2.4, -4], [0, -5]], 40); for (const h of HOLES) { put(root, cup, dark, h.x, 0, h.y, 2); put(root, new T.TorusGeometry(HR + .3, .7, 10, 48).rotateX(Math.PI / 2), br, h.x, .2, h.y); }
    const rim = arch(15, BOT + 32); rim.holes.push(arch(0, BOT + 18)); put(root, Desk.slab(rim, 13, 38, 3), dark); put(root, Desk.slab(arch(6, BOT + 28), -5.2, 18, 1), dark);
    const bar = (x1, y1, x2, y2, w, h, m) => { const l = Math.hypot(x2 - x1, y2 - y1), q = put(root, Desk.planar(G3.rbox(l + w, h, w, Math.min(w, h) * .3)), m, (x1 + x2) / 2, h / 2 - .2, (y1 + y2) / 2); q.rotation.y = -Math.atan2(y2 - y1, x2 - x1); };
    bar(X1, -58, X1, BOT + 4, 2.4, 11, dark); bar(X0 - 2, BOT + 2.5, X1, BOT + 2.5, 3.4, 9, dark); for (let i = 1; i < 6; i++) bar(X0 + SW * i, BOT, X0 + SW * i, BOT - SH, 1.8, 8, br); RAILS.forEach(q => bar(...q, 1.8, 9, br));
    const gate = new T.Group(); gate.position.set(X1, 0, -58); { const l = Math.hypot(GATE[2] - GATE[0], GATE[3] - GATE[1]), q = put(gate, Desk.planar(G3.rbox(l, 7, 1.2, .4)), br, l / 2, 4, 0); void q; } root.add(gate);
    const one = turned([[1.35, -1], [1.35, 9.6], [1.7, 10.2], [1.7, 11], [1.1, 11.8], [0, 12]], 16), pins = new T.InstancedMesh(one, br, PINS.length); pins.castShadow = true; pins.receiveShadow = true; PINS.forEach(([x, y], i) => pins.setMatrixAt(i, G3.place(x, 0, y))); root.add(pins);
    const rod = new T.Group(), rx = (X1 + X2) / 2; put(rod, new T.CylinderGeometry(2, 2, 46, 20).rotateX(Math.PI / 2), br, 0, 0, 24); put(rod, new T.CylinderGeometry(5.2, 5.2, 4, 28).rotateX(Math.PI / 2), br, 0, 0, 2); const knob = new T.SphereGeometry(7.4, 32, 24); put(rod, Desk.planar(knob), wood('cherry', { coat: 1, cr: .06 }), 0, 0, 52); for (let i = 0; i < 9; i++) put(rod, new T.TorusGeometry(3.7, .55, 8, 24), br, 0, 0, 6 + i * 2.6).userData.c = i; rod.position.set(rx, 5.8, BOT); root.add(rod);
    Desk.w.ao(0, 5, 260, 440, 14, .7, root).position.y = -25.7;
    return { rod, gate, pins, flash: PINS.map(() => 0), q: Array.from({ length: 34 }, () => new T.Quaternion()) };
  };
  D.paint = c => {
    const { g, kit, sim, am, S, now, dt } = c, T = Desk.T, col = (s, k) => (s ? BLU : AMB)[k % 4], n = S.seats.length; let i = 0; Desk.clear(); const num = [0, 0];
    const lay = (x, y, s, k, sunk, q) => { if (i < 34) Desk.marble(i, x, sunk ? R - 3.2 : R, y, R, col(s, k), { kind: s ? 2 : 1, q: q || kit.q[i] }); i++; };
    const live = sim ? sim.b.slice(0, -1) : g.b.map(p => ({ x: p[0], y: p[1], meta: p })); for (const o of live) { const s = o.meta[2]; lay(o.x, o.y, s, num[s]++, o.meta[3]); }
    const s = sim ? sim.b.at(-1).meta[2] : g.t, back = sim ? 0 : c.aiming ? am[2] * 16 : 0;
    if (sim) { const o = sim.b.at(-1); Desk.spin(kit.q[33], o, dt); lay(o.x, o.y, s, num[s]++, o.cup, kit.q[33]); } else if (g.left[s] > 0 && g.sub !== 'over') { kit.q[33].identity(); lay((X1 + X2) / 2, BOT - R + back, s, num[s]++); }
    for (let p = 0; p < n; p++) for (let k = num[p]; k < S.opt.d; k++) lay(p ? X1 - 7 - (S.opt.d - 1 - k) * 12.6 : X0 + 7 + (S.opt.d - 1 - k) * 12.6, BOT + 11.5, p, k);
    kit.rod.position.z = BOT + back + (sim && sim.t < .12 ? -5 * Math.sin(sim.t / .12 * Math.PI) : 0); const open = sim && !sim.b.at(-1).gate && sim.t < 6, a = open ? -1.36 : Math.atan2(GATE[3] - GATE[1], GATE[2] - GATE[0]); kit.gate.rotation.y += (-a - kit.gate.rotation.y) * (1 - Math.exp(-dt * 14));
    // Pins shiver when they are struck.
    let any = 0; kit.flash.forEach((f, k) => { if (f <= 0) return; any = 1; kit.flash[k] = Math.max(0, f - dt * 3); const w = Math.sin(now / 9 + k) * kit.flash[k] * .09; kit.pins.setMatrixAt(k, G3.place(PINS[k][0], 0, PINS[k][1], w, 0, w)); }); if (any) kit.pins.instanceMatrix.needsUpdate = true; void T;
  };
}
