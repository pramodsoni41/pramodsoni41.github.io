'use strict';
// Kabaddi: one raider crosses the line, touches who they can, and must get home before the defence pins them.
{
  const { on, dist, alive, side, star, fx, say, nm, move, go, apart, make } = Desi, W = 840, H = 540, M = W / 2, BK = 135, BO = 225, RAID = 20;
  const dir = t => (t ? 1 : -1), deep = (g, e) => (e.x - M) * -dir(e.id % 2); // how far a raider is past the middle line
  const held = g => g.pl.filter(e => e.s === 3);
  function home(g, e) {
    const t = e.id % 2, d = dir(t); if (e.s === 2) { const i = side(g, t).filter(x => x.s === 2).indexOf(e); return [M + d * (90 + i * 46), H + 46]; }
    if (e.id === g.star) return [M + d * 46, H / 2]; const l = alive(g, t).filter(x => x.id !== g.star), i = l.indexOf(e), n = l.length, q = i - (n - 1) / 2; return [M + d * (t === g.rt ? 190 : 275 - Math.abs(q) * 28), H / 2 + q * Math.min(105, 420 / Math.max(1, n))];
  }
  function next(S, g, wait) {
    g.sub = 'gap'; g.tm = wait; const l = alive(g, g.rt), h = l.filter(e => !S.seats[e.id].bot), pool = h.length ? h : l; star(g, pool[g.rn[g.rt]++ % pool.length].id); for (const e of g.pl) { e.k = 0; if (e.s === 3 || e.s === 8) e.s = 0; e.gr = 0; }
  }
  function finish(S, g, why) {
    const r = g.pl[g.star], t = r.id % 2, o = 1 - t, hit = g.pl.filter(e => e.k === 1 && e.id % 2 === o), n = nm(S, r.id); let win = t, pts = hit.length, back = hit.length;
    if (why === 'home') {
      for (const e of hit) e.s = 2; if (!pts && !g.bk) { why = 'line'; } else { const b = g.bo && alive(g, o).length + hit.length >= 3 ? 1 : 0; pts += b; if (pts) { say(g, `${n} is home! ${pts} ${pts === 1 ? 'point' : 'points'}${b ? ' with the bonus' : ''}`); fx(g, 'w', r.x, r.y, t); } else say(g, `Empty raid by ${n}`); r.pt += pts; }
    }
    if (why !== 'home') { win = o; const few = alive(g, o).length <= 2 && side(g, o).length > 3 && why === 'pin'; pts = few ? 2 : 1; back = 1; for (const e of held(g)) e.pt++; r.s = why === 'pin' ? 4 : 2; r.out = 1; say(g, why === 'pin' ? (few ? `Super tackle on ${n}! 2 points` : `${n} is caught!`) : why === 'line' ? `${n} never crossed the white line` : `${n} ran out of breath`); fx(g, 'c', r.x, r.y, o); }
    g.sc[win] += pts; for (const e of side(g, win)) if (back > 0 && e.s === 2 && !hit.includes(e)) { e.s = 0; back--; }
    const lose = 1 - win; if (side(g, lose).every(e => e.s === 2 || e.out)) { g.sc[win] += 2; for (const e of side(g, lose)) { e.s = 0; e.out = 0; } say(g, `All out! ${Desi.TEAM[win]} get 2 extra`, 3); fx(g, 'a', M, H / 2, win); }
    g.pr = 0; g.rt = 1 - g.rt; next(S, g, 2.8);
  }
  const touch = (g, r, e) => { if (e.k) return; e.k = 1; fx(g, 't', e.x, e.y, r.id, e.id); };
  const D = {
    W, H, M, BK, BO, RAID, home, deep, held,
    info: {
      id: 'kabaddi', title: 'Kabaddi',
      how: ['Raiders take turns. Run into the other half, touch defenders with Space or a click, and get back over the middle line in one breath.', 'Every defender you touched is out, and you get a point for each. You must cross the white line or you are out.', 'Defenders: press Space or click to dive and grab the raider. One can slow them, two or three can pin them.', 'Caught? Tap the button fast to break free.', 'A point brings back one teammate. Get the whole team out for 2 extra points.', 'Move with W A S D or the arrow keys. On a phone, drag to run and tap the big button.'],
      opts: [{ k: 'mins', label: 'Match length', v: [[3, '3 min'], [5, '5 min'], [8, '8 min']], d: 5 }, { k: 'fill', label: 'Team size', v: [[6, '3 a side'], [8, '4 a side'], [10, '5 a side'], [12, '6 a side']], d: 10 }],
    },
    live: g => g.sub === 'raid',
    begin(S, g) { Object.assign(g, { tl: S.opt.mins * 60, rt: Math.random() < .5 ? 0 : 1, rn: [0, 0], rl: RAID, pr: 0, bk: 0, bo: 0 }); next(S, g, 3); for (const e of g.pl) [e.x, e.y] = home(g, e); say(g, `${Desi.TEAM[g.rt]} raid first`); },
    speed(g, e) { if (g.sub !== 'raid') return 235; if (e.s === 8) return 60; if (e.id === g.star) return [196, 92, 42, 14][Math.min(3, held(g).length)]; return 156; },
    dash: (g, e) => (e.id === g.star ? 330 : 400),
    clamp(g, e) { if (e.s === 2 || g.sub !== 'raid') return; const t = e.id % 2; e.x = U.clamp(e.x, 14, W - 14); e.y = U.clamp(e.y, 14, H - 14); if (e.id !== g.star) e.x = t ? Math.max(M + 13, e.x) : Math.min(M - 13, e.x); },
    sim(S, g, dt, I) {
      if (g.sub === 'gap') {
        g.tm -= dt; for (const e of g.pl) { if (e.s === 4) { if (g.tm < 1.7) { e.s = e.out ? 2 : 0; } else continue; } e.out = 0; const [x, y] = home(g, e), n = go(e, x, y); move(D, g, e, n.x, n.y, dt); if (!n.x && !n.y) e.a += U.angDiff(e.a, e.id % 2 ? Math.PI : 0) * Math.min(1, dt * 8); }
        if (g.tm <= 0) { if (g.tl <= 0) { S.ph = 'end'; fx(g, 'e'); return; } g.sub = 'raid'; g.rl = RAID; g.pr = g.bk = g.bo = g.inn = 0; g.t0 = 0; fx(g, 'g', M, H / 2, g.rt); } return;
      }
      g.tl -= dt; g.rl -= dt; const r = g.pl[g.star], foe = alive(g, 1 - r.id % 2), n = I[r.id]; let h = held(g);
      if (n.p) { if (h.length) { const q = h.sort((a, b) => a.gr - b.gr)[0]; q.gr -= .16 * n.p; g.pr = Math.max(0, g.pr - .03 * n.p); if (q.gr <= 0) { q.s = 8; q.cd = .9; fx(g, 'f', q.x, q.y); } } else if (r.cd <= 0) { r.d = .15; r.cd = .55; if (Math.hypot(n.x, n.y) > .2) r.a = Math.atan2(n.y, n.x); fx(g, 'l', r.x, r.y, r.id); } }
      move(D, g, r, n.x, n.y, dt);
      for (const e of foe) {
        const m = I[e.id]; if (e.s === 8 && e.cd <= 0) e.s = 0; if (e.s === 3) { e.gr -= dt * .07; e.x += (r.x + Math.cos(e.ha) * 21 - e.x) * Math.min(1, dt * 18); e.y += (r.y + Math.sin(e.ha) * 21 - e.y) * Math.min(1, dt * 18); e.a = e.ha + Math.PI; e.m = 0; if (e.gr <= 0) { e.s = 8; e.cd = .9; } continue; }
        if (m.p && e.cd <= 0 && e.s === 0) { e.d = .17; e.cd = 1; if (m.hum && dist(e, r) < 130 && Math.abs(U.angDiff(Math.hypot(m.x, m.y) > .2 ? Math.atan2(m.y, m.x) : e.a, Math.atan2(r.y - e.y, r.x - e.x))) < 1.1) e.a = Math.atan2(r.y - e.y, r.x - e.x); else if (Math.hypot(m.x, m.y) > .2) e.a = Math.atan2(m.y, m.x); fx(g, 'l', e.x, e.y, e.id); }
        const was = e.d > 0; move(D, g, e, m.x, m.y, dt); const d = dist(e, r);
        if (deep(g, r) > 0 && was && d < 32) { e.s = 3; e.d = 0; e.gr = 1; e.ha = Math.atan2(e.y - r.y, e.x - r.x); touch(g, r, e); fx(g, 'h', r.x, r.y, e.id); } else if (was && e.d - dt <= 0) { e.s = 8; e.cd = Math.max(e.cd, .6); }
        if (deep(g, r) > 0 && e.s !== 3 && (d < 22 || r.d > 0 && d < 40)) touch(g, r, e);
      }
      for (const e of alive(g, r.id % 2)) if (e !== r) { const m = I[e.id]; move(D, g, e, m.x, m.y, dt); }
      apart(g.pl.filter(e => e.s === 0 && e !== r)); h = held(g); if (h.length) g.pr += dt * (.09 + .24 * h.length); else g.pr = Math.max(0, g.pr - dt);
      const q = deep(g, r); if (q > 30) g.inn = 1; if (q > BK) { if (!g.bk) fx(g, 'b', r.x, r.y); g.bk = 1; } if (q > BO) { if (!g.bo) fx(g, 'B', r.x, r.y); g.bo = 1; }
      if (g.inn && q < -3) return finish(S, g, 'home'); if (g.pr >= 1) return finish(S, g, 'pin'); if (g.rl <= 0) return finish(S, g, 'time');
    },
    bot(S, g, e, dt, b) {
      const r = g.pl[g.star], t = e.id % 2, d = dir(t); b.t = (b.t || 0) - dt;
      if (e === r) {
        const foe = alive(g, 1 - t), hs = held(g).length; if (hs) { b.p = (b.p || 0) + dt * 6; const p = b.p > 1 ? 1 : 0; if (p) b.p = 0; return { x: d, y: 0, p }; }
        if (b.no !== g.tl + g.rl) { if (g.rl > RAID - .1) { b.want = 1 + (Math.random() < .2 ? 1 : 0); b.wob = Math.random() * 9; b.bonus = Math.random() < .3; } }
        const got = foe.filter(x => x.k).length, tight = foe.filter(x => dist(x, r) < 75).length; if ((g.bk || got) && (got >= b.want || got && tight > 1 || g.rl < 5 || !got && g.bo && b.bonus)) return { x: d, y: Math.sin(g.rl * 5) * .35, p: 0 };
        const c = foe.filter(x => !x.k).sort((a, z) => dist(a, r) - dist(z, r))[0]; if (!c) return { x: d, y: 0, p: 0 };
        const n = go(e, c.x, c.y), near = dist(c, r), back = near < 100 && Math.sin(g.rl * 2.4 + b.wob) > .25 ? -.8 : 1; return { x: n.x * back, y: n.y * back + Math.sin(g.rl * 3 + b.wob) * .6, p: near < 56 && r.cd <= 0 && Math.random() < dt * 3.2 ? 1 : 0 };
      }
      if (t === r.id % 2) { const [x, y] = home(g, e); return { ...go(e, x, y + Math.sin(g.rl + e.id) * 20, 12), p: 0 }; }
      const l = alive(g, t), i = l.indexOf(e), q = deep(g, r), hs = held(g).length, leaving = g.inn && r.vx * dir(1 - t) > 60, D0 = dist(e, r);
      if (hs && (hs < 3 && D0 < 120 || e.k)) return { ...go(e, r.x, r.y, 2), p: D0 < 62 && e.cd <= 0 && Math.random() < dt * 5 ? 1 : 0 };
      if (e.k || leaving && q > 40 && D0 < 190) return { ...go(e, r.x + dir(1 - t) * 30, r.y, 2), p: D0 < 66 && e.cd <= 0 && Math.random() < dt * 3 ? 1 : 0 };
      if (q < 40) { const [x, y] = home(g, e); return { ...go(e, x, y + (r.y - H / 2) * .25, 10), p: 0 }; }
      const a = (i - (l.length - 1) / 2) * (2.6 / Math.max(1, l.length - 1)) + (t ? 0 : Math.PI), R = 138 + (i % 2) * 18; return { ...go(e, r.x + Math.cos(a) * R, r.y + Math.sin(a) * R, 8), p: D0 < 58 && e.cd <= 0 && Math.random() < dt * (g.bk ? .6 : .25) ? 1 : 0 };
    },
    pack: g => [g.rt, g.rn, +g.rl.toFixed(2), +g.pr.toFixed(2), g.bk, g.bo, g.inn || 0, g.pl.map(e => (e.s === 3 ? [+(e.gr || 0).toFixed(2), +(e.ha || 0).toFixed(2)] : 0))],
    unpack: z => ({ rt: z[0], rn: z[1].slice(), rl: z[2], pr: z[3], bk: z[4], bo: z[5], inn: z[6], hz: z[7] }),
    thaw(g) { if (g.hz) { g.hz.forEach((q, i) => { if (q && g.pl[i]) { g.pl[i].gr = q[0]; g.pl[i].ha = q[1]; } }); delete g.hz; } },
  };
  Arcade.games.kabaddi = make(D);
}
