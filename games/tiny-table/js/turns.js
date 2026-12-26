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
