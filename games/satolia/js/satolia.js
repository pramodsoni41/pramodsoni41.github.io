'use strict';
// Satolia, also called pithu or lagori: knock over seven stones, then rebuild them while the other side throws the ball at you.
{
  const { dist, alive, side, star, fx, say, nm, move, go, push, apart, make } = Desi, W = 900, H = 620, CX = 470, CY = 310, TX = 175, KEEP = 82, ROUND = 50, SWEEP = .27;
  const aim = g => Math.sin(g.ph * 2.3) * SWEEP, ball = g => g.bl[0], bat = (g, e) => e.id % 2 === g.bt;
  function home(g, e) {
    const l = side(g, e.id % 2), i = l.indexOf(e), n = l.length; if (e.s === 2) return [W * .5 + (i - n / 2) * 42, H + 44]; if (e.id === g.star) return [TX, CY];
    if (bat(g, e)) return [TX - 75, CY + (i - (n - 1) / 2) * 58]; const a = -1.9 + 3.8 * (n > 1 ? i / (n - 1) : .5); return [CX + Math.cos(a) * 190, CY + Math.sin(a) * 205];
  }
  function ready(S, g, wait) { // the batting side lines up for a throw
    g.sub = 'gap'; g.tm = wait; for (const e of g.pl) { e.s = 0; e.k = 0; e.d = 0; } g.st = g.st.map(() => [CX, CY, -2]); const l = side(g, g.bt), h = l.filter(e => !S.seats[e.id].bot), p = h.length ? h : l; star(g, p[g.tn[g.bt]++ % p.length].id); g.bl = [{ id: 0, x: TX, y: CY, z: 30, vx: 0, vy: 0, vz: 0, o: g.star, h: 0, l: -1 }];
  }
  function swap(S, g, wait) { g.bt = 1 - g.bt; g.tr = 3; ready(S, g, wait); }
  function round(S, g, t, why) { g.sc[t]++; say(g, why, 3); fx(g, 'w', CX, CY, t); if (g.sc[t] >= S.opt.goal) { g.sub = 'over'; g.tm = 2.2; return; } g.sub = 'done'; g.tm = 1.8; }
  function fly(g, dt) {
    const b = ball(g), n = Math.max(1, Math.ceil(dt * 520 / 12)); for (let i = 0; i < n; i++) {
      const q = dt / n; b.x += b.vx * q; b.y += b.vy * q; b.z += b.vz * q; b.vz -= 330 * q; if (b.z < 7) { b.z = 7; if (b.vz < -60) fx(g, 'd', b.x, b.y); b.vz *= -.5; if (Math.abs(b.vz) < 25) b.vz = 0; const f = Math.exp(-1.15 * q); b.vx *= f; b.vy *= f; }
      if (b.x < 10 || b.x > W - 10) { b.vx *= -.55; b.x = U.clamp(b.x, 10, W - 10); b.l = -1; } if (b.y < 10 || b.y > H - 10) { b.vy *= -.55; b.y = U.clamp(b.y, 10, H - 10); b.l = -1; }
      if (g.sub === 'fly' && Math.hypot(b.x - CX, b.y - CY) < 21 && b.z < 48) return true;
    } return false;
  }
  function launch(g, e, a, v = 560) { const b = ball(g); Object.assign(b, { x: e.x + Math.cos(a) * 16, y: e.y + Math.sin(a) * 16, z: 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 60, o: -1, l: e.id, h: 0 }); g.nt++; e.cd = .35; fx(g, 's', e.x, e.y, e.id); }
  const placed = g => g.st.filter(s => s[2] === -2).length;
  const D = {
    W, H, CX, CY, TX, KEEP, ROUND, aim, placed, ball,
    info: {
      id: 'satolia', title: 'Satolia',
      how: ['One side throws a ball at a pile of seven stones. Watch the arrow swing and press Space or click when it points at the pile. You get three tries.', 'Once it falls, that side rebuilds it: run over a stone to pick it up, and carry it to the circle.', 'The other side grabs the ball and throws it at the builders. A hit puts you out.', 'Builders: press Space or click to jump over the ball. Throwers: aim with the mouse, or run towards your target. Throwing at a teammate is a pass.', 'You cannot run fast with the ball, so pass it. All seven stones back up is Satolia, and a point.', 'Move with W A S D or the arrow keys. On a phone, drag to run and tap the big button.'],
      opts: [{ k: 'goal', label: 'First to', v: [[3, '3 rounds'], [5, '5 rounds'], [7, '7 rounds']], d: 5 }, { k: 'fill', label: 'Team size', v: [[6, '3 a side'], [8, '4 a side'], [10, '5 a side']], d: 8 }], demoN: 8,
    },
    live: g => g.sub === 'play' || g.sub === 'aim',
    begin(S, g) { Object.assign(g, { bt: Math.random() < .5 ? 0 : 1, tr: 3, ph: 0, tn: [0, 0], nt: 0, st: Array.from({ length: 7 }, () => [CX, CY, -2]), bl: [] }); ready(S, g, 2.6); for (const e of g.pl) [e.x, e.y] = home(g, e); say(g, `${Desi.TEAM[g.bt]} throw first`); },
    speed: (g, e) => (g.sub !== 'play' ? 240 : ball(g)?.o === e.id ? 82 : e.s === 6 ? 138 : bat(g, e) ? 176 : 180), dash: (g, e) => (bat(g, e) ? 0 : 330),
    clamp(g, e) { if (e.s === 2 || g.sub !== 'play') return; e.x = U.clamp(e.x, 14, W - 14); e.y = U.clamp(e.y, 14, H - 14); if (!bat(g, e)) push(e, CX, CY, KEEP); },
    sim(S, g, dt, I) {
      const b = ball(g), walk = () => { for (const e of g.pl) { const [x, y] = home(g, e), n = go(e, x, y); move(D, g, e, n.x, n.y, dt); if (!n.x && !n.y) e.a += U.angDiff(e.a, Math.atan2(CY - e.y, CX - e.x)) * Math.min(1, dt * 8); } };
      if (g.sub === 'over') { g.tm -= dt; if (g.tm <= 0) { S.ph = 'end'; fx(g, 'e'); } return; }
      if (g.sub === 'done') { g.tm -= dt; fly(g, dt); if (g.tm <= 0) swap(S, g, 2.4); return; }
      if (g.sub === 'gap') { g.tm -= dt; walk(); const e = g.pl[g.star]; b.x = e.x; b.y = e.y; if (g.tm <= 0) { g.sub = 'aim'; g.ph = Math.random() * 6; g.tm = 9; } return; }
      if (g.sub === 'aim') { g.tm -= dt; g.ph += dt; walk(); const e = g.pl[g.star]; e.a = aim(g); b.x = e.x; b.y = e.y; if (I[e.id].p || g.tm <= 0) { launch(g, e, aim(g)); g.sub = 'fly'; g.tm = 1.5; } return; }
      if (g.sub === 'fly') {
        g.tm -= dt; walk(); if (fly(g, dt)) { const r = Math.random; g.sub = 'play'; g.tl = ROUND; g.pl[g.star].pt++; star(g, -1); g.st = g.st.map((_, i) => { const a = i / 7 * 6.283 + r() * .6, d = 150 + r() * 95; return [Math.round(CX + Math.cos(a) * d), Math.round(CY + Math.sin(a) * d * .95), -1]; }); const a = Math.atan2(b.vy, b.vx) + (r() - .5) * 1.4; b.vx = Math.cos(a) * 270; b.vy = Math.sin(a) * 270; b.vz = 120; b.l = -1; say(g, 'It is down! Rebuild the seven stones'); fx(g, 'k', CX, CY); return; }
        if (g.tm <= 0) { g.tr--; if (g.tr > 0) { say(g, g.tr === 1 ? 'Missed! Last try' : `Missed! ${g.tr} tries left`, 1.6); ready(S, g, 1.2); } else { say(g, `Three misses. ${Desi.TEAM[1 - g.bt]} throw now`); swap(S, g, 2.4); } } return;
      }
      g.tl -= dt; const up = alive(g, g.bt), fld = alive(g, 1 - g.bt);
      for (const e of g.pl) if (e.s === 2) { const [x, y] = home(g, e), n = go(e, x, y); move(D, g, e, n.x, n.y, dt); }
      for (const e of up) {
        const m = I[e.id]; if (m.p && e.cd <= 0) { e.d = .46; e.cd = 1.15; fx(g, 'j', e.x, e.y, e.id); } move(D, g, e, m.x, m.y, dt); const i = g.st.findIndex(s => s[2] === e.id);
        if (i < 0) { e.s = 0; if (e.d <= 0) { const j = g.st.findIndex(s => s[2] === -1 && Math.hypot(s[0] - e.x, s[1] - e.y) < 24); if (j >= 0) { g.st[j][2] = e.id; e.s = 6; e.k = 0; fx(g, 'p', e.x, e.y, e.id); } } }
        else if (Math.hypot(e.x - CX, e.y - CY) < 36 && (e.k += dt) > .45) { e.k = 0; g.st[i] = [CX, CY, -2]; e.s = 0; e.pt++; const n = placed(g); fx(g, 'P', CX, CY, n, e.id); if (n === 7) return round(S, g, g.bt, 'Satolia! The pile is back up'); }
      }
      if (b.o >= 0) {
        const e = g.pl[b.o], m = I[e.id]; b.ht = (b.ht || 0) + dt; if (m.p || b.ht > 3) {
          let a = m.a ?? e.a, best = m.hum ? .34 : 0, to = a; for (const x of [...up, ...fld]) if (x !== e) { const d = dist(x, e), l = d / 560 * .75, q = Math.atan2(x.y + x.vy * l - e.y, x.x + x.vx * l - e.x), w = Math.abs(U.angDiff(a, q)) * (up.includes(x) ? 1 : 1.5); if (w < best) { best = w; to = q; } } launch(g, e, to); e.a = to; b.ht = 0;
        }
      } else {
        fly(g, dt); const sp = Math.hypot(b.vx, b.vy), hot = b.l >= 0 && sp > 170;
        if (hot) for (const e of up) if (b.z < 52 && e.d <= 0 && Math.hypot(e.x - b.x, e.y - b.y) < 23) { const i = g.st.findIndex(s => s[2] === e.id); if (i >= 0) g.st[i] = [Math.round(U.clamp(e.x, 30, W - 30)), Math.round(U.clamp(e.y, 30, H - 30)), -1]; e.s = 2; g.pl[b.l].pt++; fx(g, 'x', e.x, e.y, b.l, e.id); say(g, `${nm(S, b.l)} hit ${nm(S, e.id)}`, 1.8); b.vx *= -.25; b.vy *= -.25; b.l = -1; break; }
        for (const e of fld) if (b.o < 0 && (e.id !== b.l || e.cd <= 0) && b.z < 60 && Math.hypot(e.x - b.x, e.y - b.y) < (hot ? 27 : 24)) { b.o = e.id; b.ht = 0; b.vx = b.vy = b.vz = 0; fx(g, 'q', e.x, e.y, e.id); }
      }
      for (const e of fld) { const m = I[e.id]; if (m.p && b.o !== e.id && e.cd <= 0) { e.d = .16; e.cd = 1; if (Math.hypot(m.x, m.y) > .2) e.a = Math.atan2(m.y, m.x); } move(D, g, e, m.x, m.y, dt); if (b.o === e.id) { if (m.a != null) e.a = m.a; b.x = e.x + Math.cos(e.a) * 9; b.y = e.y + Math.sin(e.a) * 9; b.z = 30; } }
      apart(fld); if (!alive(g, g.bt).length) return round(S, g, 1 - g.bt, `Everyone is out! Point to ${Desi.TEAM[1 - g.bt]}`); if (g.tl <= 0) return round(S, g, 1 - g.bt, `Time is up. Point to ${Desi.TEAM[1 - g.bt]}`);
    },
    bot(S, g, e, dt, b) {
      if (g.sub === 'aim') { if (e.id !== g.star) return { x: 0, y: 0, p: 0 }; if (b.n !== g.nt) { b.n = g.nt; b.w = .8 + Math.random() * 1.2; b.e = (Math.random() - .5) * .19; } b.w -= dt; return { x: 0, y: 0, p: b.w <= 0 && Math.abs(aim(g) - b.e) < .02 ? 1 : 0 }; }
      const q = ball(g), hold = q.o >= 0 ? g.pl[q.o] : null;
      if (bat(g, e)) {
        if (b.n !== g.nt) { b.n = g.nt; b.j = Math.random() < .5; } const dx = e.x - q.x, dy = e.y - q.y, d = Math.hypot(dx, dy), v = Math.hypot(q.vx, q.vy); let p = 0; if (b.j && !hold && q.l >= 0 && v > 200 && d < 95 && (dx * q.vx + dy * q.vy) / (d * v || 1) > .9 && e.cd <= 0) { p = 1; b.j = false; }
        let n; if (e.s === 6) n = go(e, CX, CY, 2); else { const free = g.st.filter(s => s[2] === -1), mates = alive(g, g.bt).filter(x => x !== e && x.s === 0), s = free.sort((a, z) => { const c = s => Math.hypot(s[0] - e.x, s[1] - e.y) + (mates.some(m => Math.hypot(s[0] - m.x, s[1] - m.y) < Math.hypot(s[0] - e.x, s[1] - e.y)) ? 150 : 0); return c(a) - c(z); })[0]; n = s ? go(e, s[0], s[1], 2) : go(e, CX - 260, CY + (e.id - 4) * 40); }
        if (hold && d < 165 && e.s !== 6) { const k = (165 - d) / 165; n = { x: n.x * (1 - k) + dx / d * k * 1.3, y: n.y * (1 - k) + dy / d * k * 1.3 }; } return { ...n, p };
      }
      const up = alive(g, g.bt), near = up.slice().sort((a, z) => dist(a, e) - dist(z, e))[0];
      if (q.o === e.id) {
        if (b.h !== g.nt) { b.h = g.nt; b.w = .28 + Math.random() * .4; } b.w -= dt; if (!near) return { x: 0, y: 0, p: 0 }; const d = dist(near, e), l = d / 560 * .8; let t = near; if (d > 300) { const m = alive(g, 1 - g.bt).filter(x => x !== e).sort((a, z) => Math.min(...up.map(u => dist(u, a))) - Math.min(...up.map(u => dist(u, z))))[0]; if (m) t = m; }
        const a = Math.atan2(t.y + t.vy * l - e.y, t.x + t.vx * l - e.x); return { ...go(e, near.x, near.y), a: a + (b.w <= 0 ? (Math.random() - .5) * .2 : 0), p: b.w <= 0 ? 1 : 0 };
      }
      const f = alive(g, 1 - g.bt), first = f.slice().sort((a, z) => dist(a, q) - dist(z, q)), i = f.indexOf(e); if (!hold && (first[0] === e || first[1] === e && dist(e, q) < 140)) return { ...go(e, q.x + q.vx * .2, q.y + q.vy * .2, 2), p: 0 };
      const a = i / f.length * 6.283 + ROUND * .1, t = up[i % Math.max(1, up.length)]; return { ...go(e, CX + Math.cos(a) * 185 + (t ? (t.x - CX) * .25 : 0), CY + Math.sin(a) * 185 + (t ? (t.y - CY) * .25 : 0), 14), p: 0 };
    },
    pack: g => { const b = ball(g); return [g.bt, g.tr, +g.ph.toFixed(2), g.tn, g.nt, g.st, b ? [Math.round(b.x), Math.round(b.y), Math.round(b.z), Math.round(b.vx), Math.round(b.vy), Math.round(b.vz), b.o, b.l] : 0]; },
    unpack: z => ({ bt: z[0], tr: z[1], ph: z[2], tn: z[3].slice(), nt: z[4], st: z[5].map(s => s.slice()), bl: z[6] ? [{ id: 0, x: z[6][0], y: z[6][1], z: z[6][2], vx: z[6][3], vy: z[6][4], vz: z[6][5], o: z[6][6], l: z[6][7] }] : [] }),
  };
  Arcade.games.satolia = make(D);
}
