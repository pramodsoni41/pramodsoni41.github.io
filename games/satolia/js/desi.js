'use strict';
// Shared rules layer for the two-team playground games: teams, who controls whom, running, messages, packing.
// Even seats are team 0 (Mirchi, red), odd seats are team 1 (Mor, blue).
// Player states: 0 free, 1 squatting, 2 out or waiting, 3 holding on, 4 pinned, 6 carrying, 8 stumbling.
const Desi = (() => {
  const NAMES = ['Chintu', 'Pinky', 'Bablu', 'Guddi', 'Raju', 'Munni', 'Golu', 'Simran', 'Kabir', 'Meena', 'Sonu', 'Dolly'], TEAM = ['Mirchi', 'Mor'], TCOL = ['#e0322b', '#1677c9'];
  let mem = {}, brain = {};
  const on = e => e && e.s !== 1 && e.s !== 2, dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), r2 = v => Math.round(v * 100) / 100;
  const fresh = S => { mem = {}; brain = {}; return { pl: S.seats.map((_, i) => ({ id: i, x: 0, y: 0, a: i % 2 ? Math.PI : 0, vx: 0, vy: 0, m: 0, s: 0, d: 0, k: 0, cd: 0, pt: 0 })), ct: [], sc: [0, 0], msg: '', mt: 0, star: -1, who: -1, rot: [0, 0], sub: 'gap', tm: 3, tl: 0, fx: [], fi: Math.floor(Date.now() / 100) % 1e8 }; };
  const side = (g, t) => g.pl.filter(e => e.id % 2 === t), alive = (g, t) => g.pl.filter(e => e.id % 2 === t && e.s !== 2);
  const star = (g, id) => { g.star = id; g.who = -1; };
  const fx = (g, k, x = 0, y = 0, a = 0, b = 0) => { g.fx.push([++g.fi, k, Math.round(x), Math.round(y), a, b]); if (g.fx.length > 8) g.fx.shift(); };
  const say = (g, t, s = 2.4) => { g.msg = t; g.mt = s; };
  const nm = (S, i) => S.seats[i]?.n || 'Someone';

  // Which body each person steers. The star (raider, chaser, thrower) goes to a person first; if you are out you borrow a bot teammate.
  function control(S, g) {
    const old = g.ct, ct = S.seats.map(() => -1), used = new Set();
    for (const t of [0, 1]) {
      const hum = S.seats.map((x, i) => i).filter(i => i % 2 === t && !S.seats[i].bot && g.pl[i]); if (!hum.length) continue;
      if (g.star >= 0 && g.star % 2 === t) { let h = g.star; if (S.seats[h].bot) { if (!hum.includes(g.who)) g.who = hum[g.rot[t]++ % hum.length]; h = g.who; } ct[h] = g.star; used.add(g.star); }
      for (const h of hum) if (ct[h] < 0 && on(g.pl[h]) && !used.has(h)) { ct[h] = h; used.add(h); }
      const free = i => i >= 0 && i % 2 === t && on(g.pl[i]) && S.seats[i]?.bot && !used.has(i);
      for (const h of hum) if (ct[h] < 0) { const i = free(old[h] ?? -1) ? old[h] : g.pl.findIndex(e => free(e.id)); if (i >= 0) { ct[h] = i; used.add(i); } }
    }
    g.ct = ct;
  }
  function move(D, g, e, mx, my, dt) {
    const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; } const dash = e.d > 0 ? D.dash(g, e) : 0, sp = dash || D.speed(g, e), x0 = e.x, y0 = e.y;
    const tx = (dash ? Math.cos(e.a) : mx) * sp, ty = (dash ? Math.sin(e.a) : my) * sp, k = Math.min(1, dt * (dash ? 30 : 13)); e.vx += (tx - e.vx) * k; e.vy += (ty - e.vy) * k; e.x += e.vx * dt; e.y += e.vy * dt;
    if (l > .15 && !dash) e.a += U.clamp(U.angDiff(e.a, Math.atan2(my, mx)), -15 * dt, 15 * dt); D.clamp(g, e, x0, y0); e.m = Math.min(2.5, Math.hypot(e.x - x0, e.y - y0) / Math.max(dt, .001) / 100);
  }
  const go = (e, x, y, near = 5) => { const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy); if (d < near) return { x: 0, y: 0 }; const k = Math.min(1, d / 22); return { x: dx / d * k, y: dy / d * k }; };
  const push = (e, x, y, r) => { const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1; if (d < r) { e.x = x + dx / d * r; e.y = y + dy / d * r; } };
  function apart(list, r = 24) { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < r) { const p = (r - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; } } }

  function make(D) {
    const game = Object.assign({
      min: 2, max: 12, bots: 'count', live: true, teams: true, names: NAMES, demoN: 10, color: i => TCOL[i % 2],
      start(S) { const g = fresh(S); D.begin(S, g); control(S, g); return g; }, act() {},
      tick(S, dt, inp) {
        const g = S.g; if (S.ph !== 'play') return; D.thaw?.(g); control(S, g); g.mt = Math.max(0, g.mt - dt); if (g.mt <= 0) g.msg = ''; const I = g.pl.map(() => null);
        g.ct.forEach((id, h) => { if (id < 0) return; const c = S.seats[h].c, n = inp[c] || {}, p = U.num(n.n), was = mem[c]; mem[c] = p; I[id] = { x: U.clamp(U.num(n.x), -1, 1), y: U.clamp(U.num(n.y), -1, 1), a: Number.isFinite(n.a) ? n.a : null, p: was == null ? 0 : U.clamp(p - was, 0, 3), hum: 1 }; });
        for (const e of g.pl) { e.d = Math.max(0, e.d - dt); e.cd = Math.max(0, e.cd - dt); if (!I[e.id]) I[e.id] = on(e) && D.live(g) ? D.bot(S, g, e, dt, brain[e.id] = brain[e.id] || {}) : { x: 0, y: 0, p: 0 }; }
        D.sim(S, g, dt, I);
      },
      pack: g => ({ p: g.pl.map(e => [Math.round(e.x), Math.round(e.y), r2(e.a % 6.2832), r2(e.m), e.s, r2(e.d), e.k, r2(e.cd), e.pt]), ct: g.ct, sc: g.sc, msg: g.msg, mt: r2(g.mt), st: g.star, who: g.who, rot: g.rot, sub: g.sub, tm: r2(g.tm), tl: r2(g.tl), fx: g.fx, fi: g.fi, z: D.pack(g) }),
      unpack: p => ({ pl: p.p.map((q, i) => ({ id: i, x: q[0], y: q[1], a: q[2], m: q[3], s: q[4], d: q[5], k: q[6], cd: q[7], pt: q[8], vx: 0, vy: 0 })), ct: p.ct.slice(), sc: p.sc.slice(), msg: String(p.msg).slice(0, 90), mt: p.mt, star: p.st, who: p.who, rot: p.rot.slice(), sub: p.sub, tm: p.tm, tl: p.tl, fx: p.fx.slice(), fi: p.fi, ...D.unpack(p.z) }),
      thaw: D.thaw,
      result(S) { const g = S.g, [a, b] = g.sc, w = a === b ? -1 : a > b ? 0 : 1; return { win: -1, team: w, title: w < 0 ? `A draw, ${a} all` : `${TEAM[w]} win ${Math.max(a, b)} to ${Math.min(a, b)}`, head: ['Player', 'Points'], rows: g.pl.slice().sort((x, y) => y.pt - x.pt).map(e => [e.id, nm(S, e.id), e.pt]) }; },
      _d: D,
    }, D.info); return game;
  }
  return { TEAM, TCOL, NAMES, on, dist, side, alive, star, fx, say, nm, move, go, push, apart, make, mem: () => brain };
})();
