'use strict';
// Hide as a Prop: hiders turn into furniture, seekers hunt them by torchlight.
{
  const W = 26, H = 18, T = 40, R = 13, WW = W * T, WH = H * T, HIDE = 18, REACH = 58, CONE = .62, FAR = 310, NEAR = 74;
  const ROOMS = [
    { n: 'Kitchen', x: 1, y: 1, w: 8, h: 6, f: 'tile' }, { n: 'Lounge', x: 10, y: 1, w: 8, h: 6, f: 'rug' }, { n: 'Study', x: 19, y: 1, w: 6, h: 6, f: 'wood' },
    { n: 'Hall', x: 1, y: 8, w: 24, h: 3, f: 'hall' }, { n: 'Bedroom', x: 1, y: 12, w: 7, h: 5, f: 'pink' }, { n: 'Bathroom', x: 9, y: 12, w: 5, h: 5, f: 'bath' }, { n: 'Garage', x: 15, y: 12, w: 10, h: 5, f: 'stone' }];
  const DOORS = [[4, 7], [5, 7], [13, 7], [14, 7], [21, 7], [22, 7], [9, 3], [9, 4], [18, 3], [18, 4], [4, 11], [5, 11], [11, 11], [12, 11], [19, 11], [20, 11], [8, 14], [8, 15], [14, 13], [14, 14]];
  const FLOOR = Array(W * H).fill(null); for (const r of ROOMS) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) FLOOR[y * W + x] = r.f; for (const [x, y] of DOORS) FLOOR[y * W + x] = 'hall';
  const wall = (x, y) => x < 0 || y < 0 || x >= W || y >= H || !FLOOR[y * W + x];
  const PROPS = [
    { n: 'box', r: 15 }, { n: 'plant', r: 13 }, { n: 'lamp', r: 11 }, { n: 'barrel', r: 14 }, { n: 'stool', r: 12 }, { n: 'bin', r: 12 }, { n: 'armchair', r: 17 }, { n: 'television', r: 15 }, { n: 'vase', r: 10 }, { n: 'suitcase', r: 13 }];
  const POOL = { tile: [4, 5, 8, 1, 0], rug: [6, 2, 7, 1, 8], wood: [2, 0, 9, 4, 1], hall: [1, 9, 8, 2], pink: [6, 2, 9, 8], bath: [5, 4, 1, 8], stone: [0, 3, 0, 3, 5, 9] };
  let cache = { seed: -1, list: [] };
  function layout(seed) {
    if (cache.seed === seed) return cache.list;
    const r = U.rng(seed), list = [];
    for (const m of ROOMS) { const n = Math.round(m.w * m.h / 6.2); for (let i = 0, k = 0; i < n && k < 200; k++) { const t = r.pick(POOL[m.f]), x = m.x * T + 20 + r() * (m.w * T - 40), y = m.y * T + 20 + r() * (m.h * T - 40); if (list.some(p => Math.hypot(p.x - x, p.y - y) < 56) || DOORS.some(([a, b]) => Math.hypot(a * T + 20 - x, b * T + 20 - y) < 62)) continue; list.push({ t, x: Math.round(x), y: Math.round(y) }); i++; } }
    cache = { seed, list }; return list;
  }
  const rad = o => (o.role === 'h' && o.d >= 0 ? PROPS[o.d].r : R), speed = o => (o.role === 'h' ? 125 : 152);
  function step(o, mx, my, dt, seed, others) {
    const x0 = o.x, y0 = o.y, l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    o.x += mx * speed(o) * dt; o.y += my * speed(o) * dt; const r = rad(o);
    const bump = (p, pr) => { const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1, m = r + pr - 3; if (d < m) { o.x = p.x + dx / d * m; o.y = p.y + dy / d * m; } };
    for (const p of layout(seed)) bump(p, PROPS[p.t].r); if (o.role === 's') for (const p of others) if (p.role === 'h') bump(p, rad(p));
    U.pushOut(o, r, wall, T); if (wall(Math.floor(o.x / T), Math.floor(o.y / T))) { o.x = x0; o.y = y0; } // squeezed between furniture and a wall
  }
  const fx = (g, k, x, y, a = 0, b = 0) => { g.fx.push([++g.fi, k, Math.round(x), Math.round(y), a, b]); if (g.fx.length > 9) g.fx.shift(); };
  const near = (g, o) => { let b = null, bd = 62; for (const p of layout(g.seed)) { const d = Math.hypot(p.x - o.x, p.y - o.y) - PROPS[p.t].r; if (d < bd - 15) { bd = d + 15; b = p; } } return b; };
  let brain = {};
  function round(S) {
    const g = S.g, n = g.pl.length, sk = Math.max(1, Math.floor(n / 4)); g.seed = U.seed(); g.sub = 'hide'; g.tl = HIDE; g.sq = 9; brain = {};
    const free = U.rng(g.seed);
    g.pl.forEach((o, i) => { let s = false; for (let j = 0; j < sk; j++) if ((g.rd * sk + j) % n === i) s = true; const x = s ? 12 + free.int(3) : 2 + free.int(22); Object.assign(o, { role: s ? 's' : 'h', d: -1, hp: 5, st: 0, m: 0, sw: 0, tn: 0, a: 0, orig: s ? 1 : 0, x: x * T + 20, y: 9 * T + 20 }); step(o, 0, 0, 0, g.seed, []); });
  }
  const player = i => ({ id: i, x: 13 * T, y: 9 * T + 20, a: 0, role: 's', d: -1, hp: 5, st: 0, m: 0, sc: 0, sw: 0, tn: 0, cd: 0, orig: 1 });
  function swing(g, o) {
    if (o.sw > 0 || o.st > 0 || g.sub !== 'seek') return; o.sw = .45;
    const hit = (p, r) => { const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy); return d - r < REACH - 14 && Math.abs(U.angDiff(o.a, Math.atan2(dy, dx))) < .95 ? d : 0; };
    // Whatever is closest to the swing is what gets hit, so furniture next to a hider really does protect them.
    const gap = (p, r) => { const d = hit(p, r); return d ? d - r + Math.abs(U.angDiff(o.a, Math.atan2(p.y - o.y, p.x - o.x))) * 30 : Infinity; };
    const nearest = (list, r) => list.map(p => [gap(p, r(p)), p]).sort((a, b) => a[0] - b[0])[0] || [Infinity];
    const [hd, h] = nearest(g.pl.filter(p => p.role === 'h'), rad), [pd, p] = nearest(layout(g.seed), p => PROPS[p.t].r);
    fx(g, 'w', o.x, o.y, o.id);
    if (hd < Infinity && hd <= pd) { h.role = 's'; h.d = -1; h.hp = 3; h.st = 1.5; o.sc += 30; fx(g, 'c', h.x, h.y, o.id, h.id); }
    else if (pd < Infinity) { fx(g, 'm', p.x, p.y, o.id); if (--o.hp <= 0) { o.st = 5; o.hp = 3; fx(g, 'z', o.x, o.y, o.id); } }
  }
  const tile = v => Math.floor(v / T);
  function route(g, o, x, y) { const pr = layout(g.seed), ok = (a, b) => !wall(a, b) && !pr.some(p => Math.hypot(p.x - a * T - 20, p.y - b * T - 20) < PROPS[p.t].r + 9); return U.path(W, H, ok, tile(o.x), tile(o.y), tile(x), tile(y)) || U.path(W, H, (a, b) => !wall(a, b), tile(o.x), tile(o.y), tile(x), tile(y)) || []; }
  function bot(g, o, dt) {
    const b = brain[o.id] = brain[o.id] || { path: null, wait: 0, stuck: 0, px: o.x, py: o.y, t: 0 }, pr = layout(g.seed);
    const go = () => { let tx, ty; const q = b.path?.[0]; if (!q) return [0, 0]; tx = q[0] * T + 20; ty = q[1] * T + 20; if (Math.hypot(tx - o.x, ty - o.y) < 12) { b.path.shift(); return go(); } b.t += dt; if (b.t > .8) { if (Math.hypot(b.px - o.x, b.py - o.y) < 14) b.path = null; b.t = 0; b.px = o.x; b.py = o.y; } const a = Math.atan2(ty - o.y, tx - o.x); return [Math.cos(a), Math.sin(a), a]; };
    if (o.role === 'h') {
      const danger = g.pl.find(p => p.role === 's' && p.st <= 0 && Math.hypot(p.x - o.x, p.y - o.y) < 85);
      if (!b.spot || (g.sub === 'seek' && danger && Math.random() < .08 * dt && !b.path?.length)) { const p = pr[Math.floor(Math.random() * pr.length)], a = Math.random() * 7; const x = p.x + Math.cos(a) * 60, y = p.y + Math.sin(a) * 60; if (!wall(tile(x), tile(y))) { b.spot = p.t; b.path = route(g, o, x, y); } }
      if (b.path?.length) { const m = go(); if (o.d < 0 && b.path?.length < 3) o.d = b.spot ?? -1; return { x: m[0], y: m[1], a: m[2] }; }
      if (o.d < 0 && b.spot != null) { o.d = b.spot; fx(g, 'd', o.x, o.y); } return { x: 0, y: 0 };
    }
    if (g.sub !== 'seek' || o.st > 0) return { x: 0, y: 0 };
    const seen = g.pl.find(p => p.role === 'h' && p.m && Math.hypot(p.x - o.x, p.y - o.y) < 190 && Math.abs(U.angDiff(o.a, Math.atan2(p.y - o.y, p.x - o.x))) < CONE && U.clear(o.x, o.y, p.x, p.y, wall, T));
    if (seen) { b.goal = seen; b.prey = 1.1; }
    if ((b.prey = (b.prey || 0) - dt) > 0 && b.goal) { const a = Math.atan2(b.goal.y - o.y, b.goal.x - o.x), d = Math.hypot(b.goal.x - o.x, b.goal.y - o.y); b.path = null; return { x: Math.cos(a) * .85, y: Math.sin(a) * .85, a, f: d < 50 && Math.random() < dt * 2.5 }; }
    if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0 && b.pick) { const a = Math.atan2(b.pick.y - o.y, b.pick.x - o.x); b.pick = null; return { x: 0, y: 0, a, f: 1 }; } return { x: 0, y: 0, a: b.pick ? Math.atan2(b.pick.y - o.y, b.pick.x - o.x) : o.a }; }
    if (!b.path?.length) {
      if (b.goal) { const all = [...pr, ...g.pl.filter(p => p.role === 'h')].filter(p => Math.hypot(p.x - o.x, p.y - o.y) < 62); b.goal = null; if (all.length && Math.random() < (o.orig ? .3 : .1) && o.hp > 1) b.pick = all[Math.floor(Math.random() * all.length)]; b.wait = .8 + Math.random() * 1.1; return { x: 0, y: 0 }; }
      const sq = g.fx.filter(f => f[1] === 'q').pop(); let p; if (sq && sq[0] !== b.heard && Math.random() < (o.orig ? .4 : .15)) { b.heard = sq[0]; p = { x: sq[2], y: sq[3] }; } else { p = pr[Math.floor(Math.random() * pr.length)]; }
      b.goal = p; b.path = route(g, o, p.x, p.y); if (b.path.length) b.path.pop();
    }
    const m = go(); return { x: m[0] * .85, y: m[1] * .85, a: m[2] };
  }

  // ---- drawing -----------------------------------------------------------
  const shadow = (c, r) => U.oval(c, 3, 3, r + 3, r * .5, 'rgba(45,18,40,.28)');
  const DRAW = [
    c => { shadow(c, 15); c.fillStyle = '#b57b45'; c.fillRect(-15, -17, 30, 21); c.fillStyle = '#d29a5e'; c.fillRect(-15, -25, 30, 9); c.fillStyle = '#efd3a0'; c.fillRect(-3, -25, 6, 29); c.fillStyle = '#8f5d30'; c.fillRect(-15, -17, 30, 1.500); },
    c => { shadow(c, 12); c.fillStyle = '#c8562f'; c.beginPath(); c.moveTo(-10, -11); c.lineTo(10, -11); c.lineTo(7, 5); c.lineTo(-7, 5); c.fill(); c.fillStyle = '#e07045'; c.fillRect(-11.500, -13, 23, 5); for (const [a, k] of [[-1.200, '#2f6b45'], [1.200, '#2f6b45'], [-.7, '#3f8a58'], [.7, '#3f8a58'], [0, '#57a56e']]) { c.save(); c.translate(0, -12); c.rotate(a); U.oval(c, 0, -13, 5, 13, k); c.restore(); } },
    c => { shadow(c, 10); U.oval(c, 0, 2, 9, 4, '#5a4a55'); c.fillStyle = '#5a4a55'; c.fillRect(-1.500, -24, 3, 26); c.fillStyle = '#f6c65b'; c.beginPath(); c.moveTo(-7, -42); c.lineTo(7, -42); c.lineTo(13, -23); c.lineTo(-13, -23); c.fill(); c.fillStyle = '#fbe0a0'; c.beginPath(); c.moveTo(-5, -42); c.lineTo(0, -42); c.lineTo(-2, -23); c.lineTo(-11, -23); c.fill(); },
    c => { shadow(c, 14); c.fillStyle = '#8a5a3a'; c.beginPath(); c.moveTo(-11, -26); c.quadraticCurveTo(-18, -11, -11, 4); c.lineTo(11, 4); c.quadraticCurveTo(18, -11, 11, -26); c.fill(); U.oval(c, 0, -26, 11, 4.500, '#a9744c'); c.fillStyle = '#4d4a52'; c.fillRect(-14, -19, 28, 3.500); c.fillRect(-14, -5, 28, 3.500); },
    c => { shadow(c, 11); c.strokeStyle = '#6b4a35'; c.lineWidth = 3; c.beginPath(); c.moveTo(-7, -12); c.lineTo(-9, 4); c.moveTo(7, -12); c.lineTo(9, 4); c.moveTo(0, -10); c.lineTo(0, 6); c.stroke(); U.oval(c, 0, -13, 12, 6, '#a3473f'); U.oval(c, 0, -15, 12, 6, '#cf6157'); },
    c => { shadow(c, 11); c.fillStyle = '#7b8b95'; c.beginPath(); c.moveTo(-11, -20); c.lineTo(11, -20); c.lineTo(8, 4); c.lineTo(-8, 4); c.fill(); c.fillStyle = '#95a5ae'; for (const x of [-6, 0, 6]) c.fillRect(x - 1, -18, 2, 20); U.oval(c, 0, -20, 12, 5, '#aebcc4'); U.oval(c, 0, -23, 3, 1.800, '#5f6e78'); },
    c => { shadow(c, 17); c.fillStyle = '#2f7f86'; U.rr(c, -16, -32, 32, 27, 8); c.fill(); c.fillStyle = '#3d9aa1'; U.rr(c, -12, -15, 24, 14, 4); c.fill(); c.fillStyle = '#276a70'; U.rr(c, -19, -19, 9, 24, 4); c.fill(); U.rr(c, 10, -19, 9, 24, 4); c.fill(); c.fillStyle = '#2f7f86'; c.fillRect(-10, -3, 20, 8); },
    c => { shadow(c, 15); c.fillStyle = '#7a4f38'; c.fillRect(-14, -7, 28, 11); c.fillStyle = '#935f43'; c.fillRect(-14, -9, 28, 4); c.fillStyle = '#3a333d'; U.rr(c, -15, -31, 30, 22, 3); c.fill(); c.fillStyle = '#8fc3c9'; U.rr(c, -12, -28, 24, 16, 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(-10, -26); c.lineTo(-2, -26); c.lineTo(-10, -16); c.fill(); },
    c => { shadow(c, 9); c.fillStyle = '#4a6fa5'; c.beginPath(); c.moveTo(-4, -24); c.quadraticCurveTo(-3, -18, -9, -12); c.quadraticCurveTo(-12, -2, -5, 4); c.lineTo(5, 4); c.quadraticCurveTo(12, -2, 9, -12); c.quadraticCurveTo(3, -18, 4, -24); c.fill(); c.fillStyle = '#fff'; c.fillRect(-9.500, -9, 19, 3); U.oval(c, 0, -24, 5.500, 2, '#7a9ac6'); },
    c => { shadow(c, 13); c.strokeStyle = '#4f2c22'; c.lineWidth = 2.500; c.beginPath(); c.arc(0, -19, 5, Math.PI, 0); c.stroke(); c.fillStyle = '#8c4a35'; U.rr(c, -14, -19, 28, 23, 3); c.fill(); c.fillStyle = '#e3b26a'; c.fillRect(-9, -19, 3, 23); c.fillRect(6, -19, 3, 23); c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(-14, -18, 28, 3); },
  ];
  function person(c, o, col, now) {
    const w = o.m ? Math.sin(now / 70) * 3 : 0; shadow(c, 12); U.oval(c, -5, 2 + w * .5, 5, 3, '#3b2436'); U.oval(c, 5, 2 - w * .5, 5, 3, '#3b2436');
    c.fillStyle = col; U.rr(c, -11, -25 + Math.abs(w) * .4, 22, 26, 10); c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; U.rr(c, -9, -23, 6, 17, 3); c.fill();
    const ex = Math.cos(o.a) * 3.500, ey = Math.sin(o.a) * 2; for (const s of [-4, 4]) { U.disc(c, s + ex * .6, -15 + ey * .6, 3.600, '#fff'); U.disc(c, s + ex, -15 + ey, 1.800, '#24141f'); }
    if (o.role === 's') { c.fillStyle = '#24141f'; U.rr(c, -11, -28, 22, 7, 3); c.fill(); U.oval(c, ex * 2, -21.500, 10, 2.500, '#24141f'); c.fillStyle = '#f6c65b'; c.fillRect(-3, -27, 6, 3.500); }
    if (o.st > 0) for (let i = 0; i < 3; i++) U.disc(c, Math.cos(now / 200 + i * 2.1) * 13, -31 + Math.sin(now / 200 + i * 2.1) * 4, 2.500, '#f6c65b');
  }
  let house;
  function paintHouse() {
    house = document.createElement('canvas'); house.width = WW * 2; house.height = WH * 2; const c = house.getContext('2d'); c.scale(2, 2); c.fillStyle = '#5a2b48'; c.fillRect(0, 0, WW, WH);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const f = FLOOR[y * W + x], X = x * T, Y = y * T; if (!f) continue; const q = (a, b) => { c.fillStyle = (x + y) % 2 ? a : b; c.fillRect(X, Y, T, T); };
      if (f === 'tile') q('#f3e3cf', '#e6cdb4'); else if (f === 'bath') { q('#cfe3e2', '#b9d5d4'); } else if (f === 'stone') { q('#b9aeb2', '#b1a5aa'); } else if (f === 'pink') { c.fillStyle = '#e8a79f'; c.fillRect(X, Y, T, T); c.fillStyle = '#e09a92'; U.disc(c, X + 20, Y + 20, 4, '#f3c0b8'); }
      else { const [a, b] = { rug: ['#c98b5a', '#bd7f4f'], wood: ['#a8694a', '#9b5e41'], hall: ['#d6a06c', '#ca935f'] }[f]; for (let j = 0; j < 4; j++) { c.fillStyle = (y * 4 + j + x * 3) % 2 ? a : b; c.fillRect(X, Y + j * 10, T, 9.300); c.fillStyle = 'rgba(80,35,20,.22)'; c.fillRect(X, Y + j * 10 + 9.300, T, .7); if ((x * 7 + y * 5 + j * 3) % 5 === 0) c.fillRect(X + 12, Y + j * 10, 1, 9.300); } }
    }
    c.fillStyle = '#8f3f4d'; U.rr(c, 11 * T, 2.200 * T, 6 * T, 3.500 * T, 8); c.fill(); c.strokeStyle = '#e9b98f'; c.lineWidth = 3; U.rr(c, 11 * T + 8, 2.200 * T + 8, 6 * T - 16, 3.500 * T - 16, 5); c.stroke();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (wall(x, y)) { const X = x * T, Y = y * T; if (!wall(x, y + 1)) { c.fillStyle = 'rgba(45,18,40,.25)'; c.fillRect(X, Y + T, T, 9); c.fillStyle = '#f2a7a0'; c.fillRect(X, Y + T - 20, T, 20); c.fillStyle = '#fbd3cb'; c.fillRect(X, Y + T - 20, T, 2); c.fillStyle = '#c9716f'; c.fillRect(X, Y + T - 5, T, 5); } if (!wall(x + 1, y)) { c.fillStyle = 'rgba(45,18,40,.16)'; c.fillRect(X + T, Y, 5, T); } }
    c.font = '700 13px Figtree, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.75)'; for (const r of ROOMS) if (r.n !== 'Hall') c.fillText(r.n, (r.x + r.w / 2) * T, r.y * T - (r.y > 8 ? 25 : 25));
  }
  function light(o) {
    const pts = [], n = 84, a0 = o.a - Math.PI;
    for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI * 2, d = Math.abs(U.angDiff(o.a, a)), max = d < CONE ? FAR : NEAR, cx = Math.cos(a), cy = Math.sin(a); let r = 0; while (r < max && !wall(tile(o.x + cx * r), tile(o.y + cy * r))) r += 7; r = Math.min(max, r + (r < max ? 14 : 0)); pts.push([o.x + cx * r, o.y + cy * r]); }
    return pts;
  }
  const trace = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  let st, V, hud, pred, lastFx = 0, waves = [], feed = [], dark, cam = null;

  Arcade.games.props = {
    id: 'props', title: 'Hide as a Prop', min: 2, max: 8, bots: 'count', live: true,
    how: ['Hiders get 18 seconds to walk up to furniture, copy it, and settle somewhere believable.', 'Seekers hunt by torchlight. Tagging a hider converts them. Hitting real furniture costs a heart, and losing them all stuns you.', 'Hiders squeak every so often, which gives a rough position. Squeak on purpose for bonus points.', 'Move with W A S D or the arrow keys. Click or press Space to tag, E to copy furniture, Q to squeak. On a phone, use the thumb pad and buttons.'],
    opts: [{ k: 'rounds', label: 'Rounds', v: [[2, '2'], [4, '4'], [6, '6'], [8, '8']], d: 4 }, { k: 'secs', label: 'Seeking time', v: [[60, '60 sec'], [90, '90 sec'], [120, '2 min']], d: 90 }, { k: 'fill', label: 'Fill with bots to', v: [[0, 'No bots'], [4, '4 players'], [6, '6 players'], [8, '8 players']], d: 6 }],
    start(S) { S.g = { rd: 0, pl: S.seats.map((_, i) => player(i)), fx: [], fi: Math.floor(Date.now() / 100) % 1e8 }; round(S); return S.g; },
    join(S, i) { S.g.pl[i] = player(i); },
    act(S, i, a) {
      const g = S.g, o = g.pl[i]; if (S.ph !== 'play' || !o || o.role !== 'h' || g.sub === 'res') return;
      if (a.t === 'copy') { const p = near(g, o); if (p && p.t !== o.d) { o.d = p.t; fx(g, 'd', o.x, o.y); } }
      if (a.t === 'squeak' && g.sub === 'seek' && o.tn <= 0) { o.tn = 6; o.sc += 5; fx(g, 'q', o.x, o.y, 1); }
    },
    tick(S, dt, inp) {
      const g = S.g; if (S.ph !== 'play') return; g.tl -= dt;
      if (g.sub === 'res') { if (g.tl <= 0) { if (g.rd + 1 >= S.opt.rounds) S.ph = 'end'; else { g.rd++; round(S); } } return; }
      g.pl.forEach((o, i) => {
        for (const k of ['st', 'sw', 'tn']) o[k] = Math.max(0, (o[k] || 0) - dt); if (o.role === 's' && g.sub === 'hide') { o.m = 0; return; }
        const seat = S.seats[i], n = seat?.bot ? bot(g, o, dt) : inp[seat?.c] || {}; const mx = o.st > 0 ? 0 : U.clamp(U.num(n.x), -1, 1), my = o.st > 0 ? 0 : U.clamp(U.num(n.y), -1, 1);
        o.m = Math.hypot(mx, my) > .1 ? 1 : 0; step(o, mx, my, dt, g.seed, g.pl); if (n.a != null) o.a = U.num(n.a);
        if (o.role === 's' && n.f) { if (!o.held) swing(g, o); o.held = !seat?.bot; } else o.held = false;
        if (o.role === 'h' && g.sub === 'seek') o.sc += dt;
      });
      if (g.sub === 'seek' && (g.sq -= dt) <= 0) { g.sq = 12; for (const o of g.pl) if (o.role === 'h') fx(g, 'q', o.x + (Math.random() - .5) * 90, o.y + (Math.random() - .5) * 90); }
      const left = g.pl.filter(o => o.role === 'h');
      if (g.sub === 'hide' && g.tl <= 0) { g.sub = 'seek'; g.tl = S.opt.secs; fx(g, 'g', 0, 0); }
      else if (g.sub === 'seek' && (g.tl <= 0 || !left.length)) { left.forEach(o => { o.sc += 25; }); g.sub = 'res'; g.tl = 7; fx(g, left.length ? 'H' : 'S', 0, 0); }
    },
    pack: g => ({ s: g.seed, u: g.sub, rd: g.rd, tl: +g.tl.toFixed(1), sq: +g.sq.toFixed(1), fi: g.fi, fx: g.fx, pl: g.pl.map(o => [o.id, Math.round(o.x * 10) / 10, Math.round(o.y * 10) / 10, +o.a.toFixed(2), o.role, o.d, o.hp, +o.st.toFixed(1), o.m, Math.round(o.sc), +o.sw.toFixed(2), +o.tn.toFixed(1), o.orig]) }),
    unpack: p => ({ seed: p.s, sub: p.u, rd: p.rd, tl: p.tl, sq: p.sq, fi: p.fi, fx: p.fx.slice(), pl: p.pl.map(([id, x, y, a, role, d, hp, st, m, sc, sw, tn, orig]) => ({ id, x, y, a, role, d: PROPS[d] ? d : -1, hp, st, m, sc, sw, tn, orig })) }),
    result(S) { const r = S.g.pl.slice().sort((a, b) => b.sc - a.sc); return { win: r[0].id, title: `${S.seats[r[0].id]?.n || 'Nobody'} wins`, head: ['Player', 'Points'], rows: r.map(o => [o.id, S.seats[o.id]?.n, Math.round(o.sc)]) }; },
    mount(el, v) {
      V = v; el.innerHTML = '<div class="arena props"><div class="hud"><span class="clock"></span><div class="score"></div></div><div class="role"></div><div class="feed" role="status"></div><div class="pad"><button data-k="squeak">Squeak <kbd>Q</kbd></button><button data-k="copy">Copy furniture <kbd>E</kbd></button><button data-k="tag">Tag</button></div></div>';
      hud = el.firstChild; st = makeStage(hud); pred = null; cam = null; waves = []; feed = []; lastFx = v.S.g.fi; if (!house) paintHouse(); dark = document.createElement('canvas');
      st.onKey = k => { if (k === 'KeyE') V.act({ t: 'copy' }); if (k === 'KeyQ') V.act({ t: 'squeak' }); };
      hud.querySelector('.pad').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); Sound.wake(); if (b.dataset.k === 'tag') st.firedAt = performance.now(); else V.act({ t: b.dataset.k }); });
      hud.querySelector('.pad').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) { if (b.dataset.k === 'tag') st.firedAt = performance.now(); else V.act({ t: b.dataset.k }); } });
    },
    unmount() { st?.destroy(); st = null; },
    frame(v, now, dt) {
      V = v; const S = v.S, g = S.g, c = st.c, me = g.pl[v.seat], frozen = S.ph !== 'play' || g.sub === 'res' || (me?.role === 's' && g.sub === 'hide') || me?.st > 0;
      const [mx, my] = frozen ? [0, 0] : st.move(); const pl = v.ents('pl').map(o => ({ ...o }));
      const mine = me && pl.find(o => o.id === v.seat);
      if (me && mine) {
        if (!pred || Math.hypot(pred.x - me.x, pred.y - me.y) > 90 || v.host) pred = { x: me.x, y: me.y, a: pred?.a || 0 };
        pred.role = me.role; pred.d = me.d;
        if (!v.host) { step(pred, mx, my, dt, g.seed, pl.filter(o => o.id !== v.seat)); const k = Math.min(1, dt * (mx || my ? 2.5 : 9)); pred.x += (me.x - pred.x) * k; pred.y += (me.y - pred.y) * k; }
        Object.assign(mine, { x: pred.x, y: pred.y });
      }
      const boxH = st.h, seen = U.clamp(st.w / 1.05, 380, WW), s = Math.max(st.w / seen, Math.min(st.w / WW, boxH / WH)), vw = st.w / s, vh = boxH / s;
      const fo = mine || { x: WW / 2, y: WH / 2 }, cx = vw >= WW ? WW / 2 : U.clamp(fo.x, vw / 2, WW - vw / 2), cy = vh >= WH ? WH / 2 : U.clamp(fo.y, vh / 2, WH - vh / 2);
      if (!cam || Math.hypot(cam.x - cx, cam.y - cy) > 400) cam = { x: cx, y: cy }; cam.x += (cx - cam.x) * Math.min(1, dt * 9); cam.y += (cy - cam.y) * Math.min(1, dt * 9);
      const ox = st.w / 2 - cam.x * s, oy = st.h / 2 - cam.y * s;
      if (mine) { if (!st.touch && st.px != null && me.role === 's') pred.a = Math.atan2((st.py - oy) / s - mine.y, (st.px - ox) / s - mine.x); else if (mx || my) pred.a = Math.atan2(my, mx); mine.a = pred.a; v.input({ x: +mx.toFixed(2), y: +my.toFixed(2), a: +pred.a.toFixed(2), f: !st.touch && st.fire() || now - st.firedAt < 130 ? 1 : 0 }); }
      for (const f of g.fx) if (f[0] > lastFx) {
        lastFx = f[0]; const [, k, x, y, a, b] = f, nm = i => S.seats[i]?.n || 'Someone';
        if (k === 'q') { Sound.play('squeak'); waves.push({ x, y, t: now, c: '#fff' }); } if (k === 'w') Sound.play('swing'); if (k === 'd') { Sound.play('morph'); if (me?.role === 'h') waves.push({ x, y, t: now, c: '#f6c65b', s: 1 }); }
        if (k === 'c') { Sound.play('take'); waves.push({ x, y, t: now, c: '#f6c65b' }); feed.push([now, `${nm(a)} found ${nm(b)}`]); } if (k === 'm') { Sound.play('bad'); waves.push({ x, y, t: now, c: '#d8432b', s: 1 }); } if (k === 'z') feed.push([now, `${nm(a)} is stunned`]);
        if (k === 'g') { Sound.play('power'); feed.push([now, 'The seekers are loose']); } if (k === 'H') { Sound.play('win'); feed.push([now, 'Time is up. Hiders survive']); } if (k === 'S') { Sound.play('win'); feed.push([now, 'Every hider was found']); }
      }
      c.setTransform(st.d, 0, 0, st.d, 0, 0); c.fillStyle = '#3a1a30'; c.fillRect(0, 0, st.w, st.h); c.save(); c.translate(ox, oy); c.scale(s, s); c.drawImage(house, 0, 0, WW, WH);
      const hunter = me?.role === 's' && S.ph === 'play' && g.sub !== 'res', poly = hunter ? light(mine) : null, pr = layout(g.seed);
      const show = o => { c.save(); c.translate(o.x, o.y); if (o.t != null) DRAW[o.t]?.(c); else if (o.role === 'h' && o.d >= 0) { if (o.m) c.rotate(Math.sin(now / 60) * .07); DRAW[o.d](c); if (o.id === v.seat || !hunter) { c.strokeStyle = o.id === v.seat ? '#fff' : 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.ellipse(0, 3, PROPS[o.d].r + 7, (PROPS[o.d].r + 7) * .5, 0, 0, 7); c.stroke(); c.setLineDash([]); } } else person(c, o, PLAYER_COLORS[o.id], now); c.restore(); };
      const byY = (a, b) => a.y - b.y, seekers = pl.filter(o => o.role === 's'), hid = pl.filter(o => o.role === 'h');
      const target = me?.role === 'h' && g.sub !== 'res' ? near(g, mine) : null; if (target) { U.oval(c, target.x, target.y + 3, PROPS[target.t].r + 8, (PROPS[target.t].r + 8) * .55, 'rgba(246,198,91,.75)'); }
      if (hunter) {
        c.save(); trace(c, poly); c.clip(); [...pr, ...hid].sort(byY).forEach(show); c.restore();
        dark.width = Math.ceil(st.w / 2); dark.height = Math.ceil(st.h / 2); const k = dark.getContext('2d'); k.fillStyle = 'rgba(30,10,28,.8)'; k.fillRect(0, 0, dark.width, dark.height); k.scale(.5, .5); k.translate(ox, oy); k.scale(s, s); k.globalCompositeOperation = 'destination-out';
        const gr = k.createRadialGradient(mine.x, mine.y, 30, mine.x, mine.y, FAR); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.7, 'rgba(0,0,0,.92)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); k.fillStyle = gr; trace(k, poly); k.fill();
        c.save(); c.setTransform(st.d, 0, 0, st.d, 0, 0); c.drawImage(dark, 0, 0, st.w, st.h); c.restore(); seekers.sort(byY).forEach(show);
      } else {
        for (const o of seekers) if (g.sub === 'seek') { c.fillStyle = 'rgba(255,238,170,.28)'; trace(c, light(o)); c.fill(); }
        [...pr, ...pl].sort(byY).forEach(show);
      }
      for (const o of seekers) if (o.sw > .2) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5; c.beginPath(); c.arc(o.x, o.y, 42, o.a - .9, o.a + .9); c.stroke(); }
      waves = waves.filter(w => now - w.t < (w.s ? 450 : 1300)); for (const w of waves) { const k = (now - w.t) / (w.s ? 450 : 1300); c.strokeStyle = w.c; c.globalAlpha = 1 - k; c.lineWidth = 4; for (const e of [0, 18]) { c.beginPath(); c.arc(w.x, w.y, 10 + e + k * (w.s ? 26 : 70), 0, 7); c.stroke(); } c.globalAlpha = 1; }
      c.font = '700 12px Figtree, sans-serif'; c.textAlign = 'center'; for (const o of pl) if (o.id !== v.seat && (o.role === 's' || !hunter)) { c.fillStyle = hunter ? '#fff' : '#3a1a30'; c.fillText(S.seats[o.id]?.n || '', o.x, o.y + 22); }
      c.restore();
      if (me?.role === 's' && g.sub === 'hide' && S.ph === 'play') { c.textAlign = 'center'; c.fillStyle = '#3a1a30'; c.fillRect(0, 0, st.w, st.h); const y = st.h * .42, z = Math.min(st.w, st.h) / 330; for (const d of [-60, 60]) { c.strokeStyle = '#f2a7a0'; c.lineWidth = 9 * z; c.lineCap = 'round'; c.beginPath(); c.arc(st.w / 2 + d * z, y - 14 * z, 32 * z, .35, Math.PI - .35); c.stroke(); } c.fillStyle = '#fff'; c.font = `${Math.round(54 * z)}px Unbounded, sans-serif`; c.fillText(Math.max(0, Math.ceil(g.tl)), st.w / 2, y + 88 * z); c.font = '600 17px Figtree, sans-serif'; c.fillText('Eyes closed. You are the seeker.', st.w / 2, y + 88 * z + 32); }
      st.drawSticks();
      const set = (q, h) => { const e = hud.querySelector(q); if (e._h !== h) e.innerHTML = e._h = h; };
      set('.clock', U.mmss(g.tl)); set('.score', g.pl.slice().sort((a, b) => b.sc - a.sc).map(o => `<span class="${o.id === v.seat ? 'me ' : ''}${o.role === 's' ? 'seek' : ''}"><i style="background:${PLAYER_COLORS[o.id]}"></i>${U.esc(S.seats[o.id]?.n)} <b>${Math.round(U.num(o.sc))}</b></span>`).join(''));
      const n = g.pl.filter(o => o.role === 'h').length, hearts = me ? `<span class="hp" aria-label="${U.num(me.hp)} hearts">${Array.from({ length: Math.max(0, Math.min(5, U.num(me.hp))) }, () => '<svg viewBox="0 0 20 18"><path d="M10 17C-6 7 4-3 10 4c6-7 16 3 0 13z"/></svg>').join('')}</span>` : '';
      set('.role', `Round ${U.num(g.rd) + 1} of ${U.num(S.opt.rounds)}. ` + (!me ? 'Watching.' : g.sub === 'res' ? (n ? 'Hiders survived.' : 'Seekers win the round.') : me.role === 's' ? `You are seeking. ${n} hidden. ${hearts}` : g.sub === 'hide' ? 'You are hiding. Find something to copy.' : me.d < 0 ? 'Copy some furniture!' : `You are a ${PROPS[me.d].n}. Hold still.`));
      const hide = (k, h) => { hud.querySelector(`[data-k=${k}]`).hidden = h; }; const play = S.ph === 'play' && g.sub !== 'res' && !!me; hide('squeak', !play || me.role !== 'h' || g.sub !== 'seek'); hud.querySelector('[data-k=squeak]').disabled = me?.tn > 0; hide('copy', !play || me.role !== 'h' || !target); hide('tag', !play || me.role !== 's' || g.sub !== 'seek');
      feed = feed.filter(f => now - f[0] < 3500); const ft = feed.slice(-3).map(f => f[1]).join('\n'), fe = hud.querySelector('.feed'); if (fe.textContent !== ft) fe.textContent = ft;
    },
    _t: { layout, wall, W, H, T, FLOOR, ROOMS, DOORS, PROPS, step, near, light, FAR, NEAR, CONE },
  };
}
