'use strict';
// Bead poles: drop beads on sixteen poles. Four in a line wins, along the board, up a pole or slanting through the air.
{
  // A place is pole + 16 * height. All 76 lines of four.
  const LINES = (() => { const l = [], id = (x, z, y) => x + z * 4 + y * 16, D3 = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (a > 0 || !a && (b > 0 || !b && c > 0)) D3.push([a, b, c]); for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) for (let y = 0; y < 4; y++) for (const [a, b, c] of D3) { const p = [0, 1, 2, 3].map(i => [x + a * i, z + b * i, y + c * i]); if (p.every(q => q.every(v => v >= 0 && v < 4))) l.push(p.map(q => id(...q))); } return l; })(), THRU = Array.from({ length: 64 }, (_, k) => LINES.flatMap((l, i) => (l.includes(k) ? [i] : [])));
  const VAL = [0, 1, 5, 24, 0]; class Rack {
    constructor(b) { this.b = b.slice(); this.n = LINES.map(() => [0, 0]); this.h = Array(16).fill(0); this.v = 0; b.forEach((s, k) => { if (s >= 0) { this.h[k % 16]++; for (const i of THRU[k]) this.n[i][s]++; } }); for (const q of this.n) this.v += Rack.worth(q); }
    static worth(q) { return q[0] && q[1] ? 0 : VAL[q[0]] - VAL[q[1]]; }
    put(p, s) { const k = p + this.h[p] * 16; let won = false; for (const i of THRU[k]) { const q = this.n[i]; this.v -= Rack.worth(q); q[s]++; if (q[s] === 4) won = true; this.v += Rack.worth(q); } this.b[k] = s; this.h[p]++; return won; }
    off(p, s) { const k = p + --this.h[p] * 16; this.b[k] = -1; for (const i of THRU[k]) { const q = this.n[i]; this.v -= Rack.worth(q); q[s]--; this.v += Rack.worth(q); } }
  }
  const ORDER = [5, 6, 9, 10, 0, 3, 12, 15, 1, 2, 4, 7, 8, 11, 13, 14], look = (r, s, deep, lo, hi) => { if (!deep) return s ? -r.v : r.v; let top = -1e9; for (const p of ORDER) { if (r.h[p] > 3) continue; const won = r.put(p, s), v = won ? 900 + deep : -look(r, 1 - s, deep - 1, -hi, -Math.max(lo, top)); r.off(p, s); if (v > top) top = v; if (top >= hi) break; } return top < -1e8 ? 0 : top; };
  const D = Turns({
    id: 'poles', title: 'Bead poles', line: 'Four beads in a line, any way through the air', min: 2, max: 2, pace: .8, LINES, look, Rack,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }],
    how: ['Tap a pole to drop one of your beads on it. Each pole holds four.', 'Make a straight line of four beads in your colour.', 'A line may lie flat, stand up a pole, climb like stairs, or run corner to corner through the middle.', 'Watch the bead below: filling a place gives the other player the place on top of it.'],
    deal(S, g) { g.t = S.no % 2; g.b = Array(64).fill(-1); g.last = -1; g.line = null; },
    move(S, g, s, a) { if (a.t !== 'go' || !(a.p >= 0 && a.p < 16)) return false; const h = [0, 1, 2, 3].find(y => g.b[a.p + y * 16] < 0); if (h === undefined) return false; const k = a.p + h * 16; g.b[k] = s; g.last = k; g.sc[s]++; const l = LINES.find(q => q.includes(k) && q.every(i => g.b[i] === s)); if (l) { g.line = l; g.win = s; g.fin = 1; } else if (!g.b.includes(-1)) { g.win = -1; g.fin = 1; } g.t = 1 - s; D.wait(g, g.fin ? 3 : .75); return true; },
    next(S, g) { if (g.fin) S.ph = 'end'; },
    think(g, s, lvl) { const r = new Rack(g.b); return sift(ORDER.filter(p => r.h[p] < 4).map(p => ({ t: 'go', p })), m => { const won = r.put(m.p, s), v = won ? 9999 : lvl ? -look(r, 1 - s, [0, 1, 3][lvl], -1e9, 1e9) : (s ? -r.v : r.v) * .6 - (look(r, 1 - s, 1, -1e9, 1e9) > 800 ? 26 : 0); r.off(m.p, s); return v; }, [34, 8, 1.5][lvl]); },
    hint: (S, g) => (g.n < 2 ? 'Tap a pole to drop a bead.' : 'Look for three in a line, theirs too.'), pips: () => ({ n: 0, on: 0, note: 'beads down' }), unit: 'Beads',
  });
  D.mid = () => 'Four in a line wins'; D.why = (S, g) => { if (!g.line) return ''; const [a, b] = g.line, up = (b >> 4) - (a >> 4), flat = (a & 15) === (b & 15); return !up ? 'A line along the board.' : flat ? 'Four up one pole.' : 'A line climbing through the air.'; };

  // ---- the board --------------------------------------------------------------------
  const Q = 58, H = 21, R = 13.6, at = (p, y) => [(p % 4 - 1.5) * Q, 5 + H / 2 + y * H, ((p >> 2) - 1.5) * Q], TOP = 100;
  D.desk = { ground: 20, over: 270, props: { lantern: [306, -150, .3], cup: [322, 104], fern: [-300, -196], jar: [-306, 116], plums: null, leaves: [-232, 236], string: [0, -300] }, foc: [140, 110, 140], box: [[-134, 0, -134], [134, 0, -134], [-134, 0, 138], [134, 0, 138], [-100, TOP, -100], [100, TOP, -100]], pitch: .74, pitchTall: .8 };
  D.scene = root => {
    const { T, put, turned, wood, brass } = Desk, br = brass(), sh = new T.Shape(), w = 128, q = 22; sh.moveTo(-w + q, -w); sh.lineTo(w - q, -w); sh.quadraticCurveTo(w, -w, w, -w + q); sh.lineTo(w, w - q); sh.quadraticCurveTo(w, w, w - q, w); sh.lineTo(-w + q, w); sh.quadraticCurveTo(-w, w, -w, w - q); sh.lineTo(-w, -w + q); sh.quadraticCurveTo(-w, -w, -w + q, -w); put(root, Desk.slab(sh, 0, 19, 3), wood('walnut', { coat: .9 })); Desk.w.ao(0, 0, 246, 246, 16, .72, root).position.y = -19.7;
    const ash = wood('maple', { coat: .7 }), foot = turned([[2, 0], [15, 0], [15.4, 1.2], [14, 3], [9, 4.2], [2.600, 5]], 40), rod = turned([[0, 0], [2.300, 0], [2.300, 92], [3.200, 93.500], [3.600, 96], [2.600, 99], [0, 100]], 24); for (let p = 0; p < 16; p++) { const [x, , z] = at(p, 0); put(root, foot, br, x, 0, z); put(root, rod, ash, x, 0, z); }
    // A bead with a hole: down the outside, back up the inside.
    const pr = []; for (let i = 0; i <= 18; i++) { const a = -Math.PI / 2 + .24 + i / 18 * (Math.PI - .48); pr.push([Math.cos(a) * R, Math.sin(a) * H / 2 * 1.02]); } pr.push([2.700, H / 2 * .9], [2.700, -H / 2 * .9], pr[0].slice()); const geo = turned(pr, 44), mat = [Desk.phy({ color: '#f0596f', roughness: .18, clearcoat: 1, clearcoatRoughness: .06 }), Desk.phy({ color: '#22b5a2', roughness: .18, clearcoat: 1, clearcoatRoughness: .06 })];
    const bead = [0, 1].map(s => Array.from({ length: 32 }, () => { const m = put(root, geo, mat[s], 0, -300, 0); m.visible = false; return m; })), glow = Array.from({ length: 4 }, () => { const s = Desk.glow(root, 0, 0, 0, 74, '#ffb45c', 0); s.visible = false; return s; }); return { bead, glow, cur: 5, live: {}, seen: -1 };
  };
  D.reset = kit => { kit.live = {}; kit.seen = -1; kit.bead.flat().forEach(m => { m.visible = false; }); kit.glow.forEach(s => { s.visible = false; }); };
  D.paint = c => {
    const { g, kit, dt, now, demo, S } = c, hard = kit.seen < 0; Desk.discs([]); kit.seen = g.n; const n = [0, 0]; g.b.forEach((s, k) => { if (s < 0) return; const m = kit.bead[s][n[s]++], [x, y, z] = at(k & 15, k >> 4); let e = kit.live[k]; if (!e) e = kit.live[k] = { y: hard ? y : TOP + 26, v: 0, done: hard }; if (!e.done) { e.v -= 620 * dt; e.y += e.v * dt; if (e.y <= y) { e.y = y; if (!demo) Tune.pin((k >> 4) + 2, Math.min(180, -e.v), x, z); if (e.v < -60) e.v *= -.24; else e.done = true; } } m.visible = true; m.position.set(x, e.y, z); });
    kit.bead.forEach((l, s) => l.forEach((m, i) => { if (i >= n[s]) m.visible = false; })); kit.glow.forEach((s, i) => { const k = g.line?.[i]; s.visible = k !== undefined && !!kit.live[k]?.done; if (s.visible) { s.position.set(...at(k & 15, k >> 4)); s.material.opacity = .5 + .22 * Math.sin(now / 260 + i * .7); } });
    if (demo || S.ph !== 'play' || g.fin) return; const G = c.guide; if (g.last >= 0) { const [x, y, z] = at(g.last & 15, g.last >> 4); G.ring(G.mouth, x, y, z, R + 2.4, '#ffffff', .55, .06); } if (!c.my) return; Tap.dots([...Array(16).keys()].filter(p => g.b[p + 48] < 0).map(p => { const [x, , z] = at(p, 0); return [x, TOP + 3, z, 3.2]; }), g.t ? [.3, 1.6, 1.3] : [1.9, .6, .66], now); if (c.kb) { const [x, , z] = at(kit.cur, 0), h = [0, 1, 2, 3].find(y => g.b[kit.cur + y * 16] < 0) ?? 3; G.ring(G.mouth, x, 5 + H / 2 + h * H, z, R + 3, '#ffffff', 1, .12); }
  };
  // A pole counts as tapped anywhere along its height.
  const spots = (c, all) => [...Array(16).keys()].flatMap(p => { const [x, , z] = at(p, 0); return (all ? [4, 28, 52, 76, TOP] : [TOP]).map(y => [p, [x, y, z]]); }), go = (c, p) => { if (c.g.b[p + 48] >= 0) c.say('That pole is full.'); else c.act({ t: 'go', p }); };
  D.tap = (c, x, z, sx, sy) => { const p = Tap.near(c, sx, sy, spots(c, true), 34); if (p !== null) { c.kit.cur = p; go(c, p); } };
  D.key = (c, code) => { const p = Tap.step(c, code, spots(c), c.kit.cur); if (p !== undefined) { c.kit.cur = p; return true; } if (code === 'Enter' || code === 'Space') { go(c, c.kit.cur); return true; } }; D.keysHelp = 'arrows to move, Enter to drop a bead, V for top view';
}
