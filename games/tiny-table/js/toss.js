'use strict';
// Ring toss: rope rings sail through the air and settle over wooden pegs.
{
  const R = 17, TUBE = 2.8, PR = 3.4, PH = 42, IN = R - TUBE - PR, OUT = R + TUBE + PR, LINE = 150, G = 900, DT = 1 / 400, THICK = 5.6, { r3 } = U;
  const PEGS = [[0, -52, 5], [0, 8, 1], [-62, -52, 2], [62, -52, 2], [0, -112, 3]];
  class Fly {
    constructor(old, sh) { this.up = PEGS.map((_, i) => old.filter(q => q[3] === i).length); this.b = [{ i: 0, on: true, m: true, air: true, peg: -1, x: sh.x, y: sh.y, z: 2, vx: sh.dx * sh.v * .6, vy: sh.dy * sh.v * .6, vz: sh.v * .8 }]; this.ev = []; this.hits = []; this.t = 0; this.done = false; this.shot = 0; }
    step() {
      if (this.done) return; this.t += DT; const o = this.b[0], z0 = o.z;
      if (o.air) { o.vz -= G * DT; o.x += o.vx * DT; o.y += o.vy * DT; o.z += o.vz * DT; } else { const v = Math.sqrt(o.vx * o.vx + o.vy * o.vy), f = 560 * DT; if (v <= f) { this.done = true; o.vx = o.vy = 0; } else { o.vx *= 1 - f / v; o.vy *= 1 - f / v; o.x += o.vx * DT; o.y += o.vy * DT; } }
      if (o.peg >= 0) { const p = PEGS[o.peg], dx = o.x - p[0], dy = o.y - p[1], d = Math.sqrt(dx * dx + dy * dy); if (d > IN) { const nx = dx / d, ny = dy / d, vn = o.vx * nx + o.vy * ny; o.x = p[0] + nx * IN; o.y = p[1] + ny * IN; if (vn > 0) { o.vx -= nx * vn * 1.3; o.vy -= ny * vn * 1.3; if (vn > 24) this.ev.push(['p', vn, o.x, o.y, 0, o.peg]); } } const k = 1 - 5 * DT; o.vx *= k; o.vy *= k; }
      else for (let i = 0; i < PEGS.length; i++) {
        const p = PEGS[i], dx = o.x - p[0], dy = o.y - p[1], d = Math.sqrt(dx * dx + dy * dy) || 1, nx = dx / d, ny = dy / d; if (d >= OUT) continue;
        if (z0 >= PH && o.z < PH) { if (d < IN) { o.peg = i; this.ev.push(['h', 60, o.x, o.y, 0, i]); } else { const s = (d < R ? -1 : 1) * 46; o.z = PH; o.vz = -o.vz * .28; o.vx = o.vx * .42 + nx * s; o.vy = o.vy * .42 + ny * s; this.ev.push(['p', 120, o.x, o.y, 0, i]); } }
        else if (o.z < PH) { const vn = o.vx * nx + o.vy * ny; o.x = p[0] + nx * OUT; o.y = p[1] + ny * OUT; if (vn < 0) { o.vx -= nx * vn * 1.4; o.vy -= ny * vn * 1.4; if (vn < -16) this.ev.push(['p', -vn, o.x, o.y, 0, i]); } }
      }
      const floor = o.peg >= 0 ? this.up[o.peg] * THICK : 0; if (o.air && o.z <= floor && o.vz < 0) { const v = -o.vz; o.z = floor; o.vx *= .5; o.vy *= .5; this.ev.push(['c', v * .4, o.x, o.y, 0, -1]); if (v < 150) { o.air = false; o.vz = 0; } else o.vz = v * .24; } if (this.t > 5) this.done = true;
    }
    run() { while (!this.done) this.step(); return this; }
  }
  const D = Shots({
    id: 'toss', title: 'Ring toss', line: 'Sail rope rings over the pegs', min: 1, max: 2, alone: true, place: 92, disc: true, R: 12, PEGS, tail: .7, rise: 2,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'd', label: 'Rings each', v: [[4, '4'], [6, '6'], [10, '10']], d: 6 }],
    how: ['Pull back and let go. A longer pull sends the ring further.', 'The middle peg is worth 5, the far one 3, the sides 2 and the near one 1.', 'A ring that clips the top of a peg can still drop over it.', 'Rings that miss stay where they fall and do no harm.'],
    miss: [[.16, .15], [.075, .075], [.034, .034]], speed: p => 280 + 300 * p, from: (g, s, pl) => [pl, LINE], idle: () => [0, -Math.PI / 2, 0],
    deal(S, g) { g.b = []; g.left = S.seats.map(() => S.opt.d); g.on = S.seats.map(() => 0); }, sim: (g, sh) => new Fly(g.b, sh),
    after(S, g, sim) { const s = g.t, o = sim.b[0], v = o.peg >= 0 ? PEGS[o.peg][2] : 0; g.b.push([r3(o.x), r3(o.y), s, o.peg, sim.up[o.peg] || 0]); g.left[s]--; g.sc[s] += v; if (v) g.on[s]++; g.msg = v === 5 ? 'On the middle peg! 5 points' : v ? `On the peg, ${U.plural(v, 'point')}` : ''; g.t = (s + 1) % S.seats.length; if (!g.left.some(Boolean)) { g.sub = 'over'; g.rl = 1.8; } },
    next(S, g) { winner(S, g); },
    plans(g, s, lvl) { const out = []; for (const pl of lvl ? [-46, 0, 46] : [0]) for (const p of lvl ? PEGS : PEGS.slice(0, 4)) { const a = Math.atan2(p[1] - LINE, p[0] - pl), v = Math.sqrt(Math.hypot(p[0] - pl, p[1] - LINE) * G / .96), q = (v - 280) / 300; for (let i = -2; i < 6; i++) out.push([pl, a, U.clamp(q + i * .014, .05, 1)]); } return out; },
    rate(g, s, sim) { const o = sim.b[0]; return (o.peg >= 0 ? PEGS[o.peg][2] * 10 : 0) - sim.ev.filter(e => e[0] === 'p').length * 3 - Math.min(...PEGS.map(p => Math.hypot(o.x - p[0], o.y - p[1]))) * .05; },
    hint: () => 'Drop a ring over a peg. The dots show how it leaves.', pips: (S, g, i) => ({ n: S.opt.d, on: g.left[i], note: g.on[i] ? `${g.on[i]} on` : '' }), unit: 'Points', result: (S, g) => ({ extra: ['On a peg', i => g.on[i]] }), best: (S, g) => g.sc[0], bestText: v => `Best ${U.plural(v, 'point')}`, bestKey: S => S.opt.d,
  });
  D.mid = (S, g) => `${U.plural(g.left.reduce((a, b) => a + b, 0), 'ring')} to go`; D.look = { hits: 1, after: 0, len: 118 };
  D.hear = ([k, v, , , , j], X) => { if (k === 'h') { Tune.cup(X, PEGS[j][2] > 2); } else if (k === 'p') Tune.clack(v * 1.6, X); else Tune.bump(v * 1.5, X); };

  // ---- the board ------------------------------------------------------------------------
  D.desk = { ground: 14, over: 220, props: { mug: null, books: [336, 110], plant: [-300, -180], note: [-336, 130], vase: [336, -250], coins: [236, 232], pencil: null }, foc: [140, 60, 170], box: [[-150, 0, -160], [150, 0, -160], [-150, 0, 176], [150, 0, 176]], pitch: .86 };
  D.scene = root => {
    const { T, put, wood } = Desk, face = Desk.top(292, 344, 4, (c, pat) => {
      c.fillStyle = pat('plane', .45, 90); c.fillRect(-150, -180, 300, 360); c.save(); c.translate(0, -62); c.beginPath(); c.arc(0, 0, 104, 0, 7); c.fillStyle = pat('cherry', .4); c.fill(); c.lineWidth = 2; c.strokeStyle = '#f0d7a4'; c.stroke(); c.beginPath(); c.arc(0, 0, 96, 0, 7); c.lineWidth = .8; c.stroke(); c.restore();
      for (const [x, y, v] of PEGS) { c.beginPath(); c.arc(x, y, 25, 0, 7); c.fillStyle = v === 5 ? '#e9b64a' : '#f3e2bd'; c.fill(); c.beginPath(); c.arc(x, y, 21, 0, 7); c.strokeStyle = '#6b3015'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#4a200e'; c.font = '600 15px Outfit, Figtree, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(v, x, y + 13.2); }
      c.strokeStyle = '#4a200e'; c.setLineDash([6, 4]); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-104, LINE); c.lineTo(104, LINE); c.stroke();
    }); put(root, new T.PlaneGeometry(286, 338).rotateX(-Math.PI / 2), Desk.phy({ map: face, roughness: .36, clearcoat: .8, clearcoatRoughness: .1 }), 0, .05, 0, 2); put(root, G3.rbox(292, 14, 344, 3, 4), wood('plane', { coat: .8, turn: 1 }), 0, -7, 0); Desk.w.ao(0, 0, 288, 340, 12, .7, root).position.y = -13.7;
    const peg = Desk.turned([[7.4, 0], [7.4, 2], [PR + 1, 4], [PR, 7], [PR, PH - 5], [PR - .3, PH - 1.6], [PR - 1.6, PH], [0, PH + .4]], 40), ma = wood('maple', { coat: .9, tile: [60, 60] }); for (const [x, y] of PEGS) put(root, peg, ma, x, 0, y);
    const rope = document.createElement('canvas'); rope.width = rope.height = 64; { const c = rope.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.lineWidth = 9; c.strokeStyle = '#8a8177'; for (let i = -1; i < 3; i++) { c.beginPath(); c.moveTo(i * 32 - 16, 70); c.lineTo(i * 32 + 48, -6); c.stroke(); } c.lineWidth = 2; c.strokeStyle = '#ffffff90'; for (let i = -4; i < 9; i++) { c.beginPath(); c.moveTo(i * 8 - 16, 70); c.lineTo(i * 8 + 48, -6); c.stroke(); } }
    const map = Desk.picture(rope); map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(20, 2); const tor = new T.TorusGeometry(R, TUBE, 16, 96).rotateX(Math.PI / 2), mats = ['#ee8a2a', '#3a8ade'].map(color => Desk.std({ map, color, roughness: .95 }));
    return { sets: [0, 1].map(s => Array.from({ length: 10 }, () => { const m = put(root, tor, mats[s]); m.visible = false; return m; })) };
  };
  D.paint = c => {
    const { g, kit, sim, am, S, dt } = c, n = [0, 0], low = []; for (const m of kit.sets.flat()) m._n = 0;
    for (const [x, y, s, p, h] of g.b) { const m = kit.sets[s][n[s]++], z = p >= 0 ? h * THICK : low.filter(q => Math.hypot(q[0] - x, q[1] - y) < R * 2).length * 2.4; m._n = 1; m.visible = true; m._t = null; m.position.set(x, z + TUBE, y); m.rotation.set(p < 0 && z ? .1 : 0, 0, 0); if (p < 0) low.push([x, y]); }
    for (let s = 0; s < S.seats.length; s++) { if (sim && g.sh.s === s) { const m = kit.sets[s][n[s]++], o = sim.b[0], w = o.air && o.peg < 0 ? Math.min(1, o.z / 40) * .3 : 0; m._n = 1; m._t = null; m.visible = true; m.position.set(o.x, o.z + TUBE, o.y); m.rotation.set(Math.sin(sim.t * 15) * w, sim.t * 5, Math.cos(sim.t * 15) * w); }
      for (let i = n[s], k = 0; i < S.opt.d; i++) { const m = kit.sets[s][i], own = i === n[s] && c.aiming && g.t === s; m._n = 1; m.rotation.set(own ? am[2] * .3 : 0, 0, 0); if (own) { Desk.glide(m, [am[0], TUBE + am[2] * 5, LINE], !!m._mine, dt); m._mine = Math.abs(m.position.x - am[0]) < 2 && !m._t; } else { m._mine = false; Desk.glide(m, [(s ? 1 : -1) * 121, TUBE + k++ * THICK, 118], false, dt); } } }
    for (const m of kit.sets.flat()) if (!m._n) m.visible = false; Desk.discs([]);
  };
}
