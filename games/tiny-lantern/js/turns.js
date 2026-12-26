'use strict';
// Rules shared by games played by tapping: whose turn it is, short pauses while things move, and a computer player that thinks a few milliseconds at a time.
// A game gives deal(S, g), move(S, g, i, a) -> true if the move was fine, think(g, i, lvl) -> { step(ms) -> done, move }, and next(S, g) after a pause.
function Turns(D) {
  let B = null; Object.assign(D, {
    turns: true, anim: true,
    start(S) { const g = S.g = { t: 0, n: 0, sub: 'aim', sc: S.seats.map(() => 0), msg: '', rl: 0 }; D.deal(S, g); return g; },
    act(S, i, a) {
      const g = S.g; if (S.ph !== 'play') return; if (a.t === 'claim' && S.seats.some((x, j) => j !== i && x.gone)) { g.quit = 1; g.win = i; S.ph = 'end'; return; }
      if (g.sub === 'aim' && g.t === i && D.move(S, g, i, a)) g.n++;
    },
    tick(S, dt) {
      const g = S.g; if (S.ph !== 'play') return false; if (g.sub !== 'aim') { if ((g.rl -= dt) > 0) return false; g.sub = 'aim'; D.next?.(S, g); return true; }
      const x = S.seats[g.t]; if (!x?.bot) return false; const key = [S.no, g.n, g.t].join(); if (B?.key !== key || B.g !== g) B = { g, key, th: D.think(g, g.t, S.opt.lvl ?? 1, S), t: 0, ok: false }; B.t += dt; if (!B.ok) B.ok = B.th.step(6);
      if (!B.ok || B.t < (D.pace || 1.1)) return false; const m = B.th.move; B = null; D.act(S, g.t, m); return true;
    },
    // Hold the board still while something moves, then carry on.
    wait(g, s) { g.sub = 'wait'; g.rl = s; }, pass(S, g) { g.t = (g.t + 1) % S.seats.length; },
  }); Arcade.games[D.id] = D; return D;
}
// Play a list of candidates through a scoring function in slices.
const sift = (list, f, slack = 0) => { let i = 0, top = -1e9; const out = [], o = { move: null, step(ms) { const t0 = performance.now(); while (i < list.length) { const m = list[i++], v = f(m) + Math.random() * slack; if (v > top) { top = v; o.move = m; } out.push([v, m]); if (performance.now() - t0 > ms) return false; } return true; }, out }; return o; };

// Finding things by where they appear on screen. A place is [key, [x, y, z]].
const Tap = {
  near(c, sx, sy, l, max = 40) { let b = null, d = max; for (const [k, p] of l) { const q = c.scr(p), e = Math.hypot(q[0] - sx, q[1] - sy); if (e < d) { d = e; b = k; } } return b; },
  // The next place in the direction of an arrow key; undefined when the key is not an arrow.
  step(c, code, l, cur) { const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code]; if (!v || !l.length) return undefined; const at = l.find(p => p[0] === cur); if (!at) return l[0][0]; const a = c.scr(at[1]); let b = cur, d = 1e9; for (const [k, p] of l) { if (k === cur) continue; const q = c.scr(p), dx = q[0] - a[0], dy = q[1] - a[1], al = dx * v[0] + dy * v[1], la = Math.abs(dx * v[1]) + Math.abs(dy * v[0]); if (al > 3 && al + la * 2 < d) { d = al + la * 2; b = k; } } return b; },
  // Small glowing dots over the places you may choose. Each is [x, y, z, size?].
  dots(l, col = [2.4, 2, 1.2], now = 0) { const B = Desk.w.beads; l.slice(0, 70).forEach(([x, y, z, s = 3], i) => B.setMatrixAt(i, G3.place(x, y, z, 0, 0, 0, s + Math.sin(now / 300) * .4))); B.material.color.setRGB(...col); B.count = Math.min(70, l.length); B.instanceMatrix.needsUpdate = true; },
};
