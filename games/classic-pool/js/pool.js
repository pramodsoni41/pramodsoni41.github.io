'use strict';
// Eight-ball: ball physics, rules and the computer player. One unit is 5 mm, so the bed is a real nine-foot table.
const Pool = (() => {
  const R = 5.715, W = 508, H = 254, GR = 1962, DT = .001, HEAD = W / 4, FOOT = W * .75;
  const MUS = .2, MUR = .0105, SPIN = 22, BACK = 10, JC = 16.6, JS = 13;
  // Pocket mouths, and the circle in which a ball drops.
  const PK = [[-5.5, -5.5, 12.6], [W / 2, -14, 12.4], [W + 5.5, -5.5, 12.6], [-5.5, H + 5.5, 12.6], [W / 2, H + 14, 12.4], [W + 5.5, H + 5.5, 12.6]];
  // Each cushion runs from jaw to jaw: [back, nose, nose, back]. Corner faces are cut at 142 degrees, side faces at 104.
  const fc = 12.8, fs = 2.49, CUSH = [];
  for (const [y, o] of [[0, -BACK], [H, H + BACK]]) CUSH.push([[JC - fc, o], [JC, y], [W / 2 - JS, y], [W / 2 - JS + fs, o]], [[W / 2 + JS - fs, o], [W / 2 + JS, y], [W - JC, y], [W - JC + fc, o]]);
  for (const [x, o] of [[0, -BACK], [W, W + BACK]]) CUSH.push([[o, JC - fc], [x, JC], [x, H - JC], [o, H - JC + fc]]);
  const SEG = CUSH.flatMap(c => [0, 1, 2].map(i => [c[i][0], c[i][1], c[i + 1][0], c[i + 1][1]]));
  const r3 = v => Math.round(v * 1000) / 1000, r6 = v => Math.round(v * 1e6) / 1e6;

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
      a.x -= a.vx * t; a.y -= a.vy * t; b.x -= b.vx * t; b.y -= b.vy * t; px = b.x - a.x; py = b.y - a.y; const d = Math.sqrt(px * px + py * py), nx = px / d, ny = py / d, vn = rx * nx + ry * ny, J = vn * .975;
      // Rubbing between the balls throws the object ball and passes on spin.
      const tx = -ny, ty = nx, st = rx * tx + ry * ty + R * (a.wz + b.wz), sz = R * ((a.wx + b.wx) * ny - (a.wy + b.wy) * nx), s = Math.sqrt(st * st + sz * sz);
      a.vx -= J * nx; a.vy -= J * ny; b.vx += J * nx; b.vy += J * ny;
      if (s > 1e-6) { const mu = .012 + .1 / (1 + s * .0065), f = Math.min(mu * J, s / 7), ft = f * st / s, fz = f * sz / s, k = 2.5 / R; a.vx -= ft * tx; a.vy -= ft * ty; b.vx += ft * tx; b.vy += ft * ty; for (const o of [a, b]) { o.wz -= k * ft; o.wx -= k * fz * ny; o.wy += k * fz * nx; } }
      a.x += a.vx * t; a.y += a.vy * t; b.x += b.vx * t; b.y += b.vy * t; a.m = b.m = true;
      if (this.first < 0 && (a.i === 0 || b.i === 0)) this.first = a.i + b.i; if (vn > 4) this.ev.push(['b', vn, (a.x + b.x) / 2, (a.y + b.y) / 2]); return true;
    }
    cushion(o) {
      for (const g of SEG) {
        const ex = g[2] - g[0], ey = g[3] - g[1]; let q = ((o.x - g[0]) * ex + (o.y - g[1]) * ey) / (ex * ex + ey * ey); q = q < 0 ? 0 : q > 1 ? 1 : q;
        const px = g[0] + ex * q - o.x, py = g[1] + ey * q - o.y, d2 = px * px + py * py; if (d2 >= R * R || d2 < 1e-9) continue; const d = Math.sqrt(d2), nx = px / d, ny = py / d, vn = o.vx * nx + o.vy * ny; o.x -= nx * (R - d); o.y -= ny * (R - d); if (vn <= 0) continue;
        // The nose sits above the middle of the ball, so it presses down a little and grips the spin.
        const c = .963, s = .27, e = .9 - .2 * Math.min(1, vn / 900), JN = (1 + e) * c * vn, cx = c * nx, cy = c * ny, vx = o.vx + R * (o.wy * s - o.wz * cy), vy = o.vy + R * (o.wz * cx - o.wx * s), vz = R * (o.wx * cy - o.wy * cx), k = vx * cx + vy * cy + vz * s, tx = vx - k * cx, ty = vy - k * cy, tz = vz - k * s, m = Math.sqrt(tx * tx + ty * ty + tz * tz), f = m > 1e-6 ? -Math.min(.17 * JN, m * 2 / 7) / m : 0, fx = tx * f, fy = ty * f, fz = tz * f, w = 2.5 / R;
        o.vx += fx - JN * cx; o.vy += fy - JN * cy; o.wx += w * (cy * fz - s * fy); o.wy += w * (s * fx - cx * fz); o.wz += w * (cx * fy - cy * fx); if (o.vx * nx + o.vy * ny > 0) { const z = o.vx * nx + o.vy * ny; o.vx -= z * nx; o.vy -= z * ny; }
        if (o.i) this.rails.add(o.i); if (this.first >= 0) this.rail = true; if (vn > 8) this.ev.push(['c', vn, o.x, o.y]);
      }
    }
    drop(o) {
      let p = -1; for (let i = 0; i < 6; i++) { const dx = o.x - PK[i][0], dy = o.y - PK[i][1]; if (dx * dx + dy * dy < PK[i][2] * PK[i][2]) p = i; }
      if (p < 0 && (o.x < -14 || o.y < -14 || o.x > W + 14 || o.y > H + 14)) p = (o.y > H / 2 ? 3 : 0) + (o.x < W / 3 ? 0 : o.x < W * 2 / 3 ? 1 : 2);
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

  // ---- table and rules ---------------------------------------------------
  const kind = i => (i === 0 || i === 8 ? 0 : i < 8 ? 1 : 2), NAME = ['', 'solids', 'stripes'];
  const free = (b, x, y, skip = 0) => b.every((p, i) => !p || i === skip || (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y) > 4 * R * R + .2);
  const inside = (x, y, hand) => x >= R && x <= (hand === 2 ? HEAD : W - R) && y >= R && y <= H - R;
  function spot(b, i, x) { for (let k = 0; k < 90; k++) for (const s of [1, -1]) { const q = x + s * k * 3; if (q > R + 2 && q < W - R - 2 && free(b, q, H / 2, i)) return [r3(q), H / 2]; } return [x, H / 2]; }
  function rack() {
    const b = Array(16).fill(0), r = U.rng(U.seed()); let s = r.shuffle([1, 2, 3, 4, 5, 6, 7]), t = r.shuffle([9, 10, 11, 12, 13, 14, 15]), rest = r.shuffle([...s.slice(1), ...t.slice(1)]); const o = r() < .5 ? [s[0], t[0]] : [t[0], s[0]], order = []; for (let i = 0; i < 15; i++) order.push(i === 4 ? 8 : i === 10 ? o[0] : i === 14 ? o[1] : rest.pop());
    let k = 0; for (let c = 0; c < 5; c++) for (let j = 0; j <= c; j++) b[order[k++]] = [r3(FOOT + c * (R * 1.7321 + .02) + r() * .03), r3(H / 2 + (j - c / 2) * (2 * R + .035) + (r() - .5) * .03)]; b[0] = [HEAD, H / 2]; return b;
  }
  const left = (b, k) => b.reduce((n, p, i) => n + (p && kind(i) === k ? 1 : 0), 0), on8 = (g, s) => !!g.gr[s] && !left(g.b, g.gr[s]);
  const legal = (g, s, i) => (i === 0 ? false : g.brk ? true : on8(g, s) ? i === 8 : g.gr[s] ? kind(i) === g.gr[s] : i !== 8);
  // What a finished shot means under the rules.
  function judge(g, r) {
    const s = g.t, scr = r.pots.includes(0), objs = r.pots.filter(i => i), o = { foul: '', keep: false, hand: 0, win: 0, set: 0, own: 0, rerack: false };
    if (g.brk) { if (scr) { o.foul = 'the cue ball went in'; o.hand = 2; } else if (!objs.length && r.rails.size < 4) o.rerack = true; o.own = objs.length; o.keep = !o.foul && objs.length > 0; return o; }
    if (r.first < 0) o.foul = 'no ball was hit'; else if (!legal(g, s, r.first)) o.foul = r.first === 8 ? 'the eight was hit first' : on8(g, s) ? 'the eight must be hit first' : `${NAME[3 - g.gr[s]]} were hit first`; else if (scr) o.foul = 'the cue ball went in'; else if (!objs.length && !r.rail) o.foul = 'no ball reached a cushion';
    if (scr && !o.foul) o.foul = 'the cue ball went in'; if (o.foul) o.hand = 1; if (objs.includes(8)) { o.win = on8(g, s) && !o.foul ? 1 : -1; return o; }
    if (!g.gr[s] && !o.foul) { const a = objs.filter(i => kind(i) === 1).length, z = objs.length - a; if (a && !z) o.set = 1; if (z && !a) o.set = 2; } const mine = o.set || g.gr[s]; o.own = objs.filter(i => !mine || kind(i) === mine).length; o.keep = !o.foul && o.own > 0; return o;
  }
  const speed = p => 40 + 1660 * Math.pow(U.clamp(p, 0, 1), 1.7), power = v => Math.pow(U.clamp((v - 40) / 1660, 0, 1), 1 / 1.7);
  const nm = (S, i) => S.seats[i]?.n || 'Player';

  function frame(S, g, br) { Object.assign(g, { b: rack(), t: br, br, gr: [0, 0], sub: 'aim', hand: 2, brk: 1, rl: 0, ct: S.opt.clock, am: [0, 0, 0, 0, HEAD, H / 2], w: -1 }); }
  function shoot(S, m) {
    const g = S.g, [a, p, sx, sy, x, y] = m; if (g.hand && inside(x, y, g.hand) && free(g.b, x, y)) g.b[0] = [r3(x), r3(y)]; let q = U.clamp(sx, -.5, .5), w = U.clamp(sy, -.5, .5); const l = Math.hypot(q, w); if (l > .5) { q *= .5 / l; w *= .5 / l; }
    g.n++; g.sh = { n: g.n, dx: r6(Math.cos(a)), dy: r6(Math.sin(a)), v: r3(speed(p)), sx: r3(q), sy: r3(w), p: r3(U.clamp(p, 0, 1)) }; g.am = [r3(a), 0, g.sh.sx, g.sh.sy, ...g.b[0]]; g.sub = 'roll'; g.hand = 0; g.msg = ''; g.rl = new Sim(g.b, g.sh).run().t + .75;
  }
  function settle(S) {
    const g = S.g, r = new Sim(g.b, g.sh).run(), s = g.t, o = judge(g, r), me = nm(S, s), you = nm(S, 1 - s), was = g.gr[s]; g.b = r.b.map(q => (q.on ? [r3(q.x), r3(q.y)] : 0)); g.pt[s] += o.own; g.ct = S.opt.clock; if (o.foul) g.fl[s]++;
    if (o.win) { const w = o.win > 0 ? s : 1 - s; g.w = w; g.sc[w]++; g.sub = 'over'; g.rl = 4.5; g.msg = o.win > 0 ? `${me} pots the eight and wins the frame!` : `${me} potted the eight ${o.foul ? 'on a foul' : 'too early'}. ${you} wins the frame.`; if (!g.b[0]) g.b[0] = spot(g.b, 0, HEAD); return; }
    if (o.rerack) { frame(S, g, 1 - s); g.msg = `Weak break. ${you} breaks instead.`; return; }
    if (g.brk && !g.b[8]) g.b[8] = spot(g.b, 8, FOOT); if (!g.b[0]) g.b[0] = spot(g.b, 0, HEAD); if (o.set) { g.gr[s] = o.set; g.gr[1 - s] = 3 - o.set; } g.brk = 0; g.sub = 'aim'; g.hand = o.hand; if (!o.keep) g.t = 1 - s;
    g.msg = o.foul ? `Foul: ${o.foul}. ${you} has ball in hand${o.hand === 2 ? ' behind the line' : ''}.` : o.set ? `${me} has ${NAME[o.set]}.` : o.keep && on8(g, s) && !left(g.b, was) ? `${me} is on the eight.` : ''; g.am = [g.am[0], 0, 0, 0, ...g.b[0]];
  }

  // ---- computer player ---------------------------------------------------
  const AIM = [[3, 3], [W / 2, -2], [W - 3, 3], [3, H - 3], [W / 2, H + 2], [W - 3, H - 3]];
  const clear = (b, ax, ay, bx, by, skip) => { const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey; return b.every((p, i) => { if (!p || skip.includes(i)) return true; const q = U.clamp(((p[0] - ax) * ex + (p[1] - ay) * ey) / l2, 0, 1), dx = ax + ex * q - p[0], dy = ay + ey * q - p[1]; return dx * dx + dy * dy > 4 * R * R * .98; }); };
  function pots(g, s, hand) {
    const out = [], b = g.b; for (let k = 1; k < 16; k++) if (b[k] && legal(g, s, k)) for (let p = 0; p < 6; p++) {
      const [ox, oy] = b[k], dx = AIM[p][0] - ox, dy = AIM[p][1] - oy, d = Math.hypot(dx, dy), nx = dx / d, ny = dy / d; if (p % 3 === 1 && Math.abs(ny) < .5 || !clear(b, ox, oy, AIM[p][0], AIM[p][1], [0, k])) continue; const gx = ox - nx * 2 * R, gy = oy - ny * 2 * R; if (!inside(gx, gy, 1)) continue;
      const from = []; if (hand) for (const q of [55, 90]) for (const t of [0, .3, -.3]) { const c = Math.cos(t), z = Math.sin(t), x = gx - (nx * c - ny * z) * q, y = gy - (nx * z + ny * c) * q; if (inside(x, y, hand) && free(b, x, y)) from.push([x, y]); } if (!hand) from.push(b[0]);
      for (const [x, y] of from) { const ex = gx - x, ey = gy - y, l = Math.hypot(ex, ey), cos = l > .5 ? (ex * nx + ey * ny) / l : 1; if (cos < .28 || !clear(b, x, y, gx, gy, [0, k])) continue; out.push({ k, p, x, y, a: Math.atan2(ey, ex), l, d, cos, ease: cos * cos * (p % 3 === 1 ? .55 + .45 * Math.abs(ny) : 1) / (1 + l / 420 + d / 260) }); }
    }
    return out.sort((a, b) => b.ease - a.ease);
  }
  function plans(g, s, lvl) {
    const [cx, cy] = g.b[0], out = []; if (g.brk) { const y = H / 2 + (Math.random() - .5) * 60, t = Math.atan2(H / 2 - y, FOOT - HEAD + 8); return [{ m: [t, .93 + Math.random() * .07, 0, .1, HEAD - 8, y] }]; }
    for (const q of pots(g, s, g.hand).slice(0, lvl ? 6 : 2)) { const v = 1.75 * Math.sqrt(2 * MUR * GR * (q.l + 130 + q.d / (q.cos * q.cos))), w = .0035 * (1 + 40 / q.l); for (const [f, y, o] of lvl ? [[1, 0, 0], [1, 0, w], [1, 0, -w], [1.5, .3, 0], [1.4, -.35, 0], [2.1, 0, 0]] : [[1.4, 0, 0]]) out.push({ m: [q.a + o, power(Math.min(1300, v * f)), 0, y, q.x, q.y] }); }
    // With nothing on, look for a legal contact, straight or off a cushion.
    for (let i = 1; i < 16; i++) if (g.b[i] && legal(g, s, i)) { const [x, y] = g.b[i]; for (const [u, z] of [[x, y], [x, y + 5], [x, y - 5], [x, 2 * R - y], [x, 2 * (H - R) - y], [2 * R - x, y], [2 * (W - R) - x, y]]) out.push({ m: [Math.atan2(z - cy, u - cx), .34 + Math.random() * .16, 0, 0, cx, cy], x: 1 }); } if (!out.length) out.push({ m: [Math.random() * 6, .4, 0, 0, cx, cy] }); return out;
  }
  function rate(g, s, q) {
    const [a, p, sx, sy, x, y] = q.m, b = g.b.slice(); b[0] = [x, y]; const r = new Sim(b, { dx: Math.cos(a), dy: Math.sin(a), v: speed(p), sx, sy }, .002).run(), o = judge(g, r); if (o.win) return o.win * 1000; if (o.foul) return -200 - (r.pots.length ? 5 : 0);
    const h = { ...g, brk: 0, gr: o.set ? (s ? [3 - o.set, o.set] : [o.set, 3 - o.set]) : g.gr, b: r.b.map(q => (q.on ? [q.x, q.y] : 0)) }, next = pots(h, o.keep ? s : 1 - s, 0)[0]?.ease || 0; return o.keep ? 100 + o.own * 6 + next * 60 : -next * 50;
  }
  let brain = null; const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
  function bot(S, dt, budget = 6) {
    const g = S.g, key = [S.no, g.sc[0] + g.sc[1], g.n, g.t].join(), lvl = S.opt.lvl; if (brain?.key !== key) brain = { key, list: plans(g, g.t, lvl), i: 0, best: null, top: -1e9, t: 0, from: g.am[0], at: 0 }; const B = brain; B.t += dt;
    if (!B.go) {
      const t0 = performance.now(); while (B.i < B.list.length) { const q = B.list[B.i++]; if (q.x && B.top > 90) continue; const v = g.brk ? 1 : rate(g, g.t, q); if (v > B.top) { B.top = v; B.best = q; } if (performance.now() - t0 > budget) break; }
      if (B.i < B.list.length || B.t < .5) return false; const m = B.best.m.slice(), e = [.02, .0065, .0014][lvl], k = g.brk ? .3 : 1; m[0] += gauss() * e * k; m[1] = U.clamp(m[1] * (1 + gauss() * [.12, .06, .025][lvl]), .05, 1); B.go = m; B.t = 0; return false;
    }
    const m = B.go, q = U.clamp(B.t / 1.1, 0, 1), z = q * q * (3 - 2 * q), wob = Math.sin(B.t * 9) * .02 * (1 - q); if (B.t > 1.9) { brain = null; shoot(S, m); return true; }
    B.at -= dt; if (B.at > 0) return false; B.at = .07; g.am = [r3(B.from + U.angDiff(B.from, m[0]) * z + wob), r3(m[1] * U.clamp((B.t - 1.2) / .5, 0, 1)), r3(m[2] * z), r3(m[3] * z), ...(g.hand ? [r3(m[4]), r3(m[5])] : g.b[0])]; return true;
  }

  const ok = m => Array.isArray(m) && m.length === 6 && m.every(Number.isFinite); let sync = 0;
  Arcade.games.pool = {
    id: 'pool', title: 'Classic Pool', min: 2, max: 2, bots: 'fill', live: false, demoN: 2, names: ['Rocket', 'Duke', 'Minnie', 'Lefty', 'Chalky', 'Ronnie', 'Jo', 'Slate'],
    how: ['Drag left or right to aim, or tap a ball to line up on it. Arrow keys make small changes.', 'Pull the power bar down and let go to shoot, or hold Space and release.', 'Tap the white ball at the side to add spin: top to follow, bottom to draw back, sides to bend off cushions.', 'Pot all your solids or stripes, then the eight. Potting the eight early loses the frame.', 'It is a foul if you pot the cue ball, hit the wrong ball first, or nothing reaches a cushion. The other player then places the cue ball anywhere.'],
    opts: [{ k: 'goal', label: 'Race to', v: [[1, '1 frame'], [2, '2 frames'], [3, '3 frames'], [5, '5 frames']], d: 1 }, { k: 'clock', label: 'Shot clock', v: [[0, 'None'], [30, '30 seconds'], [60, '60 seconds']], d: 0 }, { k: 'guide', label: 'Aiming guide', v: [[2, 'Full'], [1, 'Short'], [0, 'Off']], d: 2 }, { k: 'lvl', label: 'Bots', v: [[0, 'Easy'], [1, 'Good'], [2, 'Expert']], d: 1 }, { k: 'cloth', label: 'Cloth', v: [[0, 'Green'], [1, 'Blue'], [2, 'Burgundy']], d: 0 }],
    start(S) { const sw = S.last?.sw != null ? 1 - S.last.sw : Math.random() < .5 ? 0 : 1, g = { n: 0, sw, sc: [0, 0], pt: [0, 0], fl: [0, 0], msg: '', sh: null }; brain = null; frame(S, g, sw); return g; },
    act(S, seat, a) {
      const g = S.g; if (S.ph !== 'play' || seat < 0) return; if (a.t === 'shot' && seat === g.t && g.sub === 'aim' && a.n === g.n && ok(a.m) && a.m[1] > .01) shoot(S, a.m);
      if (a.t === 'claim' && S.seats[1 - seat]?.gone) { g.w = seat; g.sc[seat]++; g.sub = 'over'; g.left = 1; S.ph = 'end'; }
    },
    tick(S, dt, inp) {
      const g = S.g; if (S.ph !== 'play') return false; if (g.sub === 'roll') { if ((g.rl -= dt) > 0) return false; settle(S); return true; }
      if (g.sub === 'over') { if ((g.rl -= dt) > 0) return false; if (Math.max(...g.sc) >= S.opt.goal) S.ph = 'end'; else { frame(S, g, 1 - g.br); g.msg = `${nm(S, g.t)} breaks.`; } return true; }
      const x = S.seats[g.t]; if (x?.bot) return bot(S, dt); if (x?.gone) return false;
      if (S.opt.clock) { g.ct -= dt; if (g.ct <= 0) { g.fl[g.t]++; g.msg = `${nm(S, g.t)} ran out of time. ${nm(S, 1 - g.t)} has ball in hand.`; g.t = 1 - g.t; g.n++; g.hand = g.brk ? 2 : 1; g.ct = S.opt.clock; g.am = [g.am[0], 0, 0, 0, ...g.b[0]]; return true; } }
      const m = inp?.[x?.c]; if ((sync -= dt) > 0 || m?.n !== g.n || !ok(m.m)) return false; const q = m.m.map(r3); if (!g.hand || !inside(q[4], q[5], g.hand)) [q[4], q[5]] = g.b[0]; if (q.join() === g.am.join()) return false; sync = .07; g.am = q; return true;
    },
    color: i => ['#e8b84a', '#5fa8d8'][i],
    result(S) { const g = S.g, w = g.w; return { win: w, title: `${nm(S, w)} wins`, text: g.left ? `${nm(S, 1 - w)} left the game.` : S.opt.goal > 1 ? `${g.sc[w]} frames to ${g.sc[1 - w]}` : '', head: ['Player', 'Frames', 'Potted', 'Fouls'], rows: [w, 1 - w].map(i => [i, nm(S, i), g.sc[i], g.pt[i], g.fl[i]]) }; },
  };
  return { R, W, H, HEAD, FOOT, PK, CUSH, SEG, BACK, DT, Sim, kind, free, inside, legal, on8, left, speed, power, judge, rack, bot, NAME };
})();
