'use strict';
// Marble golf: nine little holes built from felt, wooden rails and things found on a desk.
{
  const R = 6, CUP = 10.5, { r3 } = U, LIMIT = 8;
  const rect = (x0, y0, x1, y1) => [[x0, y1], [x0, y0], [x1, y0], [x1, y1]];
  const block = (kind, x, y, w, h, a = 0) => ({ kind, x, y, w, h, a });
  const COURSE = [
    { name: 'Straight on', par: 2, out: rect(-48, -170, 48, 170), tee: [0, 135], cup: [0, -128], items: [] },
    { name: 'The elbow', par: 2, out: [[-140, 170], [-140, -105], [-85, -160], [140, -160], [140, -72], [-52, -72], [-52, 170]], tee: [-96, 138], cup: [102, -116], items: [] },
    { name: 'Coin stacks', par: 2, out: rect(-85, -170, 85, 170), tee: [0, 138], cup: [0, -128], items: [], pegs: [[0, 18, 13], [-44, -34, 13], [44, -34, 13], [-20, -86, 10], [20, -86, 10]] },
    { name: 'Two dice', par: 2, out: rect(-80, -170, 80, 170), tee: [0, 138], cup: [-38, -130], items: [block('die', -24, -32, 34, 34, .5), block('die', 36, 40, 34, 34, -.3)] },
    { name: 'The hill', par: 2, out: rect(-78, -170, 78, 170), tee: [0, 138], cup: [0, -125], items: [], bumps: [[0, 0, 74, 13]] },
    { name: 'Pencils', par: 3, out: rect(-90, -170, 90, 170), tee: [-45, 138], cup: [45, -132], items: [block('pencil', -32, 48, 116, 9), block('pencil', 32, -44, 116, 9, Math.PI)] },
    { name: 'Round the book', par: 3, out: [[-138, 168], [-138, -112], [-84, -166], [84, -166], [138, -112], [138, 168], [44, 168], [44, -74], [-44, -74], [-44, 168]], tee: [-91, 136], cup: [91, 122], items: [] },
    { name: 'The bowl', par: 2, out: [[-42, 170], [-42, 70], [-112, 10], [-112, -118], [-60, -170], [60, -170], [112, -118], [112, 10], [42, 70], [42, 170]], tee: [0, 140], cup: [0, -72], items: [], pegs: [[0, 22, 12]], bumps: [[0, -72, 92, -11]] },
    { name: 'Home', par: 3, out: [[50, 170], [50, 54], [-140, 54], [-140, -112], [-88, -164], [72, -164], [72, -84], [-54, -84], [-54, -30], [86, -30], [140, 24], [140, 170]], tee: [95, 138], cup: [32, -124], items: [], bumps: [[20, 12, 38, 6]] },
  ].map((h, i) => {
    const loop = p => p.map((a, k) => { const b = p[(k + 1) % p.length]; return [a[0], a[1], b[0], b[1], .72]; });
    h.i = i; h.segs = loop(h.out); for (const o of h.items) { const c = Math.cos(o.a), s = Math.sin(o.a); o.pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [r3(o.x + (a * o.w * c - b * o.h * s) / 2), r3(o.y + (a * o.w * s + b * o.h * c) / 2)]); h.segs.push(...loop(o.pts)); }
    h.pins = (h.pegs || []).map(([x, y, r]) => [x, y, r, .78]);
    h.height = (x, y) => (h.bumps || []).reduce((n, [bx, by, br, bh]) => { const q = 1 - ((x - bx) ** 2 + (y - by) ** 2) / (br * br); return q > 0 ? n + bh * q * q : n; }, 0);
    h.world = { r: R, mu: 122, e: .92, dt: 1 / 500, max: 16, segs: h.segs, pins: h.pins, hill: h.bumps && ((x, y) => { let ax = 0, ay = 0; for (const [bx, by, br, bh] of h.bumps) { const dx = x - bx, dy = y - by, q = 1 - (dx * dx + dy * dy) / (br * br); if (q > 0) { const k = 4 * bh * q / (br * br) * 1150; ax += dx * k; ay += dy * k; } } return ax || ay ? [ax, ay] : null; }), after(sim, o) {
      const dx = h.cup[0] - o.x, dy = h.cup[1] - o.y, d2 = dx * dx + dy * dy; if (d2 > CUP * CUP) return; const v2 = o.vx * o.vx + o.vy * o.vy;
      if (v2 < 62000 && d2 < 72 || v2 < 26000) { o.on = false; o.hole = 1; sim.ev.push(['h', 0, o.x, o.y, o.i]); } else { o.vx += dx * 22 * sim.dt * 10; o.vy += dy * 22 * sim.dt * 10; }
    } };
    return h;
  });
  // Walking distance to the cup from every part of the green, so the computer knows which way round to go.
  function field(h) {
    if (h.field) return h.field; const q = 10, W = 40, H = 44, X = -200, Y = -220, f = new Float32Array(W * H).fill(1e6), ok = new Uint8Array(W * H), open = [];
    const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X + i * q, y = Y + j * q; ok[j * W + i] = inside(h.out, x, y) && !h.items.some(o => inside(o.pts, x, y)) && !h.pins.some(p => Math.hypot(p[0] - x, p[1] - y) < p[2] + 3) ? 1 : 0; }
    const at = Math.round((h.cup[1] - Y) / q) * W + Math.round((h.cup[0] - X) / q); f[at] = 0; open.push(at);
    for (let k = 0; k < open.length; k++) { const c = open[k], cx = c % W, cy = (c - cx) / W; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = cx + dx, y = cy + dy, n = y * W + x, d = f[c] + q * Math.sqrt(dx * dx + dy * dy); if (x < 0 || y < 0 || x >= W || y >= H || !ok[n] || d >= f[n] - .01) continue; f[n] = d; open.push(n); } }
    return h.field = (x, y) => { const i = U.clamp(Math.round((x - X) / q), 0, W - 1), j = U.clamp(Math.round((y - Y) / q), 0, H - 1); let b = 1e6; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = U.clamp(j + dy, 0, H - 1) * W + U.clamp(i + dx, 0, W - 1); b = Math.min(b, f[n] + (dx || dy ? 8 : 0)); } return Math.max(b, Math.hypot(x - h.cup[0], y - h.cup[1])); };
  }
  const hole = g => COURSE[g.h], tee = (h, i, n) => [h.tee[0] + (n > 1 ? (i ? 15 : -15) : 0), h.tee[1]];
  const D = Shots({
    id: 'golf', title: 'Marble golf', line: 'Nine little holes on felt', min: 1, max: 2, alone: true, R, CUP, COURSE, hole, field, tail: .6,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'len', label: 'Course', v: [[3, 'First 3 holes'], [9, 'All 9 holes']], d: 9 }],
    how: ['Pull back anywhere and let go to putt. The dots show where the marble will roll.', 'Use the wooden rails to bank round corners.', 'Hills push the marble away. Bowls draw it in.', `Fewest strokes wins. After ${LIMIT} on one hole you pick up and move on.`],
    miss: [[.10, .17], [.045, .09], [.012, .03]],
    speed: p => 45 + 640 * Math.pow(p, 1.35), from: (g, s) => g.b[s] || [0, 0],
    idle(g) { const [x, y] = g.b[g.t] || [0, 0], h = hole(g), f = field(h); let best = -Math.PI / 2, top = 1e9; for (let k = 0; k < 48; k++) { const a = k * Math.PI / 24, v = f(x + Math.cos(a) * 26, y + Math.sin(a) * 26); if (v < top - .5) { top = v; best = a; } } if (f(x, y) < 90 && top < 1e5) best = Math.atan2(h.cup[1] - y, h.cup[0] - x); return [0, r3(best), 0]; },
    deal(S, g) { g.h = (g.h ?? -1) + 1; const h = hole(g), n = S.seats.length; g.card = g.card || S.seats.map(() => []); g.b = S.seats.map((_, i) => tee(h, i, n)); g.in = S.seats.map(() => 0); g.st = S.seats.map(() => 0); g.t = n > 1 ? g.h % 2 : 0; g.msg = `Hole ${g.h + 1}: ${h.name}. Par ${h.par}.`; },
    sim: (g, sh) => new Sim(hole(g).world, g.b).kick(sh.s, sh.dx, sh.dy, sh.v),
    after(S, g, sim) {
      const s = g.t, h = hole(g); g.st[s]++; g.sc[s]++; let shout = '';
      sim.b.forEach((o, i) => { if (!g.b[i]) return; if (o.hole) { g.b[i] = 0; g.in[i] = 1; const d = g.st[i] - h.par; shout = g.st[i] === 1 ? seatName(S, i) === 'You' ? 'Hole in one!' : `Hole in one, ${seatName(S, i)}!` : `${who(S, i, 'is')} in, ${d < 0 ? 'under par' : d ? `${d} over par` : 'on par'}.`; } else g.b[i] = [r3(o.x), r3(o.y)]; });
      if (g.b[s] && g.st[s] >= LIMIT) { g.b[s] = 0; g.in[s] = 1; shout = `${who(S, s, 'picks')} up after ${LIMIT}.`; } g.msg = shout;
      if (g.in.every(Boolean)) { g.st.forEach((v, i) => g.card[i].push(v)); g.sub = 'over'; g.rl = 3; return; } if (S.seats.length > 1 && !g.in[1 - s]) g.t = 1 - s;
    },
    next(S, g) { if (g.h + 1 >= S.opt.len) winner(S, g, true); else D.deal(S, g); },
    plans(g, s, lvl) { const [x, y] = g.b[s], h = hole(g), a0 = Math.atan2(h.cup[1] - y, h.cup[0] - x), d = Math.hypot(h.cup[0] - x, h.cup[1] - y), pw = v => Math.pow(U.clamp((v - 45) / 640, 0, 1), 1 / 1.35), out = [], reach = pw(Math.sqrt(2 * 122 * (d + 18))); for (const o of [0, .01, -.01, .025, -.025, .05, -.05]) for (const k of [1, 1.12, 1.3]) out.push([0, a0 + o, Math.min(1, reach * k)]); const n = [40, 72, 120][lvl]; for (let i = 0; i < n; i++) for (const p of [.22, .36, .5, .66, .85]) out.push([0, i / n * Math.PI * 2, p]); return out; },
    rate(g, s, sim, m) { const o = sim.b[s], h = hole(g); if (o.hole) return 1000 - m[2] * 20; const other = sim.b[1 - s]; return -field(h)(o.x, o.y) - m[2] * 4 - (other?.hole && g.b[1 - s] ? 90 : 0); },
    hint: (S, g) => `Par ${hole(g).par}. Stroke ${g.st[g.t] + 1}.`,
    pips: (S, g, i) => ({ n: 0, on: 0, note: g.in[i] ? `In after ${g.st[i]}` : g.st[i] ? U.plural(g.st[i], 'stroke') : 'On the tee' }), unit: 'Strokes', low: true,
    result: (S, g) => ({ extra: ['Par', () => COURSE.slice(0, S.opt.len).reduce((n, h) => n + h.par, 0)] }), best: (S, g) => g.sc[0], bestText: v => `Best round ${v}`, bestKey: S => S.opt.len,
  });

  // ---- the course --------------------------------------------------------------------
  D.mid = (S, g) => `Hole ${g.h + 1} of ${S.opt.len}`;
  D.desk = { ground: 13, over: 230, props: { mug: [262, -110], books: [326, 110], plant: [-262, -196], note: [-352, 80], vase: [330, -250], coins: [196, 250], pencil: null }, foc: [150, 40, 190], box: [[-154, 0, -186], [154, 0, -186], [-154, 0, 186], [154, 0, 186]], pitch: .95 };
  D.look = { hits: 2, after: 46, len: 620 };
  // Push an outline outwards (or inwards) by m, keeping its corners.
  function grow(p, m) { const n = p.length, area = p.reduce((a, q, i) => { const b = p[(i + 1) % n]; return a + q[0] * b[1] - b[0] * q[1]; }, 0), w = area > 0 ? 1 : -1; return p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], e1 = Math.hypot(q[0] - a[0], q[1] - a[1]), e2 = Math.hypot(b[0] - q[0], b[1] - q[1]), n1 = [(q[1] - a[1]) / e1 * w, -(q[0] - a[0]) / e1 * w], n2 = [(b[1] - q[1]) / e2 * w, -(b[0] - q[0]) / e2 * w], k = m / (1 + n1[0] * n2[0] + n1[1] * n2[1]); return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k]; }); }
  function make(h, w) {
    const { T, put, turned } = Desk, root = new T.Group(), m = w.golf ||= { rail: Desk.wood('cherry', { coat: .75 }), base: Desk.wood('walnut'), brass: Desk.brass(), dice: Desk.phy({ color: '#f4efe2', roughness: .3, clearcoat: .8, clearcoatRoughness: .1 }), pip: Desk.std({ color: '#2a2320', roughness: .5 }), flag: Desk.std({ color: '#c8402a', roughness: .8, side: T.DoubleSide }), pole: Desk.std({ color: '#f5f0e4', roughness: .4 }) };
    const rail = Desk.path(grow(h.out, 11)); rail.holes.push(Desk.path(h.out, new T.Path())); put(root, Desk.slab(rail, 8.5, 21, 1.8), m.rail); const base = Desk.path(grow(h.out, 9)), sink = (h.bumps || []).find(b => b[3] < 0), cut = new T.Path(); cut.absarc(...h.cup, sink ? 66 : CUP + 1, 0, Math.PI * 2, true); base.holes.push(cut); put(root, Desk.slab(base, -4, 9, .5), m.base);
    // Felt: a fine grid that follows the hills, cut to the outline by a mask.
    const FW = 320, FH = 400, res = 3, mk = document.createElement('canvas'); mk.width = FW * res; mk.height = FH * res; const c = mk.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, mk.width, mk.height); c.scale(res, res); c.translate(FW / 2, FH / 2); c.fillStyle = '#fff'; c.beginPath(); grow(h.out, 3).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(h.cup[0], h.cup[1], CUP - .4, 0, 7); c.fill(); const mask = new T.CanvasTexture(mk);
    const nx = h.bumps ? 100 : 2, ny = h.bumps ? 125 : 2, g = new T.PlaneGeometry(FW, FH, nx, ny).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h.height(p.getX(i), p.getZ(i))); g.computeVertexNormals(); put(root, g, Desk.felt(['#54785f', '#4d6a86', '#8a6a4e'][Math.floor(h.i / 3)], { alphaMap: mask, alphaTest: .5 }), 0, 0, 0, 2);
    const y0 = h.height(...h.cup); put(root, new T.CylinderGeometry(CUP, CUP - .6, 13, 48, 1, true).translate(0, -6.5, 0), Desk.std({ color: '#2a1a10', roughness: .9, side: T.BackSide }), h.cup[0], y0, h.cup[1], 2); put(root, new T.CircleGeometry(CUP, 32).rotateX(-Math.PI / 2), Desk.std({ color: '#120b07', roughness: 1 }), h.cup[0], Math.max(-12.6, y0 - 11), h.cup[1], 0); put(root, new T.TorusGeometry(CUP, .8, 12, 56).rotateX(Math.PI / 2), m.brass, h.cup[0], y0 + .2, h.cup[1]);
    const flag = new T.Group(); put(flag, new T.CylinderGeometry(.75, .75, 62, 12).translate(0, 31, 0), m.pole); const fg = new T.PlaneGeometry(24, 14, 10, 2).translate(12.6, 54, 0), fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) { const t = (fp.getX(i) - .6) / 24; fp.setY(i, 54 + (fp.getY(i) - 54) * (1 - t * .92)); fp.setZ(i, Math.sin(t * 5) * 1.6 * t); } fg.computeVertexNormals(); put(flag, fg, m.flag); flag.position.set(h.cup[0], y0 - 11, h.cup[1]); root.add(flag);
    for (const [x, y, r] of h.pegs || []) { const n = r > 11 ? 5 : 4, coin = turned([[0, -1.2], [r - .3, -1.2], [r, -.9], [r, .9], [r - .3, 1.2], [r - 1.6, 1.2], [r - 2, .7], [0, .7]], 64); for (let i = 0; i < n; i++) put(root, coin, m.brass, x + Math.sin(i * 2.1 + x) * .5, h.height(x, y) + 1.2 + i * 2.45, y + Math.cos(i * 1.7 + y) * .5); }
    for (const o of h.items) {
      const k = new T.Group(); k.position.set(o.x, 0, o.y); k.rotation.y = -o.a; root.add(k);
      if (o.kind === 'die') { put(k, G3.rbox(o.w, o.w, o.w, 4, 4), m.dice, 0, o.w / 2, 0); const dot = (x, y, z, rx, rz) => { const q = put(k, new T.CylinderGeometry(3, 3, .5, 24), m.pip, x, y, z, 2); q.rotation.set(rx, 0, rz); }, e = o.w / 2 + .02, d = 8.5; for (const [a, b] of [[-d, -d], [d, d], [0, 0], [-d, d], [d, -d]]) dot(a, o.w + .02, b, 0, 0); for (const [a, b] of [[-d, -d], [d, d], [0, 0]]) dot(a, o.w / 2 + b, e, Math.PI / 2, 0); for (const [a, b] of [[-d, d], [d, -d]]) { dot(e, o.w / 2 + a, b, 0, Math.PI / 2); dot(-e, o.w / 2 + a, b, 0, Math.PI / 2); } }
      else { const q = new G3.Kit(), z = 5, l = o.w, seg = (r1, r2, len, col, d, n = 6, kd = 'c') => q.cyl(r1, r2, len, col, d, z, 0, { rz: -Math.PI / 2, n, k: kd }); seg(5, 5, l - 30, '#d99a2b', -3); seg(1.6, 4.9, 14, '#e3c08e', l / 2 - 11, 16, 's'); seg(.2, 1.6, 4, '#2b2b2d', l / 2 - 2, 12, 's'); seg(5.1, 5.1, 7, '#c9c6bd', -l / 2 + 8.5, 24, 'm'); seg(4.8, 4.8, 6, '#d98079', -l / 2 + 2.5, 24, 's'); k.add(q.build(w.pens ||= { s: Desk.std({ vertexColors: true, roughness: .7 }), m: Desk.std({ vertexColors: true, roughness: .3, metalness: .9 }), c: Desk.phy({ vertexColors: true, roughness: .3, clearcoat: .8 }) })); }
    }
    const xs = h.out.map(q => q[0]), ys = h.out.map(q => q[1]); if (h.out.length === 4) Desk.w.ao((xs[0] + xs[2]) / 2, (ys[0] + ys[1]) / 2, xs[2] - xs[0] + 20, Math.abs(ys[1] - ys[0]) + 20, 11, .65, root).position.y = -12.7;
    const box = [[Math.min(...xs) - 14, 0, Math.min(...ys) - 14], [Math.max(...xs) + 14, 0, Math.min(...ys) - 14], [Math.min(...xs) - 14, 0, Math.max(...ys) + 14], [Math.max(...xs) + 14, 0, Math.max(...ys) + 14]]; return { root, flag, box, y0 };
  }
  D.scene = (root, w) => ({ root, w, holes: [], q: [0, 1].map(() => new Desk.T.Quaternion()), at: -1, lift: 0 });
  D.boxOf = (c, kit) => kit.holes[c.g.h]?.box || D.desk.box;
  D.ready = (g, kit) => { if (kit.at === g.h) return; for (const h of kit.holes) if (h) h.root.visible = false; if (!kit.holes[g.h]) { kit.holes[g.h] = make(COURSE[g.h], kit.w); kit.root.add(kit.holes[g.h].root); } kit.holes[g.h].root.visible = true; kit.at = g.h; Desk.refresh(); };
  D.lift = (g, x, y) => hole(g).height(x, y);
  D.paint = c => {
    const { g, kit, sim, dt } = c, h = hole(g), v = kit.holes[g.h]; let near = 0; Desk.clear();
    for (let i = 0; i < c.S.seats.length; i++) {
      const o = sim?.b[i], p = o || (g.b[i] && { x: g.b[i][0], y: g.b[i][1], on: true }); if (!p) continue; if (o) Desk.spin(kit.q[i], o, dt); let y = h.height(p.x, p.y) + R, x = p.x, z = p.y;
      if (o && !o.on) { const t = Math.min(1, (sim.t - (o.t0 ??= sim.t)) * 5); x += (h.cup[0] - x) * t; z += (h.cup[1] - z) * t; y = v.y0 + R - 13 * t * t; near = 1; } else if (o && !o.meta) continue;
      if (Math.hypot(x - h.cup[0], z - h.cup[1]) < 46) near = 1; Desk.marble(i, x, y, z, R, i ? '#1c62c8' : '#f08a10', { kind: i ? 2 : 1, q: kit.q[i] });
    }
    kit.lift += ((near ? 1 : 0) - kit.lift) * (1 - Math.exp(-dt * 7)); v.flag.position.y = v.y0 - 11 + kit.lift * 58;
  };
}
