'use strict';
// Twist five: set a marble, then turn one quarter of the board. Five in a row wins, wherever the turn leaves them.
{
  const SP = 31, R = 12.2, GAP = 2.4, QS = 3 * SP, LINES = [], C = (QS + GAP) / 2;
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = Array.from({ length: 5 }, (_, k) => [x + a * k, y + b * k]); if (l.every(([p, q]) => p >= 0 && q >= 0 && p < 6 && q < 6)) LINES.push(l.map(([p, q]) => q * 6 + p)); }
  const own = v => (v ? (v > 18 ? 1 : 0) : -1), CELL = q => Array.from({ length: 9 }, (_, i) => ((q >> 1) * 3 + Math.floor(i / 3)) * 6 + (q & 1) * 3 + i % 3);
  const spin = (p, q, d) => { const c = CELL(q), r = p.slice(); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const [nx, ny] = d > 0 ? [2 - y, x] : [y, 2 - x]; r[c[ny * 3 + nx]] = p[c[y * 3 + x]]; } return r; };
  const lines = p => { const w = [0, 0]; for (const l of LINES) { const s = own(p[l[0]]); if (s >= 0 && l.every(k => own(p[k]) === s)) { w[s]++; w.l = l; } } return w; }, V = [0, 1, 5, 22, 90, 5000];
  const rate = (p, s) => { let v = 0; for (const l of LINES) { let a = 0, b = 0; for (const k of l) { const o = own(p[k]); if (o === s) a++; else if (o >= 0) b++; } if (!b) v += V[a]; else if (!a) v -= V[b] * 1.15; } return v; };
  const xy = k => { const x = k % 6, y = Math.floor(k / 6); return [(x - 2.5) * SP + (x > 2 ? GAP : -GAP) / 2, (y - 2.5) * SP + (y > 2 ? GAP : -GAP) / 2]; }, mid = q => [(q & 1 ? 1 : -1) * C, (q >> 1 ? 1 : -1) * C];
  const D = Turns({
    id: 'twist', title: 'Twist five', line: 'Five in a row on a board that turns', min: 2, max: 2, LINES, spin, lines, own, xy, pace: 1.2,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }],
    how: ['Set a marble in any empty hole.', 'Then turn one quarter of the board, by tapping one of the arrows at its corner.', 'The first to have five of their colour in a row wins, straight or slanted. If a turn makes five for both of you, it is a draw.'],
    deal(S, g) { g.p = Array(36).fill(0); g.t = S.no % 2; g.tw = 0; g.last = null; g.m = [0, 0]; g.to = -1; },
    move(S, g, s, a) {
      const end = () => { const w = lines(g.p); if (!w[0] && !w[1] && g.p.some(v => !v)) return false; g.win = w[0] && w[1] || !w[0] && !w[1] ? -1 : w[0] ? 0 : 1; g.line = w.l || null; g.fin = 1; D.wait(g, 1.7); return true; };
      if (!g.tw) { if (a.t !== 'put' || !(a.k >= 0 && a.k < 36) || g.p[a.k]) return false; g.p[a.k] = ++g.m[s] + s * 18; g.sc = g.m.slice(); g.to = a.k; if (lines(g.p)[s]) { end(); return true; } g.tw = 1; return true; }
      if (a.t !== 'turn' || !(a.q >= 0 && a.q < 4) || Math.abs(a.d) !== 1) return false; g.p = spin(g.p, a.q, a.d); g.last = [a.q, a.d, g.n + 1]; g.tw = 0; g.to = -1; g.t = 1 - s; if (!end()) D.wait(g, .75); return true;
    },
    next(S, g) { if (g.fin) S.ph = 'end'; },
    think(g, s, lvl) {
      const turns = p => { const o = []; for (let q = 0; q < 4; q++) for (const d of [1, -1]) o.push([q, d, spin(p, q, d)]); return o; }, val = p => { const w = lines(p); return w[s] && !w[1 - s] ? 1e6 : w[1 - s] && !w[s] ? -1e6 : rate(p, s); };
      // Could the other player make five straight away?
      const danger = p => { for (let k = 0; k < 36; k++) if (!p[k]) { const r = p.slice(); r[k] = s ? 1 : 36; if (lines(r)[1 - s]) return true; for (let q = 0; q < 4; q++) for (const d of [1, -1]) { const w = lines(spin(r, q, d)); if (w[1 - s] && !w[s]) return true; } } return false; };
      if (g.tw) { const o = sift(turns(g.p), ([, , p]) => val(p) - (lvl && danger(p) ? 3000 : 0), [60, 8, 1][lvl]), out = { move: null, step: ms => { const d = o.step(ms); if (o.move) out.move = { t: 'turn', q: o.move[0], d: o.move[1] }; return d; } }; return out; }
      const list = g.p.flatMap((v, k) => (v ? [] : [k])), best = k => { const p = g.p.slice(); p[k] = s ? 36 : 1; if (lines(p)[s]) return 2e6; return Math.max(...turns(p).map(t => val(t[2]))) + rate(p, s) * .1; }, o = sift(list, best, [90, 12, 1][lvl]); let late = null; const out = { move: null, step(ms) { if (!late) { if (!o.step(ms)) return false; out.move = { t: 'put', k: o.move }; if (!lvl) return true; late = sift(o.out.sort((a, b) => b[0] - a[0]).slice(0, lvl > 1 ? 10 : 4), ([v, k]) => { const p = g.p.slice(); p[k] = s ? 36 : 1; if (v > 9e5) return v; return Math.max(...turns(p).map(t => val(t[2]) - (danger(t[2]) ? 3000 : 0))); }); return false; } const d = late.step(ms); if (late.move) out.move = { t: 'put', k: late.move[1] }; return d; } }; return out;
    },
    hint: (S, g) => (g.tw ? 'Now turn a quarter: tap an arrow.' : 'Set a marble in any empty hole.'), pips: (S, g, i) => ({ n: 0, on: 0, note: `${18 - g.m[i]} marbles left` }), unit: '', num: () => '',
  });
  D.mid = () => 'Five in a row'; D.result = (S, g) => ({ extra: ['Marbles used', i => g.m[i]] });

  // ---- the board -------------------------------------------------------------------------
  // Two arrows for each quarter, outside the board at its corner: one for each way round.
  const ARROWS = []; for (let q = 0; q < 4; q++) { const sx = q & 1 ? 1 : -1, sz = q >> 1 ? 1 : -1; ARROWS.push([q, sx * sz, sx * C, sz * (QS + 24)], [q, -sx * sz, sx * (QS + 24), sz * C]); }
  D.desk = { ground: 24, over: 170, props: { mug: [286, -120], books: [320, 120], plant: [-276, -176], note: [-326, 116], vase: [336, -250], coins: [206, 190], pencil: null }, foc: [118, 40, 118], box: [[-128, 0, -128], [128, 0, -128], [-128, 0, 128], [128, 0, 128]], pitch: .84 };
  D.scene = root => {
    const { T, put, wood } = Desk, kinds = ['maple', 'plane', 'plane', 'maple'], quads = [0, 1, 2, 3].map(q => {
      const g = new T.Group(), [x, z] = mid(q); g.position.set(x, 0, z); root.add(g); const face = Desk.top(QS, QS, 6, (c, pat) => { c.fillStyle = pat(kinds[q], .4, q * 90); c.fillRect(-60, -60, 120, 120); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = i * SP, cz = j * SP, r = c.createRadialGradient(cx - 1.5, cz - 2.5, 1, cx, cz, 9.6); r.addColorStop(0, '#1d0d05c0'); r.addColorStop(.72, '#3b1d0c90'); r.addColorStop(.93, '#5a331870'); r.addColorStop(1, '#ffe9c040'); c.fillStyle = r; c.beginPath(); c.arc(cx, cz, 9.6, 0, 7); c.fill(); } });
      put(g, new T.PlaneGeometry(QS - 4, QS - 4).rotateX(-Math.PI / 2), Desk.phy({ map: face, roughness: .36, clearcoat: .8, clearcoatRoughness: .1 }), 0, .04, 0, 2); face.repeat.set((QS - 4) / QS, (QS - 4) / QS); face.offset.set(2 / QS, 2 / QS); put(g, G3.rbox(QS, 12, QS, 2.2, 4), wood(kinds[q], { coat: .8, turn: q % 3 === 0 }), 0, -6, 0); return g;
    });
    const base = QS + GAP / 2 + 13; put(root, G3.rbox(base * 2, 11, base * 2, 5, 4), wood('walnut', { coat: .8 }), 0, -18.4, 0); put(root, new T.CylinderGeometry(7, 7, 4, 40), Desk.brass(), 0, -11, 0); Desk.w.ao(0, 0, base * 2 - 8, base * 2 - 8, 12, .7, root).position.y = -23.7;
    const arrow = G3.tex(128, 128, c => { c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 13; c.lineCap = 'round'; c.beginPath(); c.arc(64, 104, 56, Math.PI * 1.22, Math.PI * 1.70); c.stroke(); const a = Math.PI * 1.74, x = 64 + Math.cos(a) * 56, y = 104 + Math.sin(a) * 56; c.translate(x, y); c.rotate(a + Math.PI / 2); c.beginPath(); c.moveTo(20, 0); c.lineTo(-12, -20); c.lineTo(-12, 20); c.fill(); });
    const arrows = ARROWS.map(([, d, x, z]) => { const m = new T.Mesh(new T.PlaneGeometry(38, 38).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: arrow, transparent: true, depthWrite: false, color: new T.Color(2.4, 2, 1.2), side: T.DoubleSide })); m.position.set(x, -11.6, z); m.scale.x = d; m.rotation.y = Math.atan2(-Math.sign(x) * (Math.abs(x) > Math.abs(z) ? 1 : 0), -Math.sign(z) * (Math.abs(z) > Math.abs(x) ? 1 : 0)); m.visible = false; m.renderOrder = 3; root.add(m); return m; });
    return { quads, arrows, at: Array(37).fill(null), q: Array.from({ length: 37 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.7, i * 2.3, i * .9))), seen: 0, rot: 0, cur: 14, ca: 0 };
  };
  D.reset = kit => { kit.at.fill(null); kit.seen = null; kit.rot = 0; };
  D.paint = c => {
    const { g, kit, now, dt, demo, S } = c; Desk.clear(); const stamp = g.last ? g.last[2] : 0; if (kit.seen === null) kit.seen = stamp; if (stamp !== kit.seen) { kit.seen = stamp; if (g.last) { kit.rot = 1; if (!demo) Tune.bump(260, 0); kit.at.fill(null); } } kit.rot = Math.max(0, kit.rot - dt / .62); const e = kit.rot * kit.rot * (3 - 2 * kit.rot), [tq, td] = g.last || [-1, 1], ang = td * Math.PI / 2 * e; kit.quads.forEach((m, q) => { const on = q === tq && e > 0; m.rotation.y = on ? ang : 0; m.position.y = on ? Math.sin(Math.PI * kit.rot) * 5 : 0; });
    g.p.forEach((id, k) => { if (!id) return; const [x, z] = xy(k), q = (k % 6 > 2 ? 1 : 0) + (k > 17 ? 2 : 0), s = own(id), look = { kind: 1, q: kit.q[id] }, col = s ? '#2f86e6' : '#f08a10'; if (q === tq && e > 0) { const [mx, mz] = mid(q), dx = x - mx, dz = z - mz, ca = Math.cos(ang), sa = Math.sin(ang); Desk.marble(id - 1, mx + dx * ca + dz * sa, R - 3 + Math.sin(Math.PI * kit.rot) * 5, mz - dx * sa + dz * ca, R, col, look); return; } let a = kit.at[id]; if (!a) { a = kit.at[id] = { x, y: R - 3, z, tx: x, ty: R - 3, tz: z, t: 1 }; if (k === g.to && g.tw && kit.fresh !== g.n) { kit.fresh = g.n; a.x = x; a.y = 70; a.z = z + 10; a.ty = 71; } } a = Arcade.games.pyramid.hop(kit, id, x, R - 3 + (g.fin && g.line?.includes(k) ? 5 + Math.sin(now / 200 + k) * 2 : 0), z, dt, demo); Desk.marble(id - 1, a.x, a.y, a.z, R, col, look); });
    const show = c.my && g.tw && !kit.rot; kit.arrows.forEach((m, i) => { m.visible = !!show; const hot = c.kb && kit.ca === i; m.material.color.setRGB(...(hot ? [3.4, 3.2, 2.8] : [2.3, 1.7, .8])); m.position.y = -11.4; m.scale.set(ARROWS[i][1] * (hot ? 1.15 : 1), 1, hot ? 1.15 : 1); }); if (demo || S.ph !== 'play') return; const G = c.guide; if (c.kb && c.my && !g.tw) { const [x, z] = xy(kit.cur); G.ring(G.halo, x, 1.2, z, R * 1.3, '#ffffff', 1, .07); }
  };
  D.tap = (c, x, z) => { const { g } = c; if (g.tw) { let b = null, d = 30; for (const a of ARROWS) { const e = Math.hypot(a[2] - x, a[3] - z); if (e < d) { d = e; b = a; } } if (b) c.act({ t: 'turn', q: b[0], d: b[1] }); return; } let b = -1, d = SP * .62; g.p.forEach((v, k) => { const [a, e] = xy(k), q = Math.hypot(a - x, e - z); if (!v && q < d) { d = q; b = k; } }); if (b >= 0) { c.kit.cur = b; c.act({ t: 'put', k: b }); } };
  D.key = (c, k) => { const { g, kit } = c, v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (g.tw) { if (v) { const ring = ARROWS.map((a, i) => [Math.atan2(a[3], a[2]), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]), i = ring.indexOf(kit.ca); kit.ca = ring[(i + (v[0] + v[1] > 0 ? 1 : 7)) % 8]; return true; } if (k === 'Enter' || k === 'Space') { const a = ARROWS[kit.ca]; c.act({ t: 'turn', q: a[0], d: a[1] }); return true; } return; } if (v) { const x = U.clamp(kit.cur % 6 + v[0], 0, 5), y = U.clamp(Math.floor(kit.cur / 6) + v[1], 0, 5); kit.cur = y * 6 + x; return true; } if (k === 'Enter' || k === 'Space') { if (!g.p[kit.cur]) c.act({ t: 'put', k: kit.cur }); return true; } };
  D.keysHelp = 'arrows to choose, Enter to play, V for top view';
}
