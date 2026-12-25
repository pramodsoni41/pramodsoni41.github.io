'use strict';
// Tiny Pool: a table the size of a book, nine marbles and simple rules. Ambers are 1 to 4, blues 5 to 8, the black marble is 9.
const Tiny = (() => {
  const R = 9, W = 320, H = 190, GR = 1700, DT = .001, N = 10, LAST = 9, HEAD = W * .23, FOOT = W * .66, MUS = .2, MUR = .0135, SPIN = 22, BACK = 16, JC = 29, JS = 21.5;
  const PK = [[-9, -9, 23], [W / 2, -22, 21], [W + 9, -9, 23], [-9, H + 9, 23], [W / 2, H + 22, 21], [W + 9, H + 9, 23]], fc = 21, fs = 4, CUSH = [];
  for (const [y, o] of [[0, -BACK], [H, H + BACK]]) CUSH.push([[JC - fc, o], [JC, y], [W / 2 - JS, y], [W / 2 - JS + fs, o]], [[W / 2 + JS - fs, o], [W / 2 + JS, y], [W - JC, y], [W - JC + fc, o]]);
  for (const [x, o] of [[0, -BACK], [W, W + BACK]]) CUSH.push([[o, JC - fc], [x, JC], [x, H - JC], [o, H - JC + fc]]);
  const SEG = CUSH.flatMap(c => [0, 1, 2].map(i => [c[i][0], c[i][1], c[i + 1][0], c[i + 1][1]])), r3 = v => Math.round(v * 1000) / 1000, r6 = v => Math.round(v * 1e6) / 1e6;

  // Plays one shot in fixed steps. Only + - * / and sqrt are used here, which every browser rounds the same way, so all screens see the same shot.
  class Sim {
    constructor(b, sh, dt = DT) {
      this.dt = dt; this.t = 0; this.done = false; this.first = -1; this.rail = false; this.pots = []; this.rails = new Set(); this.ev = [];
      this.b = b.map((p, i) => ({ i, on: !!p, x: p ? p[0] : 0, y: p ? p[1] : 0, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, m: false }));
      const c = this.b[0], k = 2.5 * sh.v / R; c.vx = sh.dx * sh.v; c.vy = sh.dy * sh.v; c.wx = -sh.dy * k * sh.sy; c.wy = sh.dx * k * sh.sy; c.wz = -k * sh.sx; c.m = true;
    }
    roll(o) {
      const dt = this.dt, ux = o.vx - R * o.wy, uy = o.vy + R * o.wx, u = Math.sqrt(ux * ux + uy * uy), lim = 3.5 * MUS * GR * dt;
      if (u > lim) { const a = MUS * GR * dt / u, ax = -ux * a, ay = -uy * a; o.vx += ax; o.vy += ay; o.wx += 2.5 * ay / R; o.wy -= 2.5 * ax / R; }
      else { o.vx -= ux * 2 / 7; o.vy -= uy * 2 / 7; const s = Math.sqrt(o.vx * o.vx + o.vy * o.vy), d = MUR * GR * dt; if (s <= d) { o.vx = o.vy = o.wx = o.wy = 0; o.m = false; } else { const k = 1 - d / s; o.vx *= k; o.vy *= k; o.wx = -o.vy / R; o.wy = o.vx / R; } }
      const q = SPIN * dt; o.wz = o.wz > q ? o.wz - q : o.wz < -q ? o.wz + q : 0; o.x += o.vx * dt; o.y += o.vy * dt;
    }
    hit(a, b) {
      let px = b.x - a.x, py = b.y - a.y, d2 = px * px + py * py; if (d2 >= 4 * R * R || d2 < 1e-9) return false;
      const rx = a.vx - b.vx, ry = a.vy - b.vy, q = px * rx + py * ry;
      if (q <= 0) { const d = Math.sqrt(d2), k = (2 * R - d) / d / 2 + 1e-7; a.x -= px * k; a.y -= py * k; b.x += px * k; b.y += py * k; return false; }
      // Step back to the instant of contact so the angle is exact.
      const A = rx * rx + ry * ry, t = Math.min(this.dt * 1.5, (-q + Math.sqrt(q * q - A * (d2 - 4 * R * R))) / A);
      a.x -= a.vx * t; a.y -= a.vy * t; b.x -= b.vx * t; b.y -= b.vy * t; px = b.x - a.x; py = b.y - a.y; const d = Math.sqrt(px * px + py * py), nx = px / d, ny = py / d, vn = rx * nx + ry * ny, J = vn * .98;
      // Rubbing between the balls throws the object ball and passes on spin.
      const tx = -ny, ty = nx, st = rx * tx + ry * ty + R * (a.wz + b.wz), sz = R * ((a.wx + b.wx) * ny - (a.wy + b.wy) * nx), s = Math.sqrt(st * st + sz * sz);
      a.vx -= J * nx; a.vy -= J * ny; b.vx += J * nx; b.vy += J * ny;
      if (s > 1e-6) { const mu = .012 + .1 / (1 + s * .0065), f = Math.min(mu * J, s / 7), ft = f * st / s, fz = f * sz / s, k = 2.5 / R; a.vx -= ft * tx; a.vy -= ft * ty; b.vx += ft * tx; b.vy += ft * ty; for (const o of [a, b]) { o.wz -= k * ft; o.wx -= k * fz * ny; o.wy += k * fz * nx; } }
      a.x += a.vx * t; a.y += a.vy * t; b.x += b.vx * t; b.y += b.vy * t; a.m = b.m = true;
      if (this.first < 0 && (a.i === 0 || b.i === 0)) this.first = a.i + b.i; if (vn > 4) this.ev.push(['b', vn, (a.x + b.x) / 2, (a.y + b.y) / 2, a.i, b.i]); return true;
    }
    cushion(o) {
      for (const g of SEG) {
        const ex = g[2] - g[0], ey = g[3] - g[1]; let q = ((o.x - g[0]) * ex + (o.y - g[1]) * ey) / (ex * ex + ey * ey); q = q < 0 ? 0 : q > 1 ? 1 : q;
        const px = g[0] + ex * q - o.x, py = g[1] + ey * q - o.y, d2 = px * px + py * py; if (d2 >= R * R || d2 < 1e-9) continue; const d = Math.sqrt(d2), nx = px / d, ny = py / d, vn = o.vx * nx + o.vy * ny; o.x -= nx * (R - d); o.y -= ny * (R - d); if (vn <= 0) continue;
        // The nose sits above the middle of the ball, so it presses down a little and grips the spin.
        const c = .963, s = .27, e = .93 - .16 * Math.min(1, vn / 900), JN = (1 + e) * c * vn, cx = c * nx, cy = c * ny, vx = o.vx + R * (o.wy * s - o.wz * cy), vy = o.vy + R * (o.wz * cx - o.wx * s), vz = R * (o.wx * cy - o.wy * cx), k = vx * cx + vy * cy + vz * s, tx = vx - k * cx, ty = vy - k * cy, tz = vz - k * s, m = Math.sqrt(tx * tx + ty * ty + tz * tz), f = m > 1e-6 ? -Math.min(.17 * JN, m * 2 / 7) / m : 0, fx = tx * f, fy = ty * f, fz = tz * f, w = 2.5 / R;
        o.vx += fx - JN * cx; o.vy += fy - JN * cy; o.wx += w * (cy * fz - s * fy); o.wy += w * (s * fx - cx * fz); o.wz += w * (cx * fy - cy * fx); if (o.vx * nx + o.vy * ny > 0) { const z = o.vx * nx + o.vy * ny; o.vx -= z * nx; o.vy -= z * ny; }
        if (o.i) this.rails.add(o.i); if (this.first >= 0) this.rail = true; if (vn > 8) this.ev.push(['c', vn, o.x, o.y, o.i]);
      }
    }
    drop(o) {
      let p = -1; for (let i = 0; i < 6; i++) { const dx = o.x - PK[i][0], dy = o.y - PK[i][1]; if (dx * dx + dy * dy < PK[i][2] * PK[i][2]) p = i; }
      if (p < 0 && (o.x < -26 || o.y < -26 || o.x > W + 26 || o.y > H + 26)) p = (o.y > H / 2 ? 3 : 0) + (o.x < W / 3 ? 0 : o.x < W * 2 / 3 ? 1 : 2);
      if (p >= 0) { o.on = false; o.m = false; o.pk = p; o.at = this.t; this.pots.push(o.i); this.ev.push(['p', Math.sqrt(o.vx * o.vx + o.vy * o.vy), o.x, o.y, o.i]); }
    }
    step() {
      if (this.done) return; this.t += this.dt; const b = this.b, n = b.length; let any = false; for (const o of b) if (o.on && o.m) { this.roll(o); any = true; }
      for (let pass = 0; pass < 4; pass++) { let k = false; for (let i = 0; i < n; i++) { const p = b[i]; if (p.on) for (let j = i + 1; j < n; j++) { const q = b[j]; if (q.on && (p.m || q.m) && this.hit(p, q)) k = true; } } if (!k) break; }
      for (const o of b) if (o.on && o.m && (o.x < R || o.y < R || o.x > W - R || o.y > H - R)) { this.cushion(o); this.drop(o); }
      if (!any || this.t > 40) this.done = true;
    }
    run() { while (!this.done) this.step(); return this; }
  }

  // ---- rules ---------------------------------------------------------------
  const side = i => (i === 0 || i === LAST ? -1 : i < 5 ? 0 : 1), NAME = ['amber', 'blue'], MANY = ['ambers', 'blues'], left = (b, s) => b.reduce((n, p, i) => n + (p && side(i) === s ? 1 : 0), 0);
  const legal = (g, s, i) => i > 0 && (g.brk ? true : left(g.b, s) ? side(i) === s : i === LAST), free = (b, x, y, skip = 0) => b.every((p, i) => !p || i === skip || (p[0] - x) ** 2 + (p[1] - y) ** 2 > 4 * R * R + .3), inside = (x, y) => x >= R && x <= W - R && y >= R && y <= H - R;
  function spot(b, i, x) { for (let k = 0; k < 90; k++) for (const s of [1, -1]) { const q = x + s * k * 3; if (q > R + 2 && q < W - R - 2 && free(b, q, H / 2, i)) return [r3(q), H / 2]; } return [x, H / 2]; }
  function rack() { const b = Array(N).fill(0), r = U.rng(U.seed()), a = r.shuffle([1, 2, 3, 4]), c = r.shuffle([5, 6, 7, 8]), d = R * 1.7321 + .05; b[0] = [r3(HEAD), H / 2]; let t = 0; [[0, 0], [1, -1], [1, 1], [2, -2], [2, 0], [2, 2], [3, -1], [3, 1], [4, 0]].forEach(([x, y]) => { b[x === 2 && y === 0 ? LAST : (t++ % 2 ? c : a).pop()] = [r3(FOOT - d * 2 + x * d + r() * .04), r3(H / 2 + y * (R + .04) + (r() - .5) * .04)]; }); return b; }
  function judge(g, x) {
    const s = g.t, objs = x.pots.filter(i => i), scr = x.pots.includes(0), was = left(g.b, s), o = { foul: '', keep: false, win: false, last: false, own: objs.filter(i => side(i) === s).length };
    if (x.first < 0) o.foul = 'nothing was hit'; else if (!legal(g, s, x.first)) o.foul = x.first === LAST ? 'the black marble was hit first' : was ? `${s ? 'an amber' : 'a blue'} was hit first` : 'the black marble has to be hit first'; else if (scr) o.foul = 'the white went in';
    if (objs.includes(LAST)) { if (!was && !o.foul) o.win = true; else { o.last = true; if (!o.foul && !g.brk) o.foul = 'the black marble went in too early'; } } o.keep = !o.foul && o.own > 0; return o;
  }
  const speed = p => 40 + 1010 * Math.pow(U.clamp(p, 0, 1), 1.5), power = v => Math.pow(U.clamp((v - 40) / 1010, 0, 1), 1 / 1.5), nm = (S, i) => S.seats[i]?.n || 'Player';
  function setup(S, g, br) { Object.assign(g, { b: rack(), t: br, br, sub: 'aim', hand: 0, brk: 1, rl: 0, cb: 0, ct: S.opt.clock, am: [0, 0, 0, 0, r3(HEAD), H / 2], w: -1 }); }
  function shoot(S, m) {
    const g = S.g, [a, p, sx, sy, x, y] = m; if (g.hand && inside(x, y) && free(g.b, x, y)) g.b[0] = [r3(x), r3(y)]; let q = U.clamp(sx, -.5, .5), w = U.clamp(sy, -.5, .5); const l = Math.hypot(q, w); if (l > .5) { q *= .5 / l; w *= .5 / l; }
    g.n++; g.sh = { n: g.n, dx: r6(Math.cos(a)), dy: r6(Math.sin(a)), v: r3(speed(p)), sx: r3(q), sy: r3(w), p: r3(U.clamp(p, 0, 1)) }; g.am = [r3(a), 0, g.sh.sx, g.sh.sy, ...g.b[0]]; g.sub = 'roll'; g.hand = 0; g.msg = ''; g.rl = new Sim(g.b, g.sh).run().t + .9;
  }
  function settle(S) {
    const g = S.g, x = new Sim(g.b, g.sh).run(), s = g.t, o = judge(g, x), me = nm(S, s), you = nm(S, 1 - s); g.b = x.b.map(q => (q.on ? [r3(q.x), r3(q.y)] : 0)); g.pt[s] += o.own; g.ct = S.opt.clock; g.brk = 0; if (o.foul) g.fl[s]++; g.cb = o.keep ? g.cb + o.own : 0; g.top[s] = Math.max(g.top[s], g.cb); if (!g.b[0]) g.b[0] = spot(g.b, 0, HEAD);
    if (o.win) { g.w = s; g.sc[s]++; g.sub = 'over'; g.rl = 5; g.msg = `Black marble down. ${me} wins!`; return; } if (o.last) g.b[LAST] = spot(g.b, LAST, FOOT);
    g.sub = 'aim'; g.hand = o.foul ? 1 : 0; if (!o.keep) g.t = 1 - s; g.msg = o.foul ? `Foul: ${o.foul}. ${you} can place the white anywhere.` : o.keep && !left(g.b, s) ? `All ${MANY[s]} down. Now the black marble.` : g.cb > 1 ? `${g.cb} in a row!` : ''; g.am = [g.am[0], 0, 0, 0, ...g.b[0]];
  }

  // ---- computer player -----------------------------------------------------
  const AIM = [[4, 4], [W / 2, -3], [W - 4, 4], [4, H - 4], [W / 2, H + 3], [W - 4, H - 4]];
  const clear = (b, ax, ay, bx, by, skip) => { const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey; return b.every((p, i) => { if (!p || skip.includes(i)) return true; const q = U.clamp(((p[0] - ax) * ex + (p[1] - ay) * ey) / l2, 0, 1), dx = ax + ex * q - p[0], dy = ay + ey * q - p[1]; return dx * dx + dy * dy > 4 * R * R * .98; }); };
  function pots(g, s, hand) {
    const out = [], b = g.b; for (let k = 1; k < N; k++) if (b[k] && legal(g, s, k)) for (let p = 0; p < 6; p++) {
      const [ox, oy] = b[k], dx = AIM[p][0] - ox, dy = AIM[p][1] - oy, d = Math.hypot(dx, dy), nx = dx / d, ny = dy / d; if (p % 3 === 1 && Math.abs(ny) < .5 || !clear(b, ox, oy, AIM[p][0], AIM[p][1], [0, k])) continue; const gx = ox - nx * 2 * R, gy = oy - ny * 2 * R; if (!inside(gx, gy)) continue;
      const from = hand ? [40, 70].flatMap(q => [0, .3, -.3].map(t => { const c = Math.cos(t), z = Math.sin(t); return [gx - (nx * c - ny * z) * q, gy - (nx * z + ny * c) * q]; })).filter(([x, y]) => inside(x, y) && free(b, x, y)) : [b[0]];
      for (const [x, y] of from) { const ex = gx - x, ey = gy - y, l = Math.hypot(ex, ey), cos = l > .5 ? (ex * nx + ey * ny) / l : 1; if (cos < .28 || !clear(b, x, y, gx, gy, [0, k])) continue; out.push({ k, x, y, a: Math.atan2(ey, ex), l, d, cos, ease: cos * cos / (1 + l / 300 + d / 190) }); }
    } return out.sort((a, b) => b.ease - a.ease);
  }
  function plans(g, s, lvl) {
    const [cx, cy] = g.b[0], out = []; if (g.brk) return [{ m: [(Math.random() - .5) * .03, .92 + Math.random() * .08, 0, .1, cx, cy] }];
    for (const q of pots(g, s, g.hand).slice(0, lvl ? 6 : 2)) { const v = 1.7 * Math.sqrt(2 * MUR * GR * (q.l + 90 + q.d / (q.cos * q.cos))); for (const [f, y, o] of lvl ? [[1, 0, 0], [1, 0, .008], [1, 0, -.008], [1.4, .3, 0], [1.4, -.35, 0], [1.9, 0, 0]] : [[1.4, 0, 0]]) out.push({ m: [q.a + o, power(Math.min(900, v * f)), 0, y, q.x, q.y] }); }
    for (let i = 1; i < N; i++) if (g.b[i] && legal(g, s, i)) { const [x, y] = g.b[i]; for (const [u, z] of [[x, y], [x, y + 8], [x, y - 8], [x, 2 * R - y], [x, 2 * (H - R) - y], [2 * R - x, y], [2 * (W - R) - x, y]]) out.push({ m: [Math.atan2(z - cy, u - cx), .34 + Math.random() * .16, 0, 0, cx, cy], x: 1 }); } if (!out.length) out.push({ m: [Math.random() * 6, .4, 0, 0, cx, cy] }); return out;
  }
  function rate(g, s, q) { const [a, p, sx, sy, x, y] = q.m, b = g.b.slice(); b[0] = [x, y]; const r = new Sim(b, { dx: Math.cos(a), dy: Math.sin(a), v: speed(p), sx, sy }, .002).run(), o = judge(g, r); if (o.win) return 1000; if (o.foul) return -200 - (r.pots.length ? 5 : 0); const h = { ...g, brk: 0, b: r.b.map(q => (q.on ? [q.x, q.y] : 0)) }, next = pots(h, o.keep ? s : 1 - s, 0)[0]?.ease || 0; return o.keep ? 100 + o.own * 6 + next * 60 : -next * 50; }
  // The helper looks for the shot a strong player would choose, a few milliseconds at a time.
  function adviser(g, s) { const list = plans(g, s, 2), o = { best: null, top: -1e9, i: 0, done: false, step(ms) { const t0 = performance.now(); while (o.i < list.length) { const q = list[o.i++]; if (q.x && o.top > 90) continue; const v = g.brk ? 1 : rate(g, s, q); if (v > o.top) { o.top = v; o.best = q; } if (performance.now() - t0 > ms) break; } o.done = o.i >= list.length; return o.done; } }; return o; }
  let brain = null; const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  function bot(S, dt, budget = 6) {
    const g = S.g, key = [S.no, g.sc[0] + g.sc[1], g.n, g.t].join(), lvl = S.opt.lvl; if (brain?.key !== key) brain = { key, list: plans(g, g.t, lvl), i: 0, best: null, top: -1e9, t: 0, from: g.am[0], at: 0 }; const B = brain; B.t += dt;
    if (!B.go) {
      const t0 = performance.now(); while (B.i < B.list.length) { const q = B.list[B.i++]; if (q.x && B.top > 90) continue; const v = g.brk ? 1 : rate(g, g.t, q); if (v > B.top) { B.top = v; B.best = q; } if (performance.now() - t0 > budget) break; }
      if (B.i < B.list.length || B.t < .5) return false; const m = B.best.m.slice(), e = [.035, .012, .003][lvl], k = 1; m[0] += gauss() * e * k; m[1] = U.clamp(m[1] * (1 + gauss() * [.12, .06, .025][lvl]), .05, 1); B.go = m; B.t = 0; return false;
    }
    const m = B.go, q = U.clamp(B.t / 1.1, 0, 1), z = q * q * (3 - 2 * q), wob = Math.sin(B.t * 9) * .02 * (1 - q); if (B.t > 1.9) { brain = null; shoot(S, m); return true; }
    B.at -= dt; if (B.at > 0) return false; B.at = .07; g.am = [r3(B.from + U.angDiff(B.from, m[0]) * z + wob), r3(m[1] * U.clamp((B.t - 1.2) / .5, 0, 1)), r3(m[2] * z), r3(m[3] * z), ...(g.hand ? [r3(m[4]), r3(m[5])] : g.b[0])]; return true;
  }

  const ok = m => Array.isArray(m) && m.length === 6 && m.every(Number.isFinite); let sync = 0;
  Arcade.games.tiny = {
    id: 'tiny', title: 'Tiny Pool', min: 2, max: 2, bots: 'fill', live: false, demoN: 2, names: ['Wren', 'Fern', 'Otis', 'Hazel', 'Reed', 'Juno', 'Moss', 'Cleo'],
    how: ['Pot your four marbles, then the black one to win. The first player has the ambers, the second has the blues.', 'Drag to aim, or tap a marble to line up on it. Pull the power bar down and let go, or hold Space and release.', 'Stuck? Press Best shot and the helper studies the table, lines up the shot and marks how hard to hit it.', 'While you pull back, a ring shows where the white should come to rest, so you can plan the next shot.', 'Tap the white ball at the side to add spin: top to follow, bottom to draw back, sides to bend off the cushions.', 'If the white goes in, or you hit the wrong marble first, the other player can place it anywhere.'],
    opts: [{ k: 'goal', label: 'Race to', v: [[1, '1 round'], [2, '2 rounds'], [3, '3 rounds']], d: 2 }, { k: 'clock', label: 'Shot clock', v: [[0, 'None'], [30, '30 seconds'], [60, '60 seconds']], d: 0 }, { k: 'guide', label: 'Aiming guide', v: [[2, 'Full'], [1, 'Short'], [0, 'Off']], d: 2 }, { k: 'lvl', label: 'Bots', v: [[0, 'Easy'], [1, 'Good'], [2, 'Expert']], d: 0 }, { k: 'help', label: 'Best shot helper', v: [[1, 'On'], [0, 'Off']], d: 1 }, { k: 'cloth', label: 'Cloth', v: [[0, 'Sage'], [1, 'Slate'], [2, 'Sand']], d: 0 }],
    start(S) { const sw = S.last?.sw != null ? 1 - S.last.sw : Math.random() < .5 ? 0 : 1, g = { n: 0, sw, sc: [0, 0], pt: [0, 0], fl: [0, 0], top: [0, 0], msg: '', sh: null }; brain = null; setup(S, g, sw); return g; },
    act(S, seat, a) { const g = S.g; if (S.ph !== 'play' || seat < 0) return; if (a.t === 'shot' && seat === g.t && g.sub === 'aim' && a.n === g.n && ok(a.m) && a.m[1] > .01) shoot(S, a.m); if (a.t === 'claim' && S.seats[1 - seat]?.gone) { g.w = seat; g.sc[seat]++; g.sub = 'over'; g.left = 1; S.ph = 'end'; } },
    tick(S, dt, inp) {
      const g = S.g; if (S.ph !== 'play') return false; if (g.sub === 'roll') { if ((g.rl -= dt) > 0) return false; settle(S); return true; } if (g.sub === 'over') { if ((g.rl -= dt) > 0) return false; if (Math.max(...g.sc) >= S.opt.goal) S.ph = 'end'; else { setup(S, g, 1 - g.br); g.msg = `${nm(S, g.t)} starts.`; } return true; }
      const x = S.seats[g.t]; if (x?.bot) return bot(S, dt); if (x?.gone) return false; if (S.opt.clock) { g.ct -= dt; if (g.ct <= 0) { g.fl[g.t]++; g.cb = 0; g.msg = `Time's up. ${nm(S, 1 - g.t)} can place the white anywhere.`; g.t = 1 - g.t; g.n++; g.hand = 1; g.ct = S.opt.clock; g.am = [g.am[0], 0, 0, 0, ...g.b[0]]; return true; } }
      const m = inp?.[x?.c]; if ((sync -= dt) > 0 || m?.n !== g.n || !ok(m.m)) return false; const q = m.m.map(r3); if (!g.hand || !inside(q[4], q[5])) [q[4], q[5]] = g.b[0]; if (q.join() === g.am.join()) return false; sync = .07; g.am = q; return true;
    },
    color: i => ['#d9822b', '#2f7fb8'][i],
    result(S) { const g = S.g, w = g.w; return { win: w, title: `${nm(S, w)} wins`, text: g.left ? `${nm(S, 1 - w)} left the game.` : S.opt.goal > 1 ? `${g.sc[w]} rounds to ${g.sc[1 - w]}` : '', head: ['Player', 'Rounds', 'Potted', 'Best run', 'Fouls'], rows: [w, 1 - w].map(i => [i, nm(S, i), g.sc[i], g.pt[i], g.top[i], g.fl[i]]) }; },
  };
  return { adviser, R, W, H, N, LAST, HEAD, FOOT, PK, CUSH, SEG, BACK, DT, Sim, side, free, inside, legal, left, speed, judge, rack, NAME, MANY };
})();
