'use strict';
// Carrom: flick a heavy striker and send your wooden coins into the four corner pockets.
{
  const HB = 140, RC = 6.9, RS = 9, PK = 12.4, PC = HB - 11.6, LINE = 104, { r3, clamp } = U, HOLES = [[-PC, -PC], [PC, -PC], [-PC, PC], [PC, PC]];
  const WORLD = { r: RC, mu: 250, e: .9, dt: 1 / 500, max: 12, segs: [[-HB, -HB, HB, -HB, .7], [-HB, HB, HB, HB, .7], [-HB, -HB, -HB, HB, .7], [HB, -HB, HB, HB, .7]], body(o) { if (o.meta?.[2] === 3) { o.r = RS; o.ms = 1.8; } }, after(sim, o) {
    for (let i = 0; i < 4; i++) { const h = HOLES[i], dx = o.x - h[0], dy = o.y - h[1]; if (dx * dx + dy * dy < (PK - 1.6) * (PK - 1.6)) { o.on = false; o.hole = i + 1; sim.ev.push(['h', 0, o.x, o.y, o.i, i]); return; } }
  } };
  // A coin is [x, y, whose (2 is the queen), which one].
  const rack = n => { const d = RC * 2 + .3, b = [[0, 0, 2, 0]], id = [1, n + 1]; const add = (x, y, s) => b.push([r3(x), r3(y), s, id[s]++]); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(Math.cos(a) * d, Math.sin(a) * d, i % 2); } for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q = i % 2 ? Math.sqrt(3) * d : 2 * d; if (n > 6 || i % 2 === 0) add(Math.cos(a) * q, Math.sin(a) * q, n > 6 ? (i % 4 < 2 ? 1 : 0) : i / 2 % 2 ? 0 : 1); } return b; };
  const free = (g, x, y, gap) => g.b.every(p => Math.hypot(p[0] - x, p[1] - y) > gap);
  const D = Shots({
    id: 'carrom', title: 'Carrom', line: 'Flick your coins into the corner pockets', min: 2, max: 2, place: 76, R: RS, flip: true, disc: true, WORLD, HOLES, tail: .7,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'd', label: 'Coins each', v: [[6, '6'], [9, '9']], d: 6 }],
    how: ['Pull back and let go to flick the striker. Slide it along your line first to find a good angle.', 'Pocket one of your own coins for a point and another go.', 'The golden queen in the middle counts as three. Either player may take her.', 'If the striker drops in, one of your coins comes back to the middle.', 'First to 6 wins, or first to 9 in the longer game.'],
    miss: [[.045, .12], [.018, .06], [.005, .02]],
    speed: p => 90 + 820 * Math.pow(p, 1.3),
    from(g, s, pl) { const y = s ? -LINE : LINE, x = clamp(pl, -76, 76); for (let k = 0; k < 90; k++) { const q = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2; if (Math.abs(q) <= 80 && free(g, q, y, RS + RC + .4)) return [q, y]; } return [x, y]; },
    idle: g => [0, g.t ? Math.PI / 2 : -Math.PI / 2, 0],
    deal(S, g) { g.t = S.no % 2; g.goal = S.opt.d; g.b = rack(S.opt.d); g.got = [[], []]; g.q = -1; },
    sim: (g, sh) => new Sim(WORLD, [...g.b, [sh.x, sh.y, 3, -1]]).kick(g.b.length, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, foul = !!sim.b[sim.b.length - 1].hole, keep = []; let own = 0, other = 0, queen = false; for (const o of sim.b) { const [, , w, id] = o.meta; if (w === 3) continue; if (!o.hole) { keep.push([r3(o.x), r3(o.y), w, id]); continue; } if (w === 2) { g.q = s; queen = true; } else { g.got[w].push(id); if (w === s) own++; else other++; } } g.b = keep;
      if (foul && g.got[s].length) { const id = g.got[s].pop(); let x = 0, y = 0; for (let k = 0; k < 200 && !free(g, x, y, RC * 2 + .2); k++) { const a = k * 2.4, q = 2.6 * Math.sqrt(k); x = Math.cos(a) * q; y = Math.sin(a) * q; } g.b.push([r3(x), r3(y), s, id]); }
      g.sc = [0, 1].map(i => g.got[i].length + (g.q === i ? 3 : 0)); const done = g.sc[s] >= g.goal ? s : g.sc[1 - s] >= g.goal ? 1 - s : -1;
      g.msg = foul ? `The striker dropped in.${own || g.sc[s] || g.got[s].length ? ' One coin comes back.' : ''}` : queen ? `${who(S, s, 'takes')} the queen! 3 points` : own > 1 ? `${own} in one flick!` : own ? 'In the pocket. Go again.' : other ? `That one was ${whose(S, 1 - s) === 'Your' ? 'yours' : whose(S, 1 - s)}.` : '';
      if (done >= 0) { g.win = done; g.sub = 'over'; g.rl = 1.8; } else if (foul || !own && !queen) g.t = 1 - s;
    },
    next(S) { S.ph = 'end'; },
    plans(g, s, lvl) {
      const out = [], pls = lvl ? [-72, -48, -24, 0, 24, 48, 72] : [-50, 0, 50]; for (const [x, y, w] of g.b) { if (w === 1 - s) continue; for (const [hx, hy] of HOLES) { const l = Math.hypot(hx - x, hy - y) || 1, ux = (hx - x) / l, uy = (hy - y) / l, gx = x - ux * (RC + RS), gy = y - uy * (RC + RS); if (Math.abs(gx) > HB - RS || Math.abs(gy) > HB - RS) continue; for (const pl of pls) { const [fx, fy] = D.from(g, s, pl), d = Math.hypot(gx - fx, gy - fy), c = ((gx - fx) * ux + (gy - fy) * uy) / d; if (c < .3) continue; const a = Math.atan2(gy - fy, gx - fx), hard = (l + d * .6) / (c * c); for (const p of [.42 + l / 700, .66]) out.push([hard + (p > .5 ? 20 : 0), [pl, a, clamp(p, .3, 1)]]); } } }
      out.sort((a, b) => a[0] - b[0]); const l = out.slice(0, [26, 80, 150][lvl]).map(q => q[1]); for (const pl of [-40, 0, 40]) { const [x, y] = D.from(g, s, pl), t = g.b.find(p => p[2] !== 1 - s) || [0, 0]; l.push([pl, Math.atan2(t[1] - y, t[0] - x), .8]); } return l;
    },
    rate(g, s, sim) { let v = 0; for (const o of sim.b) { const w = o.meta[2]; if (o.hole) v += w === 3 ? -16 : w === 2 ? 26 : w === s ? 10 : -9; else if (w === s) v += Math.max(0, 40 - Math.min(...HOLES.map(h => Math.hypot(h[0] - o.x, h[1] - o.y)))) * .03; } return v; },
    hint: (S, g, s) => (g.q < 0 && g.n > 3 ? 'The golden queen is worth three.' : `Pocket your ${s ? 'teal' : 'rose'} coins.`),
    pips: (S, g, i) => ({ n: g.goal, on: Math.min(g.goal, g.sc[i]), note: g.q === i ? 'queen' : '' }), unit: 'Points',
  });
  D.mid = (S, g) => `First to ${g.goal}`; D.look = { hits: 2, after: 58, len: 480 };

  // ---- the board ---------------------------------------------------------------
  const M = 22, H = 4; D.desk = { ground: 24, over: 240, props: { lantern: [332, -128, .3], cup: [350, 96], fern: [-330, -198], jar: [-336, 110], plums: null, leaves: [-250, 232], string: [0, -292] }, foc: [168, 40, 168], box: [[-HB - M, 0, -HB - M], [HB + M, 0, -HB - M], [-HB - M, 0, HB + M], [HB + M, 0, HB + M]], pitch: .98 };
  D.scene = root => {
    const { T, put, wood, brass } = Desk, W = HB * 2, face = Desk.top(W, W, 6, (c, pat) => {
      c.fillStyle = pat('maple', .5); c.fillRect(-HB, -HB, W, W); const line = (w, col, f) => { c.beginPath(); f(); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }, ink = '#3a1a2c', red = '#a83a50';
      for (let k = 0; k < 4; k++) { c.save(); c.rotate(k * Math.PI / 2); for (const y of [LINE - 9, LINE + 9]) line(y > LINE ? 2.4 : 1, ink, () => { c.moveTo(-84, y); c.lineTo(84, y); }); for (const x of [-84, 84]) { c.beginPath(); c.arc(x, LINE, 9, 0, 7); c.fillStyle = red; c.fill(); line(1.4, ink, () => c.arc(x, LINE, 9, 0, 7)); c.beginPath(); c.arc(x, LINE, 4.6, 0, 7); c.fillStyle = '#f2d8a6'; c.fill(); } c.rotate(Math.PI / 4); line(1.2, ink, () => { c.moveTo(0, 62); c.lineTo(0, 148); }); line(1.2, ink, () => c.arc(0, 62, 11, -.5, Math.PI + .5, true)); c.beginPath(); c.moveTo(-4, 142); c.lineTo(4, 142); c.lineTo(0, 153); c.fillStyle = ink; c.fill(); c.restore(); }
      line(2.6, ink, () => c.arc(0, 0, 44, 0, 7)); line(1, red, () => c.arc(0, 0, 40, 0, 7)); for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * Math.PI / 8); c.beginPath(); c.moveTo(0, -38); c.quadraticCurveTo(6, -24, 0, -10); c.quadraticCurveTo(-6, -24, 0, -38); c.fillStyle = i % 2 ? '#a83a5088' : '#2f7f7888'; c.fill(); c.restore(); } line(1.4, ink, () => c.arc(0, 0, RC + 1, 0, 7));
    });
    const sh = Desk.path([[-HB - 4, -HB - 4], [HB + 4, -HB - 4], [HB + 4, HB + 4], [-HB - 4, HB + 4]]); for (const [x, y] of HOLES) { const h = new T.Path(); h.absarc(x, y, PK, 0, Math.PI * 2, true); sh.holes.push(h); }
    const fg = new T.ShapeGeometry(sh, 40).rotateX(Math.PI / 2), p = fg.attributes.position, uv = fg.attributes.uv, nn = fg.attributes.normal; for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / W + .5, .5 - p.getZ(i) / W); nn.setXYZ(i, 0, 1, 0); } { const ix = fg.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } put(root, fg, Desk.phy({ map: face, roughness: .3, clearcoat: .95, clearcoatRoughness: .06 }), 0, 0, 0, 2);
    Desk.tray(root, W, W, 9, null, 24, wood('walnut', { coat: .85 }), { m: M, q: 2 }); put(root, new T.BoxGeometry(W + 6, 6, W + 6), Desk.std({ color: '#1a0f1e', roughness: 1 }), 0, -20.6, 0, 2);
    const well = new T.LatheGeometry([[PK + .1, .1], [PK - .5, -3], [PK - 1.4, -17], [0, -17.2]].map(q => new T.Vector2(...q)), 40), dark = Desk.std({ color: '#231326', roughness: .9, side: T.DoubleSide }), lip = new T.TorusGeometry(PK + .5, .9, 12, 56).rotateX(Math.PI / 2), br = brass(); for (const [x, y] of HOLES) { put(root, well, dark, x, 0, y, 2); put(root, lip, br, x, .3, y); }
    const mk = (R, h, c, k) => { const m = Desk.puck(R, h, c, k); root.add(m); m.visible = false; return m; }; return { sets: [Array.from({ length: 9 }, () => mk(RC, H, '#ee5c70', 'ash')), Array.from({ length: 9 }, () => mk(RC, H, '#35b9a8', 'ash')), [mk(RC, H, '#ffd57c', 'maple')]], hit: mk(RS, 4.6, '#f7ead2', 'maple') };
  };
  D.reset = kit => { kit.sets.flat().forEach(m => { m.visible = false; m._t = null; }); };
  D.paint = c => {
    const { g, kit, sim, am, sg, dt } = c, live = [], n = g.goal, at = (m, p, hard) => { Desk.glide(m, p && [p[0] * sg, p[1], p[2] * sg], hard, dt); if (p && p[1] > -2 && p[1] < 3) live.push([m.position.x, m.position.z, m === kit.hit ? RS : RC]); };
    const fall = b => { const t = Math.min(1, (sim.t - (b.t0 ??= sim.t)) * 6), h = HOLES[b.hole - 1]; return [b.x + (h[0] - b.x) * t, -14 * t * t, b.y + (h[1] - b.y) * t]; };
    kit.sets.forEach((l, w) => l.forEach((m, k) => {
      const id = w === 2 ? 0 : w * n + k + 1; if (w < 2 && k >= n) { m.visible = false; return; } const b = sim?.b.find(o => o.meta[3] === id), q = g.b.find(p => p[3] === id); if (b) return at(m, b.on ? [b.x, 0, b.y] : fall(b), true); if (q) return at(m, [q[0], 0, q[1]], false);
      const s = w === 2 ? g.q : w, i = w === 2 ? 0 : g.got[w].indexOf(id) + (g.q === w ? 1 : 0), z = s ? -1 : 1; at(m, [z * (-112 + i * 17), 9, z * (HB + M / 2)], false);
    }));
    const b = sim?.b[sim.b.length - 1]; if (b) at(kit.hit, b.on ? [b.x, 0, b.y] : fall(b), true); else if (c.aiming) { const [x, y] = D.from(g, g.t, am[0]); at(kit.hit, [x, 0, y], false); } else at(kit.hit, [0, 0, (g.t ? -1 : 1) * LINE], false); Desk.discs(live);
  };
}
