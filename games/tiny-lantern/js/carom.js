'use strict';
// Moon billiards: a round table with no pockets. Send your marble into both of the others in one shot.
{
  const RT = 150, R = 9, POST = 11, { r3 } = U;
  const WORLD = { r: R, mu: 125, e: .94, dt: 1 / 500, max: 9, pins: [[0, 0, POST, .82]], after(sim, o) { const d2 = o.x * o.x + o.y * o.y, lim = RT - R; if (d2 > lim * lim) { const d = Math.sqrt(d2), nx = o.x / d, ny = o.y / d, vn = o.vx * nx + o.vy * ny; o.x = nx * lim; o.y = ny * lim; if (vn > 0) { o.vx -= nx * vn * 1.82; o.vy -= ny * vn * 1.82; if (vn > 6) sim.ev.push(['c', vn, o.x, o.y, o.i, -1]); } } } };
  // What a finished shot is worth: 1 for touching both, 2 if a cushion or the post came before the second touch.
  const worth = (sim, s) => { const hit = new Set(); let bank = 0; for (const e of sim.ev) { if (e[0] === 'b' && (e[4] === s || e[5] === s)) { hit.add(e[4] === s ? e[5] : e[4]); if (hit.size === 2) return { n: 2, p: bank ? 2 : 1 }; } else if ((e[0] === 'c' || e[0] === 'p') && e[4] === s) bank++; } return { n: hit.size, p: 0 }; };
  const D = Shots({
    id: 'carom', title: 'Moon billiards', line: 'Touch both other marbles in one shot', min: 2, max: 2, R, WORLD, worth, tail: .6,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'd', label: 'Play to', v: [[5, '5'], [9, '9']], d: 5 }],
    how: ['Your own marble is always the one you shoot. Pull back and let go.', 'Touch the pale moon and the other player’s marble in the same shot for 1 point.', 'If you bounce off the rim or the lantern post before the second touch, it counts 2.', 'Score and you shoot again, up to three times. Marbles stay where they stop.'],
    miss: [[.12, .12], [.055, .08], [.007, .02]], speed: p => 90 + 640 * Math.pow(p, 1.2), from: (g, s) => [g.b[s][0], g.b[s][1]],
    idle(g) { const [x, y] = g.b[g.t], o = g.b.filter((_, i) => i !== g.t).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0]; return [0, Math.atan2(o[1] - y, o[0] - x), 0]; },
    deal(S, g) { g.t = S.no % 2; g.goal = S.opt.d; g.run = 0; g.b = [[-46, 92], [46, -92], [84, 46]]; }, sim: (g, sh) => new Sim(WORLD, g.b).kick(sh.s, sh.dx, sh.dy, sh.v),
    after(S, g, sim) { const s = g.t, w = worth(sim, s); g.b = sim.b.map(o => [r3(o.x), r3(o.y)]); g.sc[s] += w.p; g.run++; g.msg = w.p === 2 ? 'Off the rim and both! 2 points' : w.p ? 'Both marbles! 1 point' : w.n ? 'One of the two.' : ''; if (g.sc[s] >= g.goal) { g.win = s; g.sub = 'over'; g.rl = 1.6; } else if (!w.p || g.run >= 3) { g.t = 1 - s; g.run = 0; } },
    next(S) { S.ph = 'end'; },
    plans(g, s, lvl) { const o = [], n = [54, 130, 260][lvl], a0 = Math.random() * 6.283; for (let i = 0; i < n; i++) for (const p of [[.6], [.5, .8], [.45, .68, .95]][lvl]) o.push([0, a0 + i / n * Math.PI * 2, p]); return o; },
    rate(g, s, sim) { const w = worth(sim, s); return w.p * 10 + w.n * 2 + Math.random(); },
    hint: (S, g, s) => (g.n < 2 ? 'Hit one marble so yours goes on to the other.' : 'Touch the moon and the other marble.'), pips: (S, g, i) => ({ n: g.goal, on: Math.min(g.goal, g.sc[i]), note: '' }), unit: 'Points',
  });
  D.mid = (S, g) => `First to ${g.goal}`; D.look = { hits: 2, after: 84, len: 460 };

  // ---- the table ---------------------------------------------------------------
  D.desk = { ground: 24, over: 250, props: { lantern: [342, -140, .3], cup: [352, 104], fern: [-338, -204], jar: [-342, 112], plums: null, leaves: [-254, 240], string: [0, -306] }, foc: [170, 40, 170], box: [[-176, 0, -178], [176, 0, -178], [-176, 0, 178], [176, 0, 178]], pitch: .94 };
  D.scene = root => {
    const { T, put, turned, wood, brass } = Desk, S = RT * 2 + 12, face = Desk.top(S, S, 6, c => {
      const g = c.createRadialGradient(0, 0, 10, 0, 0, RT); g.addColorStop(0, '#2f6f8a'); g.addColorStop(.65, '#235a78'); g.addColorStop(1, '#173f5c'); c.fillStyle = g; c.fillRect(-S / 2, -S / 2, S, S); const gold = '#f3d79a';
      c.strokeStyle = gold; c.lineWidth = 1.4; c.setLineDash([5, 4]); c.beginPath(); c.arc(0, 0, 70, 0, 7); c.stroke(); c.setLineDash([]); c.lineWidth = .8; c.beginPath(); c.arc(0, 0, 126, 0, 7); c.stroke();
      // The moon's phases go round the table.
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = Math.cos(a) * 98, y = Math.sin(a) * 98, f = Math.cos(i * Math.PI / 6); c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2); c.strokeStyle = '#f3d79a88'; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.stroke(); c.fillStyle = gold; c.beginPath(); c.arc(0, 0, 8, -Math.PI / 2, Math.PI / 2, i > 6); c.ellipse(0, 0, Math.abs(f) * 8, 8, 0, Math.PI / 2, -Math.PI / 2, i > 6 ? f < 0 : f > 0); c.fill(); c.restore(); }
      const r = U.rng(12); for (let i = 0; i < 90; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 140; c.fillStyle = '#f7ecd066'; c.beginPath(); c.arc(Math.cos(a) * q, Math.sin(a) * q, .5 + r() * .9, 0, 7); c.fill(); }
    }); put(root, new T.CircleGeometry(RT + 5, 120).rotateX(-Math.PI / 2), Desk.std({ map: face, roughness: 1 }, { felt: 1 }), 0, 0, 0, 2);
    put(root, turned([[RT + 5, 0], [RT + 1.5, 1], [RT, 6], [RT + .6, 10], [RT + 4, 11.4], [RT + 7, 11.2]].reverse(), 160), Desk.std({ color: '#1d5570', roughness: 1 }, { felt: 1 })); put(root, turned([[0, -24], [RT + 20, -24], [RT + 24, -20], [RT + 25, 6], [RT + 22, 11], [RT + 16, 13], [RT + 7, 12], [RT + 6, 4]], 160), wood('walnut', { coat: .85 })); Desk.w.ao(0, 0, RT * 2 + 48, RT * 2 + 48, 14, .7, root, 1).position.y = -23.7;
    const br = brass(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; put(root, new T.SphereGeometry(2, 16, 10), br, Math.cos(a) * (RT + 15), 12.8, Math.sin(a) * (RT + 15)); }
    put(root, turned([[0, 0], [POST, 0], [POST, 9], [POST - 1.4, 11], [6, 12.4], [4, 15], [3.4, 24], [7, 26], [7.4, 28], [0, 28]], 56), br); put(root, turned([[0, 44], [8.4, 44], [9, 45.500], [5, 49], [1.4, 51], [1, 55], [0, 55]], 40), br); put(root, new T.CylinderGeometry(6.4, 6.4, 16, 32), new T.MeshBasicMaterial({ color: new T.Color(4.6, 2.5, 1.05) }), 0, 36, 0, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5; put(root, new T.CylinderGeometry(.7, .7, 16, 8), br, Math.cos(a) * 7.4, 36, Math.sin(a) * 7.4); } Desk.glow(root, 0, 36, 0, 120, '#ff9a4c', .42);
    return { q: Array.from({ length: 3 }, (_, i) => new T.Quaternion().setFromEuler(new T.Euler(i * 1.3 + .4, i * 2.1, i))), at: [] };
  };
  D.reset = kit => { kit.at = []; };
  D.paint = c => {
    const { g, kit, sim, dt } = c; Desk.clear(); for (let i = 0; i < 3; i++) { const o = sim?.b[i], x = o ? o.x : g.b[i][0], y = o ? o.y : g.b[i][1]; if (o) Desk.spin(kit.q[i], o, dt, R); Desk.marble(i, x, R, y, R, ['#ff4f6d', '#1fc9b2', '#f6ead0'][i], { kind: i === 2 ? 2 : 1, q: kit.q[i], solid: i === 2 }); }
  };
}
