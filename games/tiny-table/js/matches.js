'use strict';
// Matchstick boxes: lay one match at a time. Close a square and it is yours, and you go again.
{
  // For n by n squares: edges 0.. are the level ones, row by row, then the upright ones.
  const plans = {}, plan = n => { if (plans[n]) return plans[n]; const E = [], B = Array.from({ length: n * n }, () => []); for (let y = 0; y <= n; y++) for (let x = 0; x < n; x++) { const e = E.length; E.push([x + .5 - n / 2, y - n / 2, 0]); if (y < n) B[y * n + x].push(e); if (y) B[(y - 1) * n + x].push(e); } for (let y = 0; y < n; y++) for (let x = 0; x <= n; x++) { const e = E.length; E.push([x - n / 2, y + .5 - n / 2, 1]); if (x < n) B[y * n + x].push(e); if (x) B[y * n + x - 1].push(e); } return plans[n] = { n, E, B, OF: E.map((_, e) => B.flatMap((b, i) => (b.includes(e) ? [i] : []))), sp: [0, 0, 0, 66, 52, 42][n] }; };
  const sides = (P, e, i) => P.B[i].reduce((k, x) => k + (e[x] ? 1 : 0), 0), wins = (P, e, m) => P.OF[m].filter(i => sides(P, e, i) === 3).length;
  // How many squares the other side could sweep up after this match is laid.
  const gift = (P, e0, m) => { const e = e0.slice(); e[m] = 1; let n = 0, go = true; while (go) { go = false; for (let i = 0; i < P.B.length; i++) if (sides(P, e, i) === 3) { const x = P.B[i].find(x => !e[x]); n += wins(P, e, x); e[x] = 1; go = true; } } return n; };
  // With few matches left, play it out exactly: the best difference the side to move can still get.
  const solve = (P, e, memo) => { let key = ''; const left = []; for (let i = 0; i < e.length; i++) if (!e[i]) left.push(i); if (!left.length) return 0; key = left.join(); if (memo.has(key)) return memo.get(key); let top = -99; for (const m of left) { const w = wins(P, e, m); e[m] = 1; const v = w ? w + solve(P, e, memo) : -solve(P, e, memo); e[m] = 0; if (v > top) top = v; } memo.set(key, top); return top; };
  const D = Turns({
    id: 'matches', title: 'Matchstick boxes', line: 'Close a square and go again', min: 2, max: 2, pace: .75, plan,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'n', label: 'Squares', v: [[3, '3 by 3'], [4, '4 by 4'], [5, '5 by 5']], d: 4 }],
    how: ['Take turns laying a match between two dots that are side by side.', 'Lay the fourth side of a square and it is yours. A marble goes in, and you must lay another match.', 'Try not to lay the third side of a square, because that hands it over.', 'When every match is down, the most squares wins.'],
    deal(S, g) { const P = plan(S.opt.n); g.e = P.E.map(() => 0); g.o = []; g.t = S.no % 2; g.last = -1; },
    move(S, g, s, a) { const P = plan(S.opt.n); if (a.t !== 'lay' || !(a.e >= 0 && a.e < P.E.length) || g.e[a.e]) return false; const got = P.OF[a.e].filter(i => sides(P, g.e, i) === 3); g.e[a.e] = s + 1; g.last = a.e; for (const i of got) g.o.push([i, s]); g.sc[s] += got.length; g.msg = got.length > 1 ? 'Two at once!' : ''; if (!got.length) g.t = 1 - s; if (g.o.length === P.B.length) g.fin = 1; D.wait(g, g.fin ? 1.6 : got.length ? .5 : .25); return true; },
    next(S, g) { if (g.fin) winner(S, g); },
    think(g, s, lvl, S) {
      const P = plan(S.opt.n), e = g.e.map(v => (v ? 1 : 0)), list = e.flatMap((v, i) => (v ? [] : [i])), memo = new Map(), exact = lvl === 2 && list.length <= 13; let f; if (exact) f = m => { const w = wins(P, e, m); e[m] = 1; const v = w ? w + solve(P, e, memo) : -solve(P, e, memo); e[m] = 0; return v * 50; }; else f = m => { const w = wins(P, e, m); if (w) return (lvl ? 100 : 30) + w * 10; const k = gift(P, e, m); return lvl ? -k * 20 : -Math.min(k, 2) * 6; };
      const o = sift(list, f, [36, 6, 2][lvl]), out = { move: null, step: ms => { const d = o.step(ms); out.move = { t: 'lay', e: o.move }; return d; } }; return out;
    },
    hint: () => 'Tap between two dots to lay a match.', pips: () => ({ n: 0, on: 0, note: 'squares' }), unit: 'Squares',
  });
  D.mid = (S, g) => `${U.plural(g.e.filter(v => !v).length, 'match').replace('matchs', 'matches')} left`;

  // ---- the table ---------------------------------------------------------------------------
  const LEN = 44; D.desk = { ground: 6, over: 210, props: { mug: [300, -120], books: [336, 122], plant: [-296, -186], note: [-336, 120], vase: [350, -256], coins: [218, 210], pencil: null }, foc: [140, 40, 120], box: [[-140, 0, -132], [140, 0, -132], [-140, 0, 134], [140, 0, 134]], pitch: .92 };
  D.scene = root => {
    const { T, put, wood } = Desk; put(root, G3.rbox(286, 6, 270, 2.4, 3), Desk.std({ color: '#3f5863', roughness: 1 }), 0, -3.1, 0); put(root, new T.PlaneGeometry(282, 266).rotateX(-Math.PI / 2), Desk.felt('#5d7f8c'), 0, 0, 0, 2); Desk.w.ao(0, 0, 280, 264, 9, .6, root).position.y = -5.7;
    const im = (g, m, n) => { const q = new T.InstancedMesh(g, m, n); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.count = 0; root.add(q); return q; }, stick = im(G3.rbox(LEN - 5, 3, 3, .3, 1).translate(-2, 0, 0), wood('maple', { coat: .1, tile: [60, 20], rough: .8 }), 60), head = im(new T.SphereGeometry(2.7, 18, 14).scale(1.7, 1, 1).translate(LEN / 2 - 5, 0, 0), Desk.std({ color: '#ffffff', roughness: .9 }), 60), dot = im(new T.SphereGeometry(2.6, 20, 12).scale(1, .5, 1), Desk.brass(), 36);
    return { stick, head, dot, up: [], q: Array.from({ length: 25 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.3, i * 2.1, i * .7))), at: [], n: 0, cur: 0, m: new T.Matrix4() };
  };
  D.reset = kit => { kit.up = []; kit.at = []; kit.n = 0; };
  const spot = (P, e) => [P.E[e][0] * P.sp, 1.6, P.E[e][1] * P.sp];
  D.paint = c => {
    const { g, kit, dt, now, demo, S } = c, P = plan(S.opt.n), T = Desk.T, col = kit.col ||= new T.Color(); Desk.clear(); if (kit.n !== P.n) { kit.n = P.n; let n = 0; for (let y = 0; y <= P.n; y++) for (let x = 0; x <= P.n; x++) kit.dot.setMatrixAt(n++, kit.m.makeTranslation((x - P.n / 2) * P.sp, .6, (y - P.n / 2) * P.sp)); kit.dot.count = n; kit.dot.instanceMatrix.needsUpdate = true; Desk.refresh(); }
    let n = 0; g.e.forEach((v, i) => { if (!v) { kit.up[i] = undefined; return; } if (kit.up[i] === undefined) { kit.up[i] = kit.seen ? 1 : 0; if (kit.seen && !demo) kit.snd = .3; } const u = kit.up[i] = Math.max(0, kit.up[i] - dt / .34), [x, y, z] = spot(P, i), jig = Math.sin(i * 12.9) * .035, k = (P.sp - 7) / LEN, m = G3.place(x, y + u * u * 46, z, 0, (P.E[i][2] ? Math.PI / 2 : 0) + (i % 2 ? Math.PI : 0) + jig + u * .8, u * .5, 1); m.scale(kit.v ||= new T.Vector3()); kit.v.set(k, 1, 1); kit.stick.setMatrixAt(n, m); kit.head.setMatrixAt(n, m); kit.head.setColorAt(n, col.set(v > 1 ? '#2f7fd6' : '#e2571a')); n++; }); kit.seen = 1; for (const q of [kit.stick, kit.head]) { q.count = n; q.instanceMatrix.needsUpdate = true; } if (kit.head.instanceColor) kit.head.instanceColor.needsUpdate = true;
    if (kit.snd && (kit.snd -= dt) <= 0) { kit.snd = 0; Tune.clack(120, 0); } g.o.forEach(([i, s], k) => { const x = (i % P.n + .5 - P.n / 2) * P.sp, z = (Math.floor(i / P.n) + .5 - P.n / 2) * P.sp, r = P.sp * .24; if (!kit.at[k]) kit.at[k] = { t: demo || !kit.seen2 ? 0 : 1 }; const a = kit.at[k], was = a.t; a.t = Math.max(0, a.t - dt / .6); if (was > 0 && a.t === 0 && !demo) Tune.note(k + 2, x / 140); Desk.marble(k, x, r + a.t * a.t * 90, z, r, s ? '#2f86e6' : '#f08a10', { q: kit.q[k], kind: 1 }); }); kit.seen2 = 1; kit.at.length = g.o.length;
    if (demo || S.ph !== 'play') return; if (c.my) { Tap.dots(g.e.flatMap((v, i) => (v ? [] : [[P.E[i][0] * P.sp, 1, P.E[i][1] * P.sp, 1.5]])), [1.5, 1.4, 1.2], now); if (c.kb) { const [x, , z] = spot(P, kit.cur); c.guide.ring(c.guide.halo, x, 1.4, z, 12, '#ffffff', 1, .08); } } if (g.last >= 0) { const [x, , z] = spot(P, g.last), u = P.E[g.last][2], h = P.sp / 2 - 5; c.guide.lay(c.guide.aim, [x - (u ? 0 : h), .6, z - (u ? h : 0)], [x + (u ? 0 : h), .6, z + (u ? h : 0)], { px: 9, o: .4, tail: 0, c: '#ffe2a0', hot: 1.2 }); }
  };
  D.tap = (c, x, z, sx, sy) => { const P = plan(c.S.opt.n), e = Tap.near(c, sx, sy, c.g.e.flatMap((v, i) => (v ? [] : [[i, spot(P, i)]])), 40); if (e !== null) { c.kit.cur = e; c.act({ t: 'lay', e }); } };
  D.key = (c, code) => { const P = plan(c.S.opt.n), l = P.E.map((_, i) => [i, spot(P, i)]), n = Tap.step(c, code, l, c.kit.cur); if (n !== undefined) { c.kit.cur = n; return true; } if (code === 'Enter' || code === 'Space') { if (!c.g.e[c.kit.cur]) c.act({ t: 'lay', e: c.kit.cur }); return true; } };
  D.keysHelp = 'arrows to move, Enter to lay a match, V for top view';
}
