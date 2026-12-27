'use strict';
// Stepping stones: join your two banks before the other side joins theirs. It can never end in a draw.
{
  const maps = {}, map = n => { if (maps[n]) return maps[n]; const N = [], P = [], s = [0, 0, 0, 0, 0, 46, 0, 35, 0, 28][n]; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { P.push([(c + (r % 2 ? .5 : 0) - (n - .5) / 2) * s, (r - (n - 1) / 2) * s * .866]); const o = r % 2, l = []; for (const [y, x] of [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]) if (x >= 0 && y >= 0 && x < n && y < n) l.push(y * n + x); N.push(l); } const end = [0, 1].map(k => P.map((_, i) => { const v = k ? Math.floor(i / n) : i % n; return v === 0 ? 1 : v === n - 1 ? 2 : 0; })); return maps[n] = { n, N, P, s, end }; };
  // Water pressure between a side's two banks: easy to cross means a lot flows. Side 0 joins left and right, side 1 top and bottom.
  const flow = (M, b, s, cur) => {
    const L = b.length, V = new Float64Array(L), g = new Float64Array(L * 6), e = new Float64Array(L), w = new Float64Array(L), res = k => (b[k] === s ? .06 : 1); for (let k = 0; k < L; k++) { if (b[k] === 1 - s) continue; const r = res(k), l = M.N[k]; for (let i = 0; i < l.length; i++) if (b[l[i]] !== 1 - s) w[k] += g[k * 6 + i] = 1 / (r + res(l[i])); if (M.end[s][k]) w[k] += e[k] = 1 / r; const q = s ? Math.floor(k / M.n) : k % M.n; V[k] = 1 - (q + .5) / M.n; }
    for (let it = 0; it < 34; it++) for (let j = 0; j < L; j++) { const k = it % 2 ? L - 1 - j : j; if (!w[k]) continue; const l = M.N[k]; let t = M.end[s][k] === 1 ? e[k] : 0; for (let i = 0; i < l.length; i++) t += g[k * 6 + i] * V[l[i]]; V[k] += (t / w[k] - V[k]) * 1.55; }
    let c = 0; for (let k = 0; k < L; k++) if (M.end[s][k] === 1) c += e[k] * (1 - V[k]); if (cur) for (let k = 0; k < L; k++) { const l = M.N[k]; let t = e[k] * Math.abs(V[k] - (M.end[s][k] === 1 ? 1 : 0)); for (let i = 0; i < l.length; i++) t += g[k * 6 + i] * Math.abs(V[k] - V[l[i]]); cur[k] += t; } return Math.max(1e-6, c);
  };
  const path = (M, b, s) => { const from = new Map(), q = []; b.forEach((v, k) => { if (v === s && M.end[s][k] === 1) { from.set(k, -1); q.push(k); } }); for (let i = 0; i < q.length; i++) { const k = q[i]; if (M.end[s][k] === 2) { const out = []; for (let x = k; x >= 0; x = from.get(x)) out.push(x); return out; } for (const j of M.N[k]) if (b[j] === s && !from.has(j)) { from.set(j, k); q.push(j); } } return null; };
  const judge = (M, b, s) => (path(M, b, s) ? 60 : path(M, b, 1 - s) ? -60 : Math.log(flow(M, b, s) / flow(M, b, 1 - s)));
  const D = Turns({
    id: 'hex', title: 'Stepping stones', line: 'Join your two river banks', min: 2, max: 2, pace: 1, map, path,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'n', label: 'Pond', v: [[5, 'Small'], [7, 'Medium'], [9, 'Large']], d: 7 }],
    how: ['Take turns setting one stone in any empty place.', 'Orange joins the left bank to the right. Blue joins the top bank to the bottom.', 'The first unbroken path of touching stones wins. Stones never move.', 'Two of your stones with two shared gaps between them are as good as joined: if one gap is filled, use the other.'],
    deal(S, g) { g.b = Array(S.opt.n ** 2).fill(-1); g.t = S.no % 2; g.last = -1; g.n = 0; },
    move(S, g, s, a) { if (a.t !== 'set' || g.b[a.k] !== -1) return false; g.b[a.k] = s; g.last = a.k; g.t = 1 - s; const p = path(map(S.opt.n), g.b, s); if (p) { g.road = p; g.win = s; g.fin = 1; } D.wait(g, p ? 2.4 : .3); return true; },
    next(S, g) { if (g.fin) S.ph = 'end'; },
    think(g, s, lvl, S) {
      const M = map(S.opt.n), b = g.b.slice(), list = b.flatMap((v, k) => (v < 0 ? [k] : [])), mid = k => Math.hypot(...M.P[k]) / M.s / M.n;
      const f = k => { b[k] = s; let v = judge(M, b, s); if (lvl === 2 && v < 50) { const cur = new Float64Array(b.length); flow(M, b, s, cur); flow(M, b, 1 - s, cur); const rep = list.filter(j => j !== k).sort((x, y) => cur[y] - cur[x]).slice(0, 7); for (const j of rep) { b[j] = 1 - s; v = Math.min(v, judge(M, b, s)); b[j] = -1; } } b[k] = -1; return v * 10 - (g.n < 2 ? mid(k) * 8 : 0); };
      const o = sift(list, f, [9, 1.6, .3][lvl]), out = { move: null, step: ms => { const d = o.step(ms); out.move = { t: 'set', k: o.move }; return d; } }; return out;
    },
    hint: (S, g) => (g.t ? 'Join the top bank to the bottom.' : 'Join the left bank to the right.'), pips: (S, g, i) => ({ n: 0, on: 0, note: i ? 'top to bottom' : 'left to right' }), unit: '',
  });
  D.mid = (S, g) => U.plural(g.b.filter(v => v >= 0).length, 'stone'); D.why = (S, g) => `The path took ${U.plural(g.road?.length || 0, 'stone')}.`; D.num = (S, g, i) => g.b.filter(v => v === i).length || 0;

  // ---- the pond -----------------------------------------------------------------------------
  const W = 266, H = 234; D.desk = { ground: 22, over: 210, props: { mug: [312, -120], books: [344, 124], plant: [-306, -186], note: [-342, 120], vase: [358, -256], coins: [224, 214], pencil: null }, foc: [150, 50, 130], box: [[-156, 0, -138], [156, 0, -138], [-156, 0, 140], [156, 0, 140]], pitch: .96 };
  D.scene = root => {
    const { T, put, wood } = Desk, face = Desk.top(W, H, 3.6, c => { const g = c.createLinearGradient(-W / 2, -H / 2, W / 2, H / 2); g.addColorStop(0, '#2f8f94'); g.addColorStop(1, '#1f6f80'); c.fillStyle = g; c.fillRect(-W / 2, -H / 2, W, H); const r = U.rng(7); c.lineCap = 'round'; for (let i = 0; i < 70; i++) { const x = (r() - .5) * W, y = (r() - .5) * H, l = 10 + r() * 26; c.strokeStyle = `rgba(220,250,245,${.05 + r() * .1})`; c.lineWidth = .7 + r(); c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x - l / 2, y - 3, x, y); c.quadraticCurveTo(x + l / 2, y + 3, x + l, y); c.stroke(); } });
    put(root, new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), Desk.phy({ map: face, roughness: .12, clearcoat: 1, clearcoatRoughness: .04 }), 0, 0, 0, 2); Desk.tray(root, W, H, 7, null, 22, wood('walnut', { coat: .7 }), { m: 15, q: 5 });
    // Painted banks: a long mound on each side in the colour of whoever joins it.
    const bank = (x, z, l, up, col) => { const g = new T.CapsuleGeometry(6, l, 8, 24).rotateZ(Math.PI / 2); if (up) g.rotateY(Math.PI / 2); g.scale(1, .7, 1); put(root, g, Desk.phy({ color: col, roughness: .3, clearcoat: .8 }), x, 1, z); }; for (const k of [-1, 1]) { bank(k * (W / 2 - 7), 0, H - 44, 1, '#ee8a2a'); bank(0, k * (H / 2 - 7), W - 44, 0, '#2f86e6'); }
    const geo = new T.SphereGeometry(1, 40, 24), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .045 * Math.sin(x * 3 + 1) + .035 * Math.sin(z * 4 + x * 2); p.setXYZ(i, x * k, Math.sign(y) * Math.abs(y) ** .8 * .42, z * k); } geo.computeVertexNormals();
    const skin = G3.tex(256, 256, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); const r = U.rng(3); for (let i = 0; i < 900; i++) { c.fillStyle = r() < .5 ? 'rgba(60,40,30,.10)' : 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(r() * w, r() * w, .6 + r() * 2.4, 0, 7); c.fill(); } }), im = (g, m, n) => { const q = new T.InstancedMesh(g, m, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.count = 0; root.add(q); return q; };
    return { stone: im(geo, Desk.phy({ map: skin, roughness: .5, clearcoat: .35, clearcoatRoughness: .3 }), 81), pit: im(new T.CylinderGeometry(1, 1, .5, 6), Desk.phy({ color: '#6fc3c0', roughness: .2, clearcoat: 1, transparent: true, opacity: .32 }), 81), up: [], n: 0, cur: 24, seen: 0 };
  };
  D.reset = kit => { kit.up = []; kit.n = 0; kit.seen = 0; };
  D.paint = c => {
    const { g, kit, dt, now, demo, S } = c, M = map(S.opt.n), T = Desk.T, col = kit.col ||= new T.Color(), R = M.s * .47; Desk.clear(); if (kit.n !== M.n) { kit.n = M.n; kit.pit.castShadow = false; M.P.forEach(([x, z], i) => kit.pit.setMatrixAt(i, G3.place(x, .2, z, 0, 0, 0, M.s * .54, 1, M.s * .54))); kit.pit.count = M.P.length; kit.pit.instanceMatrix.needsUpdate = true; kit.cur = M.P.length >> 1; }
    let n = 0; const disc = []; g.b.forEach((v, i) => { if (v < 0) { kit.up[i] = undefined; return; } if (kit.up[i] === undefined) { kit.up[i] = kit.seen ? 1 : 0; if (kit.seen && !demo) kit.snd = .3; } const u = kit.up[i] = Math.max(0, kit.up[i] - dt / .34), [x, z] = M.P[i]; kit.stone.setMatrixAt(n, G3.place(x, R * .3 + u * u * 60, z, 0, i * 2.4, 0, R)); kit.stone.setColorAt(n++, col.set(v ? ['#3f86cf', '#4f95d8', '#3578bd'][i % 3] : ['#e98a3c', '#f09a4c', '#dd7a2e'][i % 3])); if (!u) disc.push([x, z, R * .9]); });
    kit.seen = 1; kit.stone.count = n; kit.stone.instanceMatrix.needsUpdate = true; if (kit.stone.instanceColor) kit.stone.instanceColor.needsUpdate = true; Desk.discs(disc.slice(-30)); if (kit.snd && (kit.snd -= dt) <= 0) { kit.snd = 0; Tune.clack(170, 0); Tune.plip(0); }
    if (demo || (S.ph !== 'play' && !g.road)) return; if (g.road) { const k = Math.min(g.road.length, Math.floor((now - (kit.won ||= now)) / 110) + 1); Tap.dots(g.road.slice(-k).map(i => [M.P[i][0], R * .9, M.P[i][1], M.s * .1]), [2.6, 2.3, 1.5], now); return; } kit.won = 0;
    if (c.my && c.kb) c.guide.ring(c.guide.halo, M.P[kit.cur][0], g.b[kit.cur] < 0 ? 1.2 : R * .8, M.P[kit.cur][1], R * .95, '#ffffff', 1, .08); if (g.last >= 0) c.guide.ring(c.guide.mouth, M.P[g.last][0], 1, M.P[g.last][1], R * 1.12, '#fff0c8', .8, .07);
  };
  const spots = S => map(S.opt.n).P.map(([x, z], i) => [i, [x, 1, z]]);
  D.tap = (c, x, z, sx, sy) => { const k = Tap.near(c, sx, sy, spots(c.S), 34); if (k !== null && c.g.b[k] < 0) { c.kit.cur = k; c.act({ t: 'set', k }); } };
  D.key = (c, code) => { const n = Tap.step(c, code, spots(c.S), c.kit.cur); if (n !== undefined) { c.kit.cur = n; return true; } if (code === 'Enter' || code === 'Space') { if (c.g.b[c.kit.cur] < 0) c.act({ t: 'set', k: c.kit.cur }); return true; } };
  D.keysHelp = 'arrows to move, Enter to set a stone, V for top view';
}
