'use strict';
// Marble solitaire: jump one marble over another into an empty hole and lift out the one you jumped. Try to leave just one.
{
  const CELLS = []; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) < 2 || Math.abs(y) < 2) CELLS.push([x, y]);
  const id = (x, y) => CELLS.findIndex(c => c[0] === x && c[1] === y), MOVES = [], MID = id(0, 0);
  CELLS.forEach(([x, y], f) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = id(x + dx, y + dy), t = id(x + 2 * dx, y + 2 * dy); if (o >= 0 && t >= 0) MOVES.push([f, o, t]); } });
  const SHAPES = [
    ['Classic, 32 marbles', '..###..|..###..|#######|###o###|#######|..###..|..###..'],
    ['Diamond, 24', '..o#o..|..###..|o#####o|###o###|o#####o|..###..|..o#o..'],
    ['Pyramid, 16', '..ooo..|..o#o..|oo###oo|o#####o|#######|..ooo..|..ooo..'],
    ['Fireplace, 11', '..###..|..###..|oo###oo|oo#o#oo|ooooooo|..ooo..|..ooo..'],
    ['Little cross, 6', '..ooo..|..o#o..|oo###oo|ooo#ooo|ooo#ooo|..ooo..|..ooo..'],
  ].map(([n, s]) => ({ n, p: s.split('|').flatMap((r, j) => [...r].flatMap((c, i) => { const k = id(i - 3, j - 3); return k < 0 ? [] : [[k, c === '#' ? 1 : 0]]; })).sort((a, b) => a[0] - b[0]).map(x => x[1]) }));
  const legal = p => MOVES.filter(([f, o, t]) => p[f] && p[o] && !p[t]), count = p => p.reduce((n, v) => n + (v ? 1 : 0), 0);
  // Searches for a way down to one marble, a little at a time. 'none' means every line was tried and none works.
  function solver(p0) {
    const seen = new Set(), key = p => { let a = 0; for (let i = 0; i < 33; i++) a = a * 2 + (p[i] ? 1 : 0); return a; }, p = p0.map(v => (v ? 1 : 0)), stack = [];
    // Clear the arms first: marbles far out are the ones that get stranded.
    const cost = q => q.reduce((n, v, i) => { if (!v) return n; const [x, y] = CELLS[i], a = Math.max(Math.abs(x), Math.abs(y)); return n + (a === 3 ? 4 : a === 2 ? 1.2 : 0) + (Math.abs(x) + Math.abs(y) === 4 ? 2 : 0); }, 0);
    const open = () => { const l = legal(p).map(m => { const [f, o, t] = m; p[f] = p[o] = 0; p[t] = 1; const c = cost(p); p[f] = p[o] = 1; p[t] = 0; return [c, m]; }); l.sort((a, b) => a[0] - b[0]); return { l: l.map(x => x[1]), i: 0 }; };
    let left = count(p); if (left < 2) return { step: () => 'done', path: [] }; stack.push(open()); const out = { path: null, nodes: 0, step(ms) {
      const t0 = performance.now(); while (stack.length) {
        const s = stack.at(-1); if (s.i >= s.l.length) { stack.pop(); if (!stack.length) break; const b = stack.at(-1), [f, o, t] = b.l[b.i - 1]; p[f] = p[o] = 1; p[t] = 0; left++; continue; }
        const [f, o, t] = s.l[s.i++]; p[f] = p[o] = 0; p[t] = 1; left--; out.nodes++;
        if (left === 1) { out.path = stack.map(q => q.l[q.i - 1]); return 'done'; } const k = key(p); if (seen.has(k)) { p[f] = p[o] = 1; p[t] = 0; left++; } else { seen.add(k); stack.push(open()); }
        if ((out.nodes & 63) === 0) { if (seen.size > 900000) return 'far'; if (performance.now() - t0 > ms) return ''; }
      } return 'none'; } }; return out;
  }
  const D = Arcade.games.solitaire = {
    id: 'solitaire', title: 'Marble solitaire', line: 'Jump and clear, one marble left', min: 1, max: 1, solo: true, alone: true, CELLS, MOVES, MID, SHAPES, legal, count, solver, SP: 27, R: 10.2,
    opts: [{ k: 'sh', label: 'Pattern', v: SHAPES.map((s, i) => [i, s.n]), d: 0 }],
    how: ['Tap a marble, then an empty hole two steps away. The marble between them is lifted out.', 'If a marble can only jump one way, a single tap is enough.', 'Try to finish with one marble. Undo as often as you like.'],
    start(S) { const p = SHAPES[S.opt.sh].p; return S.g = { t: 0, n: 0, p: p.map((v, i) => (v ? i + 1 : 0)), out: [], log: [], msg: '', sc: [count(p)], win: -1 }; },
    act(S, i, a) {
      const g = S.g; if (a.t === 'mv' && S.ph === 'play') { const m = MOVES.find(m => m[0] === a.f && m[2] === a.to); if (!m || !g.p[m[0]] || !g.p[m[1]] || g.p[m[2]]) return; g.p[m[2]] = g.p[m[0]]; g.p[m[0]] = 0; g.out.push(g.p[m[1]]); g.p[m[1]] = 0; g.log.push(m); g.n++; g.sc[0] = count(g.p); g.rl = 1.5; }
      if (a.t === 'undo' && g.log.length) { const [f, o, t] = g.log.pop(); g.p[f] = g.p[t]; g.p[t] = 0; g.p[o] = g.out.pop(); g.n++; g.sc[0] = count(g.p); S.ph = 'play'; g.msg = ''; }
    },
    tick(S, dt) { const g = S.g; if (S.ph !== 'play' || legal(g.p).length) return false; if ((g.rl = (g.rl ?? 1) - dt) > 0) return false; g.win = 0; S.ph = 'end'; return true; },
    unit: 'Marbles left', best: (S, g) => g.sc[0], bestText: v => (v === 1 ? 'Solved' : `Best ${v} left`), bestKey: S => S.opt.sh, low: true,
    ending(S) { const n = S.g.sc[0], mid = n === 1 && S.g.p[MID]; return mid ? ['Perfect', 'One marble, right in the middle.'] : n === 1 ? ['Solved', 'Just one marble left.'] : [`${n} marbles left`, n < 4 ? 'So close. Undo a few jumps, or start again.' : 'Clear the arms early and it gets easier.']; },
  };

  // ---- the board ---------------------------------------------------------------------
  const { SP, R } = D, GROOVE = 113, RIM = 131, xy = i => [CELLS[i][0] * SP, CELLS[i][1] * SP], TINT = ['#c8281a', '#dc4a16', '#f08a10', '#f5bd2c', '#8fb63a', '#2f9a5a', '#12a0b4', '#1c62c8', '#3b49c0', '#7a3fb0', '#b8327a'];
  D.mid = S => SHAPES[S.opt.sh].n.split(',')[0];
  D.desk = { ground: 24, over: 190, props: { mug: [246, -120], books: [306, 110], plant: [-240, -176], note: [-300, 120], vase: [320, -260], coins: [176, 190], pencil: [-168, 214, .4] }, foc: [128, 40, 128], box: [[-138, 0, -138], [138, 0, -138], [-138, 0, 138], [138, 0, 138]], pitch: .86 };
  const dip = (x, z) => { let y = 0, gx = 0, gz = 0; const r = Math.hypot(x, z); if (r < 100) { const cx = Math.round(x / SP), cz = Math.round(z / SP); if (Math.min(Math.abs(cx), Math.abs(cz)) < 2 && Math.max(Math.abs(cx), Math.abs(cz)) < 4) { const dx = x - cx * SP, dz = z - cz * SP, d = Math.hypot(dx, dz), a = 9.4; if (d < a) { const q = 1 - d * d / (a * a); y -= 4.4 * q; gx += 8.8 * dx / (a * a); gz += 8.8 * dz / (a * a); } } } const e = (r - GROOVE) / 11.5; if (Math.abs(e) < 1) { y -= 5 * (1 - e * e); const k = 10 * e / 11.5 / r; gx += k * x; gz += k * z; } if (r > RIM - 5) { const q = (r - RIM + 5) / 5; y -= 5 * (1 - Math.sqrt(Math.max(0, 1 - q * q))); const k = Math.min(6, q / Math.sqrt(Math.max(.02, 1 - q * q))) / r; gx += k * x; gz += k * z; } return [y, gx, gz]; };
  D.scene = root => {
    const { T, put, wood, turned } = Desk, nr = 190, na = 420, pos = [], nor = [], ix = []; pos.push(0, dip(0, 0)[0], 0); nor.push(0, 1, 0);
    for (let j = 1; j <= nr; j++) for (let i = 0; i < na; i++) { const a = i / na * Math.PI * 2, r = RIM * j / nr, x = Math.cos(a) * r, z = Math.sin(a) * r, [y, gx, gz] = dip(x, z), l = Math.hypot(gx, 1, gz); pos.push(x, y, z); nor.push(-gx / l, 1 / l, -gz / l); }
    for (let i = 0; i < na; i++) ix.push(0, 1 + (i + 1) % na, 1 + i); for (let j = 0; j < nr - 1; j++) for (let i = 0; i < na; i++) { const a = 1 + j * na + i, b = 1 + j * na + (i + 1) % na; ix.push(a, b, a + na, b, b + na, a + na); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(ix); put(root, Desk.planar(g), wood('plane', { tile: [420, 180], coat: .75, rough: .4 }), 0, 0, 0, 3);
    put(root, turned([[0, -24], [RIM - 18, -24], [RIM - 16, -20], [RIM - 6, -18], [RIM, -14], [RIM + 1, -8], [RIM, -5]], 160), wood('plane', { coat: .7 })); Desk.w.ao(0, 0, 230, 230, 14, .7, root, 1).position.y = -23.7;
    return { at: Array(34).fill(null), q: Array.from({ length: 34 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.3, i * 2.1, i * .7))), sel: -1, cur: MID, hop: [] };
  };
  // Lifted marbles roll round the groove at the edge.
  const tray = k => { const a = Math.PI / 2 + (k + .5) / 32 * Math.PI * 2; return [Math.cos(a) * GROOVE, R - 5, Math.sin(a) * GROOVE]; };
  let find = null, tip = null, tipAt = 0;
  D.reset = kit => { kit.sel = -1; kit.at.fill(null); find = tip = null; };
  D.paint = c => {
    const { g, kit, now, dt, S, demo } = c; Desk.clear(); const k = 1 - Math.exp(-dt * 9);
    if (demo) { // The front page plays a real solution by itself.
      kit.dt = (kit.dt || 0) + dt; if (!kit.sol) { kit.sol = solver(g.p); } if (!kit.sol.path) kit.sol.step(6); else if (kit.dt > 1.5) { kit.dt = 0; const m = kit.sol.path[g.log.length]; if (m && S.ph === 'play') D.act(S, 0, { t: 'mv', f: m[0], to: m[2] }); else if (g.log.length) { kit.sol = null; } }
    }
    const place = (id, x, y, z) => { const i = id - 1, a = kit.at[i] || (kit.at[i] = { x, y, z, t: 1 }); if (a.tx !== x || a.tz !== z) { if (a.tx !== undefined) { a.t = 0; a.sx = a.x; a.sy = a.y; a.sz = a.z; } a.tx = x; a.tz = z; } if (a.t < 1) { a.t = Math.min(1, a.t + dt / .42); const q = a.t * a.t * (3 - 2 * a.t), l = Math.hypot(x - a.sx, z - a.sz); a.x = a.sx + (x - a.sx) * q; a.z = a.sz + (z - a.sz) * q; a.y = a.sy + (y - a.sy) * q + Math.sin(Math.PI * a.t) * Math.min(34, 10 + l * .3); if (a.t >= 1 && !demo) Tune.hit(i, 3, 240, x / 120); } else { a.x = x; a.z = z; a.y += (y - a.y) * k; } const c0 = CELLS[i], u0 = (c0[0] + c0[1] * .55 + 4.6) / 9.3; Desk.marble(i, a.x, a.y, a.z, R, TINT[U.clamp(Math.round(u0 * 10), 0, 10)], { kind: 1 + (i % 2), q: kit.q[i] }); };
    g.p.forEach((id, i) => { if (id) { const [x, z] = xy(i); place(id, x, R - 3.6 + (kit.sel === i ? 9 + Math.sin(now / 260) * 1.2 : 0), z); } }); g.out.forEach((id, k2) => place(id, ...tray(k2)));
    const G = c.guide; if (demo || S.ph !== 'play') return; const spots = []; if (kit.sel >= 0 && !g.p[kit.sel]) kit.sel = -1; if (kit.sel >= 0) for (const m of legal(g.p)) if (m[0] === kit.sel) spots.push(m[2]);
    if (find) { const r = find.step(Math.max(7, c.dt * 400)); if (r) { const path = find.path; find = null; if (r === 'done' && path[0]) { tip = { n: g.n, m: path[0] }; c.say('Follow the gold ring.'); Tune.idea(); } else c.say(r === 'none' ? 'One marble is out of reach from here. Undo a jump and ask again.' : 'Too many ways to check from here. Undo a jump and ask again.'); } } if (tip && tip.n !== g.n) tip = null;
    const beads = Desk.w.beads; let b = 0; for (const t of spots) { const [x, z] = xy(t); beads.setMatrixAt(b++, G3.place(x, -2.6, z, 0, 0, 0, 4.2 + Math.sin(now / 260) * .7)); } beads.count = b; beads.instanceMatrix.needsUpdate = true;
    if (tip) { const [x, z] = xy(tip.m[0]), [x2, z2] = xy(tip.m[2]); G.ring(G.halo, x, 1.2, z, R * 1.35, '#ffd98a', 1, .09); G.ring(G.mouth, x2, 1.2, z2, R * 1.15, '#ffd98a', 1, .09); G.lay(G.aim, [x, 14, z], [x2, 3, z2], { px: 3, o: .9, c: '#ffd98a', dash: 1, tail: .2 }); } else if (c.kb) { const [x, z] = xy(kit.cur); G.ring(G.halo, x, 1.2, z, R * 1.35, '#ffffff', 1, .07); }
  };
  const pick = (c, i) => { const { kit, g, act } = c, l = legal(g.p); if (kit.sel >= 0) { const m = l.find(m => m[0] === kit.sel && m[2] === i); if (m) { kit.sel = -1; Tune.tick(); c.say(''); act({ t: 'mv', f: m[0], to: i }); return; } } if (!g.p[i]) { kit.sel = -1; return; } const own = l.filter(m => m[0] === i); if (own.length === 1) { kit.sel = -1; Tune.tick(); c.say(''); act({ t: 'mv', f: i, to: own[0][2] }); } else if (own.length) { kit.sel = kit.sel === i ? -1 : i; Tune.tick(); } else { kit.sel = -1; c.say('That marble has nothing to jump yet.'); } };
  D.tap = (c, x, z) => { let b = -1, d = SP * .62; CELLS.forEach((_, i) => { const [a, e] = xy(i), q = Math.hypot(a - x, e - z); if (q < d) { d = q; b = i; } }); if (b >= 0) { c.kit.cur = b; pick(c, b); } else c.kit.sel = -1; };
  D.key = (c, k) => { const s = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (s) { const [x, y] = CELLS[c.kit.cur], i = id(x + s[0], y + s[1]); if (i >= 0) c.kit.cur = i; return true; } if (k === 'Enter' || k === 'Space') { pick(c, c.kit.cur); return true; } if (k === 'KeyU') { D.press.undo(c); return true; } if (k === 'KeyB') { D.press.hint(c); return true; } };
  D.buttons = [['undo', 'Undo'], ['hint', 'Hint']];
  D.off = (k, c) => k === 'undo' && !c.g.log.length;
  D.press = { undo: c => { c.kit.sel = -1; tip = find = null; c.act({ t: 'undo' }); Tune.tick(); }, hint: c => { if (!find && c.S.ph === 'play') { find = solver(c.g.p); tip = null; c.say('Thinking it through…'); } } };
  D.hint = (S, g) => (g.sc[0] === 1 ? 'Just one left.' : !g.log.length ? 'Tap a marble that can jump.' : !legal(g.p).length ? 'No jumps left.' : `${g.sc[0]} marbles left.`);
  D.pips = () => ({ n: 0, on: 0, note: 'marbles left' }); void tipAt;
}
