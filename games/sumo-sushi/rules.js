// The physics and the computer player. No graphics in here, so the computer can try flicks in its head.
export const EDGE = 4.1, HUNGER = 6;
const DRAG = 8.5, SLIP = 1.8;
export const speedOf = (p, pow) => 9.8 * Math.sqrt(pow) * (p.rage ? 1.55 : 1) / Math.sqrt(p.m);
/* Advance by dt seconds. tell(event, piece, other or strength) reports hits, falls and wasabi. Returns true while anything moves. */
export function step(S, dt, tell) {
  const A = S.men.filter(p => p.in); let moving = false;
  for (const p of A) {
    const v = Math.hypot(p.vx, p.vz); if (!v) continue;
    const wet = Math.hypot(p.x - S.soy.x, p.z - S.soy.z) < .9, n = Math.max(0, v - (wet ? SLIP : DRAG) * dt) / v;
    p.vx *= n; p.vz *= n; p.x += p.vx * dt; p.z += p.vz * dt; if (n) moving = true;
  }
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
    const a = A[i], b = A[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .001, o = a.r + b.r - d; if (o <= 0) continue;
    const nx = dx / d, nz = dz / d, t = a.m + b.m; a.x -= nx * o * b.m / t; a.z -= nz * o * b.m / t; b.x += nx * o * a.m / t; b.z += nz * o * a.m / t;
    const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rel <= 0) continue;
    const k = 1.86 * rel / t; a.vx -= k * b.m * nx; a.vz -= k * b.m * nz; b.vx += k * a.m * nx; b.vz += k * a.m * nz; moving = true; tell?.('hit', a, b, rel);
  }
  for (const p of A) {
    if (Math.hypot(p.x, p.z) > EDGE) { p.in = false; tell?.('out', p); continue; }
    for (const w of S.wasabi) if (w.on && !p.rage && Math.hypot(p.x - w.x, p.z - w.z) < p.r + .16) { w.on = false; p.rage = true; tell?.('rage', p); }
  }
  return moving;
}
export const alive = (S, t) => S.men.filter(p => p.in && p.team === t);
export const doomed = S => S.men.filter(p => p.in).sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0];
export const copy = S => ({ ...S, men: S.men.map(p => ({ ...p })), wasabi: S.wasabi.map(w => ({ ...w })), soy: { ...S.soy } });
export function launch(p, ang, pow) { const v = speedOf(p, pow); p.vx = Math.cos(ang) * v; p.vz = Math.sin(ang) * v; p.rage = false; }
export function fresh() {
  const men = []; for (const team of [0, 1]) for (let kind = 0; kind < 4; kind++) {
    const s = team ? -1 : 1, x = (-1.8 + kind * 1.2) * s; men.push({ id: men.length, team, kind, x, z: s * (2.65 - Math.abs(x) * .22), vx: 0, vz: 0, in: true, rage: false });
  }
  const S = { men, soy: { x: 0, z: 0 }, wasabi: [], flicks: 0, turn: 0 }, a = Math.random() < .5 ? 1 : -1;
  S.soy = { x: a * (1.5 + Math.random() * .6), z: (Math.random() - .5) * .8 }; sprout(S); return S;
}
export function sprout(S) {
  S.wasabi = []; for (let k = 0; k < 200 && S.wasabi.length < 2; k++) {
    const a = Math.random() * 6.283, r = .4 + Math.random() * 2.6, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (S.men.every(p => !p.in || Math.hypot(p.x - x, p.z - z) > 1) && Math.hypot(S.soy.x - x, S.soy.z - z) > 1.3 && S.wasabi.every(w => Math.hypot(w.x - x, w.z - z) > 1.4)) S.wasabi.push({ x, z, on: true });
  }
}
function judge(S, t) {
  let v = 0; const mine = alive(S, t).length, theirs = alive(S, 1 - t).length;
  if (!mine) return -200; if (!theirs) return 200;
  for (const p of S.men) { const s = p.team === t ? 1 : -1; v += p.in ? s * (10 - .55 * Math.hypot(p.x, p.z) + (p.rage ? 1.2 : 0)) : 0; }
  const left = HUNGER - (S.flicks + 1) % HUNGER; const d = doomed(S); if (left === HUNGER) v += d.team === t ? -9 : 9; else if (left <= 2) v += d.team === t ? -2 : 2;
  return v;
}
/* level 0 easy, 1 normal, 2 hard */
export function think(S, t, level) {
  const list = []; for (const p of alive(S, t)) {
    for (const q of alive(S, 1 - t)) for (const da of [-.12, -.05, 0, .05, .12]) for (const pow of [.5, .75, 1]) list.push([p.id, Math.atan2(q.z - p.z, q.x - p.x) + da, pow]);
    list.push([p.id, Math.atan2(-p.z, -p.x), .35]); for (const w of S.wasabi) if (w.on) list.push([p.id, Math.atan2(w.z - p.z, w.x - p.x), .5]);
  }
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  let best = null, top = -1e9;
  for (const [id, a, pow] of list.slice(0, [7, 26, 400][level])) {
    const C = copy(S); launch(C.men[id], a, pow); for (let i = 0; i < 400 && step(C, 1 / 75); i++);
    const v = judge(C, t); if (v > top) { top = v; best = { id, a, pow }; }
  }
  const slip = [.16, .075, .01][level] * (Math.random() + Math.random() - 1) * 1.6; best.a += slip; best.pow = Math.min(1, best.pow * (1 + slip)); return best;
}
