'use strict';
// Rules shared by every game played with a pull-back shot. A shot is [place along the start line, angle, power 0..1].
// With `picks`, the first number says which of your pieces to play instead of a place on the line.
// aim -> roll -> (over) -> aim. The host works out the result; everyone replays the same shot from the same numbers.
function Shots(D) {
  const { r3, r6, clamp } = U;
  const start = S => { const g = S.g = { t: 0, n: 0, sub: 'aim', sc: S.seats.map(() => 0), msg: '', rl: 0, b: [], am: [0, 0, 0], sh: null }; D.deal(S, g); g.am = D.idle(g); return g; };
  function shoot(S, m) {
    const g = S.g, pl = D.picks ? Math.round(clamp(m[0], 0, D.picks - 1)) : D.place ? clamp(m[0], -D.place, D.place) : 0, a = m[1], p = clamp(m[2], 0, 1), [x, y] = D.from(g, g.t, pl);
    g.n++; g.sh = { n: g.n, s: g.t, x: r3(x), y: r3(y), dx: r6(Math.cos(a)), dy: r6(Math.sin(a)), v: r3(D.speed(p)), p: r3(p), ...(D.picks ? { k: pl } : {}) }; g.am = [r3(pl), r3(a), 0]; g.sub = 'roll'; g.msg = ''; g.rl = D.sim(g, g.sh).run().t + (D.tail || .7);
  }
  const settle = S => { const g = S.g; g.sub = 'aim'; D.after(S, g, D.sim(g, g.sh).run()); if (g.sub === 'aim') g.am = D.idle(g); };
  const trial = (g, s, m) => { const [x, y] = D.from(g, s, m[0]); return D.sim(g, { n: -1, s, x, y, dx: Math.cos(m[1]), dy: Math.sin(m[1]), v: D.speed(m[2]), p: m[2], k: m[0] }); };
  // Looks for a good shot a few milliseconds at a time, so the picture never stutters.
  function adviser(g, s, lvl) {
    const list = D.plans(g, s, lvl), o = { best: null, top: -1e9, i: 0, step(ms) { const t0 = performance.now(); while (o.i < list.length) { const m = list[o.i++], v = D.rate(g, s, trial(g, s, m).run(), m); if (v > o.top) { o.top = v; o.best = m; } if (performance.now() - t0 > ms) break; } return o.i >= list.length; } }; return o;
  }
  let B = null;
  function bot(S, dt) {
    const g = S.g, key = [S.no, g.n, g.t].join(), lvl = S.opt.lvl ?? 1; if (B?.key !== key || B.g !== g) B = { g, key, a: adviser(g, g.t, lvl), t: 0, at: 0, from: g.am.slice() }; B.t += dt;
    if (!B.go) { if (!B.a.step(5) || B.t < .7) return false; const e = D.miss[lvl], m = B.a.best.slice(); B.go = [m[0], m[1] + U.gauss() * e[0], clamp(m[2] * (1 + U.gauss() * e[1]), .06, 1)]; B.t = 0; return false; }
    const m = B.go; if (B.t > 2.1) { B = null; shoot(S, m); return true; } if ((B.at -= dt) > 0) return false; B.at = .06;
    const e = q => { q = clamp(q, 0, 1); return q * q * (3 - 2 * q); }, k = e(B.t / .8), z = e((B.t - .6) / 1.1); g.am = [D.picks ? m[0] : r3(B.from[0] + (m[0] - B.from[0]) * k), r3(B.from[1] + U.angDiff(B.from[1], m[1]) * k), r3(m[2] * z)]; return true;
  }
  let sync = 0; const ok = m => Array.isArray(m) && m.length === 3 && m.every(Number.isFinite);
  Object.assign(D, {
    start, trial, adviser, shoot,
    act(S, i, a) {
      const g = S.g; if (S.ph !== 'play') return;
      if (a.t === 'shot' && g.sub === 'aim' && g.t === i && a.n === g.n && ok(a.m) && a.m[2] > .02) shoot(S, a.m);
      if (a.t === 'claim' && S.seats.some((x, j) => j !== i && x.gone)) { g.quit = 1; g.win = i; S.ph = 'end'; }
    },
    tick(S, dt, inp) {
      const g = S.g; if (S.ph !== 'play') return false;
      if (g.sub === 'roll') { if ((g.rl -= dt) > 0) return false; settle(S); return true; }
      if (g.sub === 'over') { if ((g.rl -= dt) > 0) return false; g.sub = 'aim'; D.next(S, g); if (S.ph === 'play') g.am = D.idle(g); return true; }
      const x = S.seats[g.t]; if (x?.bot) return bot(S, dt); const m = inp?.[x?.c]; if ((sync -= dt) > 0 || m?.n !== g.n || !ok(m.m)) return false;
      const q = m.m.map(r3); if (q.join() === g.am.join()) return false; sync = .07; g.am = q; return true;
    },
  });
  Arcade.games[D.id] = D; return D;
}
const seatName = (S, i) => S.seats[i]?.n || 'Player';
// "Hazel drops" but "You drop"; "Hazel's" but "Your".
const who = (S, i, v) => { const n = seatName(S, i); return `${n} ${n === 'You' ? { is: 'are', goes: 'go', has: 'have', touches: 'touch' }[v] || v.replace(/s$/, '') : v}`; }, whose = (S, i) => { const n = seatName(S, i); return n === 'You' ? 'Your' : n + "'s"; };
// "You" is only right on one screen, so messages use names; ends a match on the best score, with room for a draw.
function winner(S, g, low = false) { const s = low ? g.sc.map(v => -v) : g.sc, top = Math.max(...s), w = s.flatMap((v, i) => (v === top ? [i] : [])); g.win = w.length === 1 ? w[0] : -1; S.ph = 'end'; }
