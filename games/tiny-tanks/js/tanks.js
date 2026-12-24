'use strict';
// Tiny Tanks: top-down tanks, shells that ricochet off steel, brick walls that break.
{
  const W = 20, H = 13, T = 40, R = 14, SHELL = 4, SPEED = 118;
  const SPAWN = [[1, 1], [18, 11], [18, 1], [1, 11], [9, 1], [10, 11]];
  const PW = ['shield', 'triple', 'speed'];
  function makeMap(seed) {
    for (let k = 0; ; k++) {
      const r = U.rng(seed + k * 7919), m = Array.from({ length: W * H }, () => '.');
      const put = (x, y, c) => { for (const [a, b] of [[x, y], [W - 1 - x, y], [x, H - 1 - y], [W - 1 - x, H - 1 - y]]) m[b * W + a] = c; };
      for (let y = 1; y <= 6; y++) for (let x = 1; x < 10; x++) { const v = r(); if (v < .11) put(x, y, '#'); else if (v < .38) put(x, y, 'b'); }
      for (let x = 0; x < W; x++) { m[x] = m[(H - 1) * W + x] = '#'; } for (let y = 0; y < H; y++) { m[y * W] = m[y * W + W - 1] = '#'; }
      for (const [sx, sy] of SPAWN) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = sx + x, b = sy + y; if (a > 0 && b > 0 && a < W - 1 && b < H - 1 && Math.abs(x) + Math.abs(y) < 2) m[b * W + a] = '.'; }
      const ok = (x, y) => m[y * W + x] !== '#';
      if (SPAWN.every(([x, y]) => U.path(W, H, ok, 1, 1, x, y))) return m;
    }
  }
  const solidIn = m => (x, y) => x < 0 || y < 0 || x >= W || y >= H || m[y * W + x] !== '.';
  const steelIn = m => (x, y) => x < 0 || y < 0 || x >= W || y >= H || m[y * W + x] === '#';
  function step(o, mx, my, dt, map, sp) {
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    o.x += mx * sp * dt; o.y += my * sp * dt; U.pushOut(o, R, solidIn(map), T);
    if (l > .1) { let d = U.angDiff(o.a, Math.atan2(my, mx)); if (Math.abs(d) > Math.PI / 2) d = U.angDiff(o.a + Math.PI, Math.atan2(my, mx)); o.a += U.clamp(d, -7 * dt, 7 * dt); }
  }
  const spd = o => SPEED * (o.sp > 0 ? 1.5 : 1);
  const fx = (g, k, x, y, a = 0, b = 0) => { g.fx.push([++g.fi, k, Math.round(x), Math.round(y), a, b]); if (g.fx.length > 9) g.fx.shift(); };
  const tank = (i, n) => { const [x, y] = SPAWN[n % 6]; return { id: i, x: x * T + T / 2, y: y * T + T / 2, a: 0, t: x < 10 ? 0 : Math.PI, hp: 3, dead: 0, k: 0, d: 0, sh: 1.5, tr: 0, sp: 0, cd: 0 }; };
  let brain = {};

  function bot(g, o, dt) {
    const b = brain[o.id] = brain[o.id] || { think: 0, x: 0, y: 0, a: o.t, f: false, str: 1 }, map = g.map; b.think -= dt;
    if (b.think <= 0) {
      b.think = .22 + Math.random() * .2; b.f = false; if (Math.random() < .15) b.str *= -1;
      const foes = g.tk.filter(e => e.id !== o.id && !e.dead).sort((p, q) => Math.hypot(p.x - o.x, p.y - o.y) - Math.hypot(q.x - o.x, q.y - o.y)), e = foes[0];
      if (!e) { b.x = b.y = 0; return b; }
      const d = Math.hypot(e.x - o.x, e.y - o.y), los = U.clear(o.x, o.y, e.x, e.y, solidIn(map), T);
      if (los && d < 380) {
        const a = Math.atan2(e.y - o.y, e.x - o.x); b.a = a + (Math.random() - .5) * .34; b.f = Math.random() < .62;
        const s = d > 210 ? .5 : d < 110 ? -.8 : 0; b.x = Math.cos(a) * s - Math.sin(a) * b.str * .8; b.y = Math.sin(a) * s + Math.cos(a) * b.str * .8;
      } else {
        const pw = g.pw.find(p => Math.hypot(p.x - o.x, p.y - o.y) < 220), to = pw || e, tx = Math.floor(o.x / T), ty = Math.floor(o.y / T);
        const p = U.path(W, H, (x, y) => !steelIn(map)(x, y), tx, ty, Math.floor(to.x / T), Math.floor(to.y / T));
        if (p?.length) {
          const [nx, ny] = p[0], ox = nx * T + T / 2 - o.x, oy = ny * T + T / 2 - o.y, a = Math.atan2(oy, ox), brick = map[ny * W + nx] === 'b';
          b.a = a; b.f = brick; b.x = brick ? 0 : Math.cos(a); b.y = brick ? 0 : Math.sin(a); b.think = brick ? .3 : .12;
        } else { b.x = to.x - o.x; b.y = to.y - o.y; }
      }
    }
    return b;
  }

  // ---- drawing -----------------------------------------------------------
  let st, V, pred, parts = [], lastFx = 0, wallKey = '', wallCv, ground, feed = [], sent = 0, hud, tread = [];
  function paintGround() {
    ground = document.createElement('canvas'); ground.width = W * T * 2; ground.height = H * T * 2; const c = ground.getContext('2d'), r = U.rng(5); c.scale(2, 2);
    c.fillStyle = '#e2bf78'; c.fillRect(0, 0, W * T, H * T);
    for (let i = 0; i < 26; i++) U.oval(c, r() * 800, r() * 520, 30 + r() * 70, 14 + r() * 26, r() < .5 ? '#dbb56b' : '#e8c988');
    for (let i = 0; i < 260; i++) U.disc(c, r() * 800, r() * 520, .8 + r() * 1.4, r() < .5 ? '#c99f56' : '#f0d79d');
  }
  function paintWalls(m) {
    wallCv = wallCv || document.createElement('canvas'); wallCv.width = W * T * 2; wallCv.height = H * T * 2; const c = wallCv.getContext('2d'); c.scale(2, 2);
    const each = f => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x] !== '.') f(m[y * W + x], x * T, y * T, x, y); };
    c.fillStyle = 'rgba(80,46,10,.32)'; each((k, x, y) => c.fillRect(x + 7, y + 9, T, T));
    each((k, x, y, gx, gy) => {
      if (k === '#') {
        c.fillStyle = '#4c5a52'; c.fillRect(x, y, T, T); c.fillStyle = '#6d7d73'; c.fillRect(x + 3, y + 3, T - 6, T - 9); c.fillStyle = '#839489'; c.fillRect(x + 3, y + 3, T - 6, 4);
        for (const [a, b] of [[8, 11], [32, 11], [8, 27], [32, 27]]) U.disc(c, x + a, y + b, 2, '#3b4740');
      } else {
        c.fillStyle = '#7d2f1b'; c.fillRect(x, y, T, T);
        for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) { const bx = Math.max(0, i * 20 + (j % 2 ? 10 : 0)), ex = Math.min(T, i * 20 + (j % 2 ? 10 : 0) + 18.5); if (ex <= bx) continue; c.fillStyle = (gx + gy + i + j) % 3 ? '#bd5231' : '#cf6a42'; c.fillRect(x + bx, y + j * 10, ex - bx, 8.4); c.fillStyle = 'rgba(255,220,180,.25)'; c.fillRect(x + bx, y + j * 10, ex - bx, 1.6); }
      }
    });
  }
  function drawTank(c, o, col, me) {
    c.save(); c.translate(o.x, o.y);
    c.save(); c.translate(4, 6); c.rotate(o.a); c.fillStyle = 'rgba(80,46,10,.32)'; U.rr(c, -17, -15, 34, 30, 5); c.fill(); c.restore();
    c.save(); c.rotate(o.a); c.fillStyle = '#2d2a26';
    U.rr(c, -17, -15, 34, 8, 3); c.fill(); U.rr(c, -17, 7, 34, 8, 3); c.fill(); c.fillStyle = '#5a544b'; const s = ((o.x + o.y) * .8) % 6; for (let i = -16 + (s + 6) % 6; i < 16; i += 6) { c.fillRect(i, -14, 2, 6); c.fillRect(i, 8, 2, 6); }
    c.fillStyle = col; U.rr(c, -14, -10, 28, 20, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-12, -9, 24, 3); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-12, 6, 24, 3); c.restore();
    c.save(); c.rotate(o.t); c.fillStyle = '#2d2a26'; U.rr(c, 4, -3.500, 20, 7, 2); c.fill(); c.fillStyle = '#5a544b'; c.fillRect(6, -2.500, 16, 2); c.restore();
    U.disc(c, 0, 0, 9, 'rgba(0,0,0,.28)'); U.disc(c, 0, -1, 8.500, col); U.disc(c, -2.500, -3.500, 3, 'rgba(255,255,255,.4)');
    if (o.sh > 0) { c.strokeStyle = `rgba(255,255,255,${.55 + .3 * Math.sin(performance.now() / 90)})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.stroke(); }
    c.restore();
    for (let i = 0; i < 3; i++) { c.fillStyle = i < o.hp ? '#fff' : 'rgba(60,30,0,.35)'; c.fillRect(o.x - 14 + i * 10, o.y - 29, 8, 4); }
    if (me) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(o.x - 5, o.y - 40); c.lineTo(o.x + 5, o.y - 40); c.lineTo(o.x, o.y - 33); c.fill(); }
  }
  function burst(x, y, n, cols, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = sp * (.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, r: 2 + Math.random() * 5, c: cols[i % cols.length] }); } }

  Arcade.games.tanks = {
    id: 'tanks', title: 'Tiny Tanks', min: 2, max: 6, bots: 'count', live: true,
    how: ['Drive with W A S D or the arrow keys. Aim with the mouse, and click or press Space to fire.', 'On a phone, hold it sideways: the left thumb drives, the right thumb aims and fires.', 'Shells bounce off steel twice and break brick. After a bounce, your own shell can hit you.', 'Three hits destroy a tank. Pick up crates for a shield, triple shot or speed.'],
    opts: [{ k: 'goal', label: 'First to', v: [[5, '5 kills'], [10, '10 kills'], [15, '15 kills']], d: 10 }, { k: 'mins', label: 'Time limit', v: [[2, '2 min'], [4, '4 min'], [6, '6 min']], d: 4 }, { k: 'fill', label: 'Fill with bots to', v: [[0, 'No bots'], [3, '3 tanks'], [4, '4 tanks'], [6, '6 tanks']], d: 4 }],
    start(S) { brain = {}; const g = { map: makeMap(U.seed()), tl: S.opt.mins * 60, tk: [], bl: [], pw: [], fx: [], fi: Math.floor(Date.now() / 100) % 1e8, bi: 0, nx: 6 }; S.seats.forEach((_, i) => g.tk.push(tank(i, i))); return g; },
    join(S, i) { S.g.tk[i] = tank(i, i); },
    act() {},
    tick(S, dt, inp) {
      const g = S.g; if (S.ph !== 'play') return; g.tl -= dt; const solid = solidIn(g.map);
      g.tk.forEach((o, i) => {
        const seat = S.seats[i]; for (const k of ['sh', 'tr', 'sp', 'cd']) o[k] = Math.max(0, o[k] - dt);
        if (o.dead > 0) {
          o.dead -= dt; if (o.dead <= 0) { const far = SPAWN.map((s, n) => [n, Math.min(...g.tk.filter(e => e !== o && !e.dead).map(e => Math.hypot(e.x - s[0] * T, e.y - s[1] * T)), 999)]).sort((a, b) => b[1] - a[1])[0][0], n = tank(i, far); Object.assign(o, { x: n.x, y: n.y, t: n.t, hp: 3, dead: 0, sh: 2, tr: 0, sp: 0 }); }
          return;
        }
        const n = seat?.bot ? bot(g, o, dt) : inp[seat?.c] || {};
        const mx = U.clamp(U.num(n.x), -1, 1), my = U.clamp(U.num(n.y), -1, 1);
        step(o, mx, my, dt, g.map, spd(o) * (seat?.bot ? .82 : 1)); if (n.a != null) o.t = U.num(n.a);
        if (n.f && o.cd <= 0 && g.bl.filter(b => b.o === i).length < (o.tr > 0 ? 9 : 4)) {
          o.cd = seat?.bot ? .75 : .36;
          for (const d of o.tr > 0 ? [-.2, 0, .2] : [0]) { const a = o.t + d; let bx = o.x + Math.cos(a) * 22, by = o.y + Math.sin(a) * 22; if (solid(Math.floor(bx / T), Math.floor(by / T))) { const tx = Math.floor(bx / T), ty = Math.floor(by / T); if (g.map[ty * W + tx] === 'b') { g.map[ty * W + tx] = '.'; fx(g, 'k', bx, by); continue; } bx = o.x; by = o.y; } g.bl.push({ id: ++g.bi, x: bx, y: by, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, n: 2, o: i, l: 3 }); }
          fx(g, 's', o.x + Math.cos(o.t) * 24, o.y + Math.sin(o.t) * 24);
        }
        const p = g.pw.findIndex(p => Math.hypot(p.x - o.x, p.y - o.y) < 26);
        if (p >= 0) { const k = g.pw.splice(p, 1)[0]; if (k.k === 0) o.sh = 8; if (k.k === 1) o.tr = 8; if (k.k === 2) o.sp = 8; fx(g, 'p', o.x, o.y, k.k); }
      });
      for (const b of g.bl) {
        b.l -= dt; const n = 2 + Math.floor(dt * 320 / 8);
        for (let s = 0; s < n && b.l > 0; s++) {
          for (const [p, v] of [['x', 'vx'], ['y', 'vy']]) {
            const was = b[p]; b[p] += b[v] * dt / n; const tx = Math.floor((b.x + (p === 'x' ? Math.sign(b.vx) * SHELL : 0)) / T), ty = Math.floor((b.y + (p === 'y' ? Math.sign(b.vy) * SHELL : 0)) / T);
            if (!solid(tx, ty)) continue;
            if (g.map[ty * W + tx] === 'b') { g.map[ty * W + tx] = '.'; fx(g, 'k', tx * T + 20, ty * T + 20); b.l = 0; break; }
            b[p] = was; b[v] *= -1; if (--b.n < 0) { b.l = 0; break; } fx(g, 'b', b.x, b.y);
          }
          if (b.l <= 0) break;
          const o = g.tk.find(o => !o.dead && (o.id !== b.o || b.n < 2) && Math.hypot(o.x - b.x, o.y - b.y) < R + SHELL);
          if (o) {
            b.l = 0; if (o.sh > 0) { fx(g, 'b', b.x, b.y); break; }
            if (--o.hp > 0) fx(g, 'h', b.x, b.y);
            else { o.dead = 2.6; o.d++; const by = g.tk[b.o]; if (by && by !== o) by.k++; else o.k = Math.max(0, o.k - 1); fx(g, 'x', o.x, o.y, b.o, o.id); }
          }
        }
      }
      g.bl = g.bl.filter(b => b.l > 0);
      g.nx -= dt; if (g.nx <= 0 && g.pw.length < 3) { g.nx = 7 + Math.random() * 5; const free = []; g.map.forEach((c, i) => { const x = i % W * T + 20, y = Math.floor(i / W) * T + 20; if (c === '.' && g.tk.every(o => Math.hypot(o.x - x, o.y - y) > 90) && g.pw.every(p => p.x !== x || p.y !== y)) free.push([x, y]); }); if (free.length) { const [x, y] = free[Math.floor(Math.random() * free.length)]; g.pw.push({ x, y, k: Math.floor(Math.random() * 3) }); } }
      if (g.tl <= 0 || g.tk.some(o => o.k >= S.opt.goal)) { g.tl = Math.max(0, g.tl); S.ph = 'end'; }
    },
    pack: g => ({ m: g.map.join(''), tl: +g.tl.toFixed(1), fi: g.fi, bi: g.bi, fx: g.fx, pw: g.pw.map(p => [p.x, p.y, p.k]),
      tk: g.tk.map(o => [o.id, Math.round(o.x * 10) / 10, Math.round(o.y * 10) / 10, +o.a.toFixed(2), +o.t.toFixed(2), o.hp, +o.dead.toFixed(1), o.k, o.d, +o.sh.toFixed(1), +o.tr.toFixed(1), +o.sp.toFixed(1)]),
      bl: g.bl.map(b => [b.id, Math.round(b.x), Math.round(b.y), Math.round(b.vx), Math.round(b.vy), b.n, b.o, +b.l.toFixed(1)]) }),
    unpack: p => ({ map: [...p.m], tl: p.tl, fi: p.fi, bi: p.bi, nx: 5, fx: p.fx.slice(), pw: p.pw.map(([x, y, k]) => ({ x, y, k })),
      tk: p.tk.map(([id, x, y, a, t, hp, dead, k, d, sh, tr, sp]) => ({ id, x, y, a, t, hp, dead, k, d, sh, tr, sp, cd: 0 })), bl: p.bl.map(([id, x, y, vx, vy, n, o, l]) => ({ id, x, y, vx, vy, n, o, l })) }),
    result(S) { const r = S.g.tk.slice().sort((a, b) => b.k - a.k || a.d - b.d); return { win: r[0].id, title: `${S.seats[r[0].id]?.n || 'Nobody'} wins`, head: ['Tank', 'Kills', 'Deaths'], rows: r.map(o => [o.id, S.seats[o.id]?.n, o.k, o.d]) }; },
    mount(el, v) { V = v; el.innerHTML = '<div class="arena tanks"><div class="hud"><span class="clock"></span><div class="score"></div></div><div class="feed" role="status"></div></div>'; hud = el.firstChild; st = makeStage(hud, { twin: true }); pred = null; parts = []; feed = []; tread = []; wallKey = ''; lastFx = v.S.g.fi; if (!ground) paintGround(); },
    unmount() { st?.destroy(); st = null; },
    frame(v, now, dt) {
      V = v; const S = v.S, g = S.g, c = st.c, me = g.tk[v.seat];
      const s = Math.min(st.w / (W * T), st.h / (H * T)), ox = (st.w - W * T * s) / 2, oy = (st.h - H * T * s) / 2;
      const [mx, my] = S.ph === 'play' ? st.move() : [0, 0];
      let mine = null;
      if (me && !me.dead) {
        if (!pred || pred.dead) pred = { x: me.x, y: me.y, a: me.a, t: me.t };
        if (v.host) Object.assign(pred, { x: me.x, y: me.y, a: me.a });
        else { step(pred, mx, my, dt, g.map, spd(me)); const ex = me.x - pred.x, ey = me.y - pred.y, e = Math.hypot(ex, ey); if (e > 90) { pred.x = me.x; pred.y = me.y; } else { const k = Math.min(1, dt * (mx || my ? 2.5 : 9)); pred.x += ex * k; pred.y += ey * k; } }
        const stick = st.aim(); if (stick) pred.t = stick.a; else if (!st.touch && st.px != null) pred.t = Math.atan2((st.py - oy) / s - pred.y, (st.px - ox) / s - pred.x); else if (mx || my) pred.t = Math.atan2(my, mx);
        mine = { ...me, x: pred.x, y: pred.y, a: pred.a, t: pred.t };
      } else if (pred) pred.dead = true;
      if (v.seat >= 0) v.input({ x: +mx.toFixed(2), y: +my.toFixed(2), a: +(pred?.t || 0).toFixed(2), f: st.fire() ? 1 : 0 });
      for (const f of g.fx) if (f[0] > lastFx) {
        lastFx = f[0]; const [, k, x, y, a, b] = f;
        if (k === 's') { Sound.play('shot'); burst(x, y, 4, ['#fff3c9', '#f2b13d'], 60); } if (k === 'b') { Sound.play('bounce'); burst(x, y, 4, ['#fff', '#cfd8d2'], 70); }
        if (k === 'k') { Sound.play('brick'); burst(x, y, 14, ['#bd5231', '#7d2f1b', '#cf6a42'], 120); } if (k === 'h') { Sound.play('hit'); burst(x, y, 8, ['#fff', '#d8432b'], 90); }
        if (k === 'x') { Sound.play('boom'); burst(x, y, 34, ['#f2b13d', '#d8432b', '#4b3a2c', '#fff3c9'], 190); feed.push({ a, b, t: now }); } if (k === 'p') { Sound.play('power'); burst(x, y, 12, ['#fff'], 90); }
      }
      const wk = g.map.join(''); if (wk !== wallKey) { wallKey = wk; paintWalls(g.map); }
      c.setTransform(st.d, 0, 0, st.d, 0, 0); c.fillStyle = '#4c5a52'; c.fillRect(0, 0, st.w, st.h); c.translate(ox, oy); c.scale(s, s);
      c.drawImage(ground, 0, 0, W * T, H * T);
      const tk = v.ents('tk').map(o => (mine && o.id === v.seat ? mine : o));
      for (const o of tk) if (!o.dead) { const l = tread.findLast?.(t => t.id === o.id); if (!l || Math.hypot(l.x - o.x, l.y - o.y) > 7) tread.push({ id: o.id, x: o.x, y: o.y, a: o.a, t: now }); }
      tread = tread.filter(t => now - t.t < 4000); for (const t of tread) { c.save(); c.translate(t.x, t.y); c.rotate(t.a); c.fillStyle = `rgba(140,96,36,${.3 * (1 - (now - t.t) / 4000)})`; c.fillRect(-2, -14, 4, 6); c.fillRect(-2, 8, 4, 6); c.restore(); }
      c.drawImage(wallCv, 0, 0, W * T, H * T);
      for (const p of g.pw) { const b = Math.sin(now / 250 + p.x) * 2; c.fillStyle = 'rgba(80,46,10,.3)'; c.fillRect(p.x - 9, p.y - 5, 24, 22); c.fillStyle = '#fff'; U.rr(c, p.x - 13, p.y - 13 + b, 26, 24, 4); c.fill(); c.fillStyle = ['#2a6fb0', '#d8432b', '#3d8b4a'][p.k]; c.beginPath(); const y = p.y - 1 + b; if (p.k === 0) { c.moveTo(p.x, y - 8); c.lineTo(p.x + 7, y - 5); c.quadraticCurveTo(p.x + 7, y + 5, p.x, y + 8); c.quadraticCurveTo(p.x - 7, y + 5, p.x - 7, y - 5); } else if (p.k === 1) { for (const d of [-7, 0, 7]) c.rect(p.x + d - 2, y - 7 + Math.abs(d) / 3, 4, 13); } else { c.moveTo(p.x + 2, y - 9); c.lineTo(p.x - 6, y + 2); c.lineTo(p.x - 1, y + 2); c.lineTo(p.x - 2, y + 9); c.lineTo(p.x + 6, y - 2); c.lineTo(p.x + 1, y - 2); } c.fill(); }
      for (const o of tk) if (!o.dead) drawTank(c, o, PLAYER_COLORS[o.id], o.id === v.seat);
      for (const b of v.ents('bl')) { U.disc(c, b.x + 3, b.y + 4, 4, 'rgba(80,46,10,.3)'); U.disc(c, b.x, b.y, 4.500, '#2d2a26'); U.disc(c, b.x - 1, b.y - 1.500, 1.800, '#fff'); }
      parts = parts.filter(p => (p.l -= dt * 2.2) > 0); for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; c.globalAlpha = Math.min(1, p.l * 1.5); U.disc(c, p.x, p.y, p.r * p.l + 1, p.c); } c.globalAlpha = 1;
      c.font = '700 11px Figtree, sans-serif'; c.textAlign = 'center'; for (const o of tk) if (!o.dead && o.id !== v.seat) { c.fillStyle = '#3a2508'; c.fillText(S.seats[o.id]?.n || '', o.x, o.y + 30); }
      c.setTransform(st.d, 0, 0, st.d, 0, 0);
      if (!mine && me && S.ph === 'play') { c.fillStyle = 'rgba(30,20,5,.75)'; U.rr(c, st.w / 2 - 105, st.h / 2 - 24, 210, 48, 10); c.fill(); c.fillStyle = '#fff'; c.font = '700 18px Figtree, sans-serif'; c.fillText('Back in ' + Math.ceil(me.dead) + '…', st.w / 2, st.h / 2 + 6); }
      if (!st.touch && st.px != null) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(st.px, st.py, 9, 0, 7); c.moveTo(st.px - 14, st.py); c.lineTo(st.px - 5, st.py); c.moveTo(st.px + 14, st.py); c.lineTo(st.px + 5, st.py); c.stroke(); }
      st.drawSticks();
      hud.querySelector('.clock').textContent = U.mmss(g.tl);
      const sc = g.tk.slice().sort((a, b) => b.k - a.k).map(o => `<span${o.id === v.seat ? ' class="me"' : ''}><i style="background:${PLAYER_COLORS[o.id]}"></i>${U.esc(S.seats[o.id]?.n)} <b>${U.num(o.k)}</b></span>`).join(''); const se = hud.querySelector('.score'); if (se._h !== sc) se.innerHTML = se._h = sc;
      feed = feed.filter(f => now - f.t < 3500); const ft = feed.slice(-3).map(f => (f.a === f.b ? `${S.seats[f.b]?.n} hit their own tank` : `${S.seats[f.a]?.n} destroyed ${S.seats[f.b]?.n}`)).join('\n'), fe = hud.querySelector('.feed'); if (fe.textContent !== ft) fe.textContent = ft;
    },
    _t: { makeMap, W, H, T, step, spd, R },
  };
}
