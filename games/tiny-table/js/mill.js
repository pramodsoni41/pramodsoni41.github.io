'use strict';
// Nine men's morris: put three in a row to take a piece. One of the oldest board games there is.
{
  const K = 38, PTS = [], ADJ = [], MILLS = [], R = 11.5; for (let r = 0; r < 3; r++) for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) PTS.push([x * (3 - r) * K, y * (3 - r) * K]);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const a = [r * 8 + (i + 1) % 8, r * 8 + (i + 7) % 8]; if (i % 2) { if (r) a.push(r * 8 - 8 + i); if (r < 2) a.push(r * 8 + 8 + i); } ADJ.push(a); if (i % 2 === 0) MILLS.push([r * 8 + i, r * 8 + i + 1, r * 8 + (i + 2) % 8]); } for (const i of [1, 3, 5, 7]) MILLS.push([i, i + 8, i + 16]);
  const AT = PTS.map((_, k) => MILLS.filter(m => m.includes(k))), mill = (o, k, s) => AT[k].some(m => o[m[0]] === s && o[m[1]] === s && o[m[2]] === s), takes = (o, s) => { const a = [], b = []; for (let k = 0; k < 24; k++) if (o[k] === s) (mill(o, k, s) ? b : a).push(k); return a.length ? a : b; };
  const total = (q, s) => q.h[s] + q.o.reduce((n, v) => n + (v === s), 0), steps = (q, s) => { const { o, h } = q, out = []; if (h[s]) { for (let k = 0; k < 24; k++) if (o[k] < 0) out.push([-1, k]); return out; } const fly = total(q, s) === 3; for (let k = 0; k < 24; k++) if (o[k] === s) for (const j of fly ? PTS.keys() : ADJ[k]) if (o[j] < 0) out.push([k, j]); return out; };
  const full = (q, s) => { const out = [], { o } = q; for (const [a, b] of steps(q, s)) { if (a >= 0) o[a] = -1; o[b] = s; const t = mill(o, b, s) ? takes(o, 1 - s) : []; if (t.length) for (const x of t) out.push([a, b, x]); else out.push([a, b, -1]); o[b] = -1; if (a >= 0) o[a] = s; } return out; };
  const put = (q, s, [a, b, x]) => { const o = q.o.slice(), h = q.h.slice(); if (a >= 0) o[a] = -1; else h[s]--; o[b] = s; if (x >= 0) o[x] = -1; return { o, h }; };
  const rate = (q, s) => { let v = (total(q, s) - total(q, 1 - s)) * 40; const { o } = q; for (const m of MILLS) { let a = 0, b = 0; for (const k of m) if (o[k] === s) a++; else if (o[k] >= 0) b++; if (!b) v += [0, 1, 5, 9][a]; else if (!a) v -= [0, 1, 5, 9][b]; } for (let k = 0; k < 24; k++) if (o[k] >= 0) { const f = ADJ[k].filter(j => o[j] < 0).length; v += o[k] === s ? f : -f; } return v; };
  const deep = (q, s, d, lo, hi) => { if (total(q, s) < 3) return -9000 - d; if (!d) return rate(q, s); const l = full(q, s); if (!l.length) return -9000 - d; l.sort((a, b) => (b[2] >= 0) - (a[2] >= 0)); let top = -1e9; for (const m of l) { const v = -deep(put(q, s, m), 1 - s, d - 1, -hi, -lo); if (v > top) top = v; if (v > lo) lo = v; if (lo >= hi) break; } return top; };
  const view = g => ({ o: g.p.map(v => (v ? (v > 9 ? 1 : 0) : -1)), h: g.h.slice() });
  const D = Turns({
    id: 'mill', title: "Nine men's morris", line: 'Three in a row takes a piece', min: 2, max: 2, pace: 1.1, PTS, ADJ, MILLS,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }],
    how: ['First take turns setting your nine pieces on the crossings.', 'Then take turns sliding one piece along a line to the next crossing.', 'Three of yours along one line is a mill, and lets you take one of the other side\'s pieces. Pieces in a mill are safe while there are others to take.', 'When you are down to three pieces you may jump anywhere.', 'A player with only two pieces left, or with no move, loses.'],
    deal(S, g) { g.p = Array(24).fill(0); g.h = [9, 9]; g.out = [[], []]; g.t = S.no % 2; g.take = 0; g.idle = 0; g.to = -1; g.sc = [0, 0]; },
    move(S, g, s, a) {
      const q = view(g), done = () => { g.take = 0; g.t = 1 - s; const n = view(g); if (total(n, g.t) < 3 || !steps(n, g.t).length) { g.win = s; g.why = total(n, g.t) < 3 ? 'Only two pieces are left.' : 'There was no move left to make.'; g.fin = 1; } else if (g.idle > 50) { g.win = -1; g.fin = 1; } D.wait(g, g.fin ? 1.3 : .55); };
      if (g.take) { if (a.t !== 'take' || !takes(q.o, 1 - s).includes(a.k)) return false; g.out[1 - s].push(g.p[a.k]); g.p[a.k] = 0; g.sc[s]++; g.idle = 0; g.msg = ''; done(); return true; }
      if (a.t !== 'put' || !steps(q, s).some(([x, y]) => x === (a.from ?? -1) && y === a.to)) return false; g.msg = ''; if (g.h[s]) { g.p[a.to] = s * 9 + 10 - g.h[s]--; g.idle = 0; } else { g.p[a.to] = g.p[a.from]; g.p[a.from] = 0; g.idle++; } g.to = a.to; const n = view(g); if (mill(n.o, a.to, s) && takes(n.o, 1 - s).length) { g.take = 1; g.msg = `A mill! ${who(S, s, 'takes')} a piece.`; } else done(); return true;
    },
    next(S, g) { if (g.fin) S.ph = 'end'; },
    think(g, s, lvl) {
      const q = view(g), d = lvl === 2 ? (q.h[0] + q.h[1] > 0 ? 2 : 3) : lvl; if (g.take) { const o = sift(takes(q.o, 1 - s), x => { const n = { o: q.o.slice(), h: q.h }; n.o[x] = -1; return -deep(n, 1 - s, Math.min(d, 1), -1e9, 1e9); }, [30, 4, 1][lvl]), out = { move: null, step: ms => { const e = o.step(ms); out.move = { t: 'take', k: o.move }; return e; } }; return out; }
      const o = sift(full(q, s), m => -deep(put(q, s, m), 1 - s, d, -1e9, 1e9), [34, 4, 1][lvl]), out = { move: null, step: ms => { const e = o.step(ms); if (o.move) out.move = { t: 'put', from: o.move[0] < 0 ? undefined : o.move[0], to: o.move[1] }; return e; } }; return out;
    },
    hint: (S, g) => (g.take ? 'Tap a piece to take it.' : g.h[g.t] ? 'Tap a crossing to set a piece.' : view(g).o.filter(v => v === g.t).length === 3 ? 'Tap a piece, then any empty crossing.' : 'Tap a piece, then where to slide it.'),
    pips: (S, g, i) => ({ n: 0, on: 0, note: g.h[i] ? `${g.h[i]} to set` : `${total(view(g), i)} on the board` }), unit: 'Taken',
  });
  D.mid = (S, g) => (g.h[0] + g.h[1] ? 'Setting' : 'Sliding'); D.why = (S, g) => g.why || ''; D.num = (S, g, i) => g.sc[i];

  // ---- the board -------------------------------------------------------------------------
  const E = K * 3 + 24, tray = (s, k) => [(s ? 1 : -1) * (E + 24), k];
  D.desk = { ground: 16, over: 210, props: { mug: [310, -120], books: [348, 122], plant: [-306, -186], note: [-344, 120], vase: [360, -256], coins: [226, 214], pencil: null }, foc: [150, 50, 130], box: [[-176, 0, -140], [176, 0, -140], [-176, 0, 142], [176, 0, 142]], pitch: .88 };
  D.scene = root => {
    const { T, put, wood } = Desk, face = Desk.top(E * 2, E * 2, 4.4, (c, pat) => {
      c.fillStyle = pat('plane', .5); c.fillRect(-E, -E, E * 2, E * 2); const line = (w, col, o) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; for (let r = 1; r < 4; r++) c.strokeRect(-r * K, -r * K + o, r * K * 2, r * K * 2); for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { c.beginPath(); c.moveTo(x * K, y * K + o); c.lineTo(x * K * 3, y * K * 3 + o); c.stroke(); } }; line(3.4, '#f7dfae80', .7); line(3, '#3f1c0c', 0); for (const [x, y] of PTS) { c.fillStyle = '#3f1c0c'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = '#e8bd6a'; c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
      c.strokeStyle = '#3f1c0c90'; c.lineWidth = 1; c.save(); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.ellipse(0, -11, 4.4, 10, 0, 0, 7); c.stroke(); } c.restore();
    }); put(root, new T.PlaneGeometry(E * 2 - 5, E * 2 - 5).rotateX(-Math.PI / 2), Desk.phy({ map: face, roughness: .34, clearcoat: .9, clearcoatRoughness: .08 }), 0, .05, 0, 2); face.repeat.set((E * 2 - 5) / E / 2, (E * 2 - 5) / E / 2); face.offset.set(2.5 / E / 2, 2.5 / E / 2); put(root, G3.rbox(E * 2, 16, E * 2, 3, 4), wood('walnut', { coat: .8 }), 0, -8, 0); Desk.w.ao(0, 0, E * 2 - 4, E * 2 - 4, 12, .7, root).position.y = -15.7;
    return { set: Array.from({ length: 18 }, (_, i) => { const m = Desk.puck(R, 7, i > 8 ? '#2f86e6' : '#ea9235', i > 8 ? 'ash' : 'maple'); m.visible = false; root.add(m); return m; }), sel: -1, cur: 0 };
  };
  D.reset = kit => { kit.sel = -1; for (const m of kit.set) { m.visible = false; m._t = null; m._k = undefined; } };
  const at = k => [PTS[k][0], 4, PTS[k][1]];
  const choice = c => { const { g, kit } = c, q = view(g), s = g.t; if (g.take) return takes(q.o, 1 - s); const l = steps(q, s); return kit.sel >= 0 ? l.filter(m => m[0] === kit.sel).map(m => m[1]) : q.h[s] ? l.map(m => m[1]) : [...new Set(l.map(m => m[0]))]; };
  D.paint = c => {
    const { g, kit, dt, now, demo } = c; Desk.clear(); if (kit.sel >= 0 && (!c.my || !g.p[kit.sel] || g.h[g.t] || g.take)) kit.sel = -1; const live = [];
    kit.set.forEach((m, i) => { const id = i + 1, s = i > 8 ? 1 : 0, k = g.p.indexOf(id), was = m._k; let p; if (k >= 0) p = [PTS[k][0], kit.sel === k ? 7 + Math.sin(now / 240) : 0, PTS[k][1]]; else { const o = g.out[s].indexOf(id); if (o >= 0) { const [x] = tray(1 - s, 0); p = [x + (o % 2 ? 1 : -1) * 13 * (s ? -1 : 1), -16, 112 - Math.floor(o / 2) * 27]; } else { const n = id - s * 9 - 1 - (9 - g.h[s]); p = [tray(s, 0)[0], -16 + n % 3 * 7, -96 + Math.floor(n / 3) * 28]; } } if (k !== was) { if (was !== undefined && !demo) kit.snd = .5; m._k = k; } Desk.glide(m, p, kit.sel === k && k >= 0, dt); if (p[1] === 0 && !m._t) live.push([p[0], p[2], R]); });
    if (kit.snd && (kit.snd -= dt) <= 0) { kit.snd = 0; Tune.clack(190, 0); } Desk.discs(live); if (demo || c.S.ph !== 'play') return; if (c.my) { Tap.dots(choice(c).map(k => [PTS[k][0], g.p[k] ? 10 : 1.6, PTS[k][1], g.p[k] ? 2.6 : 2.5]), g.take ? [3, 1, .6] : [2.4, 2, 1.2], now); if (c.kb) c.guide.ring(c.guide.halo, PTS[kit.cur][0], g.p[kit.cur] ? 9 : 1.4, PTS[kit.cur][1], 15, '#ffffff', 1, .07); } if (g.to >= 0 && g.p[g.to]) c.guide.ring(c.guide.mouth, PTS[g.to][0], 1.1, PTS[g.to][1], R + 3.4, '#ffd98a', .6, .06);
  };
  const go = (c, k) => { const { g, kit } = c; if (!choice(c).includes(k)) { if (kit.sel >= 0 && view(g).o[k] === g.t) { kit.sel = kit.sel === k ? -1 : k; Tune.tick(); } return; } if (g.take) c.act({ t: 'take', k }); else if (g.h[g.t]) c.act({ t: 'put', to: k }); else if (kit.sel < 0) { kit.sel = k; Tune.tick(); } else { const from = kit.sel; kit.sel = -1; c.act({ t: 'put', from, to: k }); } };
  D.tap = (c, x, z, sx, sy) => { const k = Tap.near(c, sx, sy, PTS.map((_, i) => [i, at(i)]), 34); if (k === null) c.kit.sel = -1; else { c.kit.cur = k; go(c, k); } };
  D.key = (c, code) => { const n = Tap.step(c, code, PTS.map((_, i) => [i, at(i)]), c.kit.cur); if (n !== undefined) { c.kit.cur = n; return true; } if (code === 'Enter' || code === 'Space') { go(c, c.kit.cur); return true; } };
  D.keysHelp = 'arrows to move, Enter to choose, V for top view';
}
