'use strict';
// Table skittles: a ball hangs on a string from a brass pole. Swing it out so it comes round and sweeps the nine pins behind.
{
  const K = 2.3 * 2.3, BR = 9, PR = 4.6, PH = 30, LIM = 172, LINE = 126, DT = 1 / 240, { r3 } = U;
  const PINS = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) PINS.push([(i - j) * 18, -88 + (i + j) * 18]);
  // The ball is drawn back towards the pole like a pendulum, so it travels in ovals. Pins fall the way they are struck and can take others with them.
  class Swing {
    constructor(up, sh) { this.b = [{ i: 0, on: true, m: true, x: sh.x, y: sh.y, vx: sh.dx * sh.v, vy: sh.dy * sh.v }]; this.pins = PINS.map((p, i) => ({ i, x: p[0], y: p[1], up: !!up[i], t: -1, dx: 0, dy: 0, k: 0 })); this.ev = []; this.hits = []; this.t = 0; this.done = false; this.shot = 0; this.last = 9; }
    fall(p, dx, dy, v) { const d = Math.sqrt(dx * dx + dy * dy) || 1; p.up = false; p.t = this.t; p.dx = dx / d; p.dy = dy / d; this.last = this.t; this.ev.push(['b', v, p.x, p.y, 0, 1 + p.i]); }
    step() {
      if (this.done) return; this.t += DT; const o = this.b[0]; o.vx -= K * o.x * DT; o.vy -= K * o.y * DT; const c = 1 - .17 * DT; o.vx *= c; o.vy *= c; o.x += o.vx * DT; o.y += o.vy * DT;
      const r = Math.sqrt(o.x * o.x + o.y * o.y); if (r < BR + 4 && r > 0) { const nx = o.x / r, ny = o.y / r, vn = o.vx * nx + o.vy * ny; o.x = nx * (BR + 4); o.y = ny * (BR + 4); if (vn < 0) { o.vx -= nx * vn * 1.6; o.vy -= ny * vn * 1.6; if (vn < -12) this.ev.push(['p', -vn, 0, 0, 0, 0]); } }
      if (r > LIM) { const nx = o.x / r, ny = o.y / r, vn = o.vx * nx + o.vy * ny; if (vn > 0) { o.vx -= nx * vn; o.vy -= ny * vn; } }
      for (const p of this.pins) {
        if (p.up) { const dx = p.x - o.x, dy = p.y - o.y, d2 = dx * dx + dy * dy, s = BR + PR; if (d2 < s * s) { const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d, vn = o.vx * nx + o.vy * ny; if (vn > 0) { o.vx -= nx * vn * .3; o.vy -= ny * vn * .3; } this.fall(p, nx * 1.3 + o.vx / 400, ny * 1.3 + o.vy / 400, vn * 2); } }
        else if (p.t >= 0 && !p.k && this.t - p.t > .12) { p.k = 1; for (const q of this.pins) if (q.up) { const rx = q.x - p.x, ry = q.y - p.y, al = rx * p.dx + ry * p.dy, la = rx * p.dy - ry * p.dx; if (al > 3 && al < PH + 3 && la * la < 72) { const l = Math.sqrt(rx * rx + ry * ry); this.fall(q, p.dx + rx / l, p.dy + ry / l, 120); } } }
      }
      if (this.t > 3.3 || this.t > this.last + .8 && !this.pins.some(p => p.up)) this.done = true;
    }
    run() { while (!this.done) this.step(); return this; }
  }
  const D = Shots({
    id: 'skittles', title: 'Table skittles', line: 'Swing a ball round the pole into nine pins', min: 1, max: 2, alone: true, place: 64, disc: true, PINS, tail: .7, R: BR,
    opts: [{ k: 'lvl', bot: 1, label: 'Computer', v: [[0, 'Gentle'], [1, 'Steady'], [2, 'Sharp']], d: 0 }, { k: 'rd', label: 'Rounds', v: [[3, '3'], [5, '5'], [8, '8']], d: 5 }],
    how: ['Pull back and let go. The ball swings on its string, so it curves round the pole and comes at the pins from the side or behind.', 'Straight at the pole will not work. Send it out to one side.', 'You get three swings a turn. Every pin that falls is a point. Clear all nine and they are set up again.'],
    miss: [[.24, .22], [.11, .11], [.035, .035]],
    speed: p => 70 + 400 * p, from: (g, s, pl) => [pl, LINE], idle: () => [0, -Math.PI / 2 + .5, 0],
    deal(S, g) { g.rd = 1; g.up = PINS.map(() => 1); g.th = 3; g.best = S.seats.map(() => 0); g.run = 0; },
    sim: (g, sh) => new Swing(g.up, sh),
    after(S, g, sim) {
      const s = g.t, was = g.up.reduce((a, b) => a + b, 0); g.up = sim.pins.map(p => (p.up ? 1 : 0)); const left = g.up.reduce((a, b) => a + b, 0), n = was - left; g.sc[s] += n; g.run += n; g.best[s] = Math.max(g.best[s], g.run); g.th--; g.msg = !left ? 'All nine down!' : n ? `${U.plural(n, 'pin')} down` : 'Just past them';
      if (!left) g.up = PINS.map(() => 1); if (g.th > 0) return; g.up = PINS.map(() => 1); g.th = 3; g.run = 0; g.t = (s + 1) % S.seats.length; if (g.t === 0 && ++g.rd > S.opt.rd) { g.sub = 'over'; g.rl = 1.6; }
    },
    next(S, g) { winner(S, g); },
    plans(g, s, lvl) { const out = [], n = [26, 44, 60][lvl]; for (const pl of [-50, 0, 50]) for (let i = 0; i < n; i++) for (const p of [.12, .35, .62, .9]) out.push([pl, -Math.PI + i / n * Math.PI, p]); return out; },
    rate(g, s, sim, m) { return sim.pins.filter(p => p.t >= 0).length - m[2] * .3; },
    hint: (S, g) => `${g.th === 3 ? 'Three swings' : g.th === 2 ? 'Two swings' : 'Last swing'}. Send it round the pole.`,
    pips: (S, g, i) => ({ n: 3, on: g.t === i ? g.th : 0, note: '' }), unit: 'Pins', result: (S, g) => ({ extra: ['Best turn', i => g.best[i]] }), best: (S, g) => g.sc[0], bestText: v => `Best ${U.plural(v, 'pin')}`, bestKey: S => S.opt.rd,
  });
  D.mid = (S, g) => `Round ${Math.min(g.rd, S.opt.rd)} of ${S.opt.rd}`;
  D.hear = ([k, v], X) => { if (k === 'b') Tune.clack(120 + v, X); else Tune.peg(v, X); };

  // ---- the board ---------------------------------------------------------------------
  const TOP = 150, SIDE = 296;
  D.desk = { ground: 20, over: 220, props: { mug: [306, -120], books: [350, 130], plant: [-300, -190], note: [-340, 120], vase: [380, -270], coins: [236, 236], pencil: null }, foc: [150, 60, 150], box: [[-160, 0, -150], [160, 0, -150], [-160, 0, 160], [160, 0, 160], [0, 118, 0]], pitch: .7 };
  D.look = { hits: 1, after: 30, len: 600 };
  const spot = (x, y) => 9.5 + (x * x + y * y) * .0009;
  D.scene = root => {
    const { T, put, wood, turned, brass } = Desk, br = brass(), dark = wood('walnut', { coat: .7 });
    const face = Desk.top(SIDE + 4, SIDE + 4, 4, (c, pat) => { c.fillStyle = pat('plane', .4); c.fillRect(-160, -160, 320, 320); c.strokeStyle = '#3a1f10'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-84, LINE); c.lineTo(84, LINE); c.stroke(); c.save(); c.translate(0, -88); c.rotate(Math.PI / 4); c.fillStyle = pat('cherry', .3); c.fillRect(-42, -42, 84, 84); c.strokeRect(-42, -42, 84, 84); c.restore(); for (const [x, y] of PINS) { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fillStyle = '#3a1f10aa'; c.fill(); } for (const q of [30, 34]) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); } });
    put(root, new T.PlaneGeometry(SIDE, SIDE).rotateX(-Math.PI / 2), Desk.phy({ map: face, roughness: .38, clearcoat: .7, clearcoatRoughness: .12 }), 0, 0, 0, 2); Desk.tray(root, SIDE - 1, SIDE - 1, 7, null, 20, dark, { q: 3 });
    put(root, turned([[0, 0], [15, 0], [15, 2], [12, 4], [6, 6], [3.6, 12], [2.5, 20], [2.2, TOP - 14], [4.4, TOP - 11], [4.6, TOP - 6], [2.6, TOP - 2], [0, TOP]], 40), br);
    const string = put(root, new T.CylinderGeometry(.55, .55, 1, 8), Desk.std({ color: '#efe6d2', roughness: .9 }), 0, 0, 0, 1), eye = put(root, new T.TorusGeometry(2, .6, 8, 20), br);
    const shape = turned([[0, 0], [4.2, 0], [4.8, 1], [5, 6], [3.6, 13], [2.2, 19], [2.1, 21.5], [3.5, 24], [3.6, 26.5], [2.4, 29], [0, 30]], 32), body = wood('maple', { coat: .8, tile: [120, 60] }), band = Desk.phy({ color: '#a8402a', roughness: .35, clearcoat: .8 });
    return { string, eye, q: new T.Quaternion(), pins: PINS.map(([x, y]) => { const m = new T.Group(); put(m, shape, body); put(m, turned([[4.75, 7.2], [4.4, 9.4]], 32), band, 0, 0, 0, 0).scale.setScalar(1.02); root.add(m); m.position.set(x, 0, y); return m; }) };
  };
  D.paint = c => {
    const { g, kit, sim, am, dt } = c; Desk.clear(); let x, y; if (sim) { ({ x, y } = sim.b[0]); Desk.spin(kit.q, sim.b[0], dt * .4, BR); kit.x = x; kit.y = y; } else { const k = 1 - Math.exp(-dt * 7), tx = am[0] - Math.cos(am[1]) * am[2] * 30, ty = LINE - Math.sin(am[1]) * am[2] * 22; x = kit.x = (kit.x ?? tx) + (tx - (kit.x ?? tx)) * k; y = kit.y = (kit.y ?? ty) + (ty - (kit.y ?? ty)) * k; }
    const h = spot(x, y); Desk.marble(0, x, h, y, BR, (sim ? g.sh.s : g.t) ? '#1c62c8' : '#e2571a', { q: kit.q, solid: 1 }); const l = Math.hypot(x, TOP - 12 - h, y), top = [x / l * (BR + 1.5), h + (TOP - 12 - h) / l * (BR + 1.5), y / l * (BR + 1.5)]; Desk.rod(kit.string, [0, TOP - 12, 0], [x - top[0], top[1], y - top[2]]); kit.eye.position.set(x - top[0], top[1], y - top[2]);
    kit.pins.forEach((m, i) => { const p = sim?.pins[i]; if (p ? !p.up && p.t < 0 : !g.up[i]) { m.visible = false; m._u = 0; return; } m.visible = true; const f = p?.t >= 0 ? Math.min(1, (sim.t - p.t) / .42) : 0, a = f * f * 1.5; if (p?.t >= 0) { m.quaternion.setFromAxisAngle(kit.ax ||= new Desk.T.Vector3(), 0); kit.ax.set(p.dy, 0, -p.dx); m.quaternion.setFromAxisAngle(kit.ax, a); const s = f * 9; m.position.set(PINS[i][0] + p.dx * s, Math.sin(a) * 4.4, PINS[i][1] + p.dy * s); m._u = 0; } else { m._u = Math.min(1, (m._u ?? 1) + dt * 2.6); m.quaternion.identity(); m.position.set(PINS[i][0], (1 - m._u) * 26, PINS[i][1]); } });
  };
}
