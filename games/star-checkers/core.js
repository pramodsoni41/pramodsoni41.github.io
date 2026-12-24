// Star checkers rules and the computer player. Runs in the page and, for thinking, in a worker.
// The board is 121 holes in cube coordinates (x + y + z = 0). Camps 0-5 are the star's points, clockwise from the bottom.
var StarCore = (() => {
  const cells = [], id = new Map(), key = (x, z) => x * 40 + z;
  for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) { const y = -x - z; if ((x >= -4 && y >= -4 && z >= -4) || (x <= 4 && y <= 4 && z <= 4)) { id.set(key(x, z), cells.length); cells.push([x, y, z]); } }
  const N = cells.length, DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  const camp = cells.map(([x, y, z]) => z > 4 ? 0 : x < -4 ? 1 : y > 4 ? 2 : z < -4 ? 3 : x > 4 ? 4 : y < -4 ? 5 : -1);
  const at = (x, z) => { const i = id.get(key(x, z)); return i === undefined || Math.abs(x) > 8 || Math.abs(z) > 8 ? -1 : i; };
  const near = cells.map(([x, , z]) => DIR.map(d => at(x + d[0], z + d[1]))), far = cells.map(([x, , z]) => DIR.map(d => at(x + 2 * d[0], z + 2 * d[1])));
  const pos = cells.map(([x, , z]) => [x + z / 2, z * Math.sqrt(3) / 2]);
  const holes = [0, 1, 2, 3, 4, 5].map(c => cells.map((_, i) => i).filter(i => camp[i] === c));
  const TIP = [[-4, 8], [-8, 4], [-4, -4], [4, -8], [8, -4], [4, 4]].map(t => at(...t)), SEATS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  const dist = (a, b) => Math.max(Math.abs(cells[a][0] - cells[b][0]), Math.abs(cells[a][1] - cells[b][1]), Math.abs(cells[a][2] - cells[b][2]));

  // Every hole a marble can finish on, with the hole it came from on the way. A turn is one step, or any chain of hops.
  // It may hop through any point of the star but only finish in the open, at home or in the goal, and never leaves the goal.
  const from = new Int16Array(N), queue = new Int16Array(N);
  function reach(b, f, home) {
    const goal = (home + 3) % 6, inGoal = camp[f] === goal, out = [], who = b[f], fits = c => inGoal ? camp[c] === goal : camp[c] < 0 || camp[c] === home || camp[c] === goal;
    from.fill(-1); from[f] = f; b[f] = -1; let h = 0, t = 0; queue[t++] = f;
    while (h < t) { const c = queue[h++]; for (let d = 0; d < 6; d++) { const m = near[c][d], j = far[c][d]; if (j >= 0 && b[m] >= 0 && b[j] < 0 && from[j] < 0) { from[j] = c; queue[t++] = j; if (fits(j)) out.push(j); } } }
    for (let d = 0; d < 6; d++) { const m = near[f][d]; if (m >= 0 && b[m] < 0 && from[m] < 0) { from[m] = f; if (fits(m)) out.push(m); } }
    b[f] = who; return out;
  }
  const PATIENCE = 30; // after this many turns, marbles an opponent has left in your goal no longer stop you finishing

  class Game {
    constructor(n) { this.n = n; this.camps = SEATS[n]; this.b = new Int8Array(N).fill(-1); this.camps.forEach((c, s) => holes[c].forEach(i => { this.b[i] = s; })); this.turn = 0; this.done = []; this.log = []; this.took = Array(n).fill(0); }
    get over() { return this.done.length >= this.n - 1; }
    dests(f) { return this.b[f] === this.turn && !this.over ? reach(this.b, f, this.camps[this.turn]) : []; }
    can(s) { return this.b.some((q, i) => q === s && reach(this.b, i, this.camps[s]).length > 0); }
    home(s) { return holes[(this.camps[s] + 3) % 6].filter(i => this.b[i] === s).length; }
    play(f, t) {
      if (!Number.isInteger(f) || !Number.isInteger(t) || f < 0 || t < 0 || f >= N || t >= N || !this.dests(f).includes(t)) return null;
      const s = this.turn, path = [t]; while (path[0] !== f) path.unshift(from[path[0]]);
      this.b[f] = -1; this.b[t] = s; this.took[s]++; const goal = holes[(this.camps[s] + 3) % 6], mine = this.home(s), won = mine === 10 || (mine > 0 && this.took[s] >= PATIENCE && goal.every(i => this.b[i] >= 0)); if (won) this.done.push(s);
      const rec = { f, t, s, path, hops: near[f].includes(t) ? 0 : path.length - 1, won }; this.log.push(rec); if (this.over) { for (let i = 0; i < this.n; i++) if (!this.done.includes(i)) this.done.push(i); return rec; }
      for (let k = 1; k <= this.n; k++) { const q = (s + k) % this.n; if (!this.done.includes(q) && this.can(q)) { this.turn = q; return rec; } }
      return rec;
    }
    get moves() { return this.log.map(l => l.f + '-' + l.t); }
  }
  function replay(n, list) { if (!SEATS[n]) return null; const g = new Game(n); for (const m of list) { const [f, t] = m.split('-').map(Number); if (!g.play(f, t)) return null; } return g; }

  // ---- the computer. It gives the same answer for the same position and seed, so every player online works out the same move
  const rng = s => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const cost = [0, 1, 2, 3, 4, 5].map(h => { const goal = (h + 3) % 6, tip = TIP[goal], a = pos[TIP[h]], L = Math.hypot(...a); return cells.map((_, i) => { const d = dist(i, tip), side = Math.abs(pos[i][0] * a[1] - pos[i][1] * a[0]) / L; return camp[i] === goal ? d : d + d * d * .035 + side * .09 + 1; }); });
  function think(g, level, seed = 1) {
    const s = g.turn, h = g.camps[s], C = cost[h], b = Int8Array.from(g.b), R = rng(seed * 7919 + g.log.length * 104729 + s), own = []; b.forEach((q, i) => { if (q === s) own.push(i); });
    const list = (o, c, home) => { const l = []; for (let k = 0; k < o.length; k++) for (const t of reach(b, o[k], home)) l.push([c[o[k]] - c[t], k, t]); return l; }, order = l => l.sort((x, y) => y[0] - x[0] || x[1] - y[1] || x[2] - y[2]);
    const after = (o, who, [, k, t], f) => { const w = o[k]; b[w] = -1; b[t] = who; o[k] = t; const v = f(); b[t] = -1; b[w] = who; o[k] = w; return v; };
    const top = l => { let m = l.length ? -99 : 0; for (const x of l) if (x[0] > m) m = x[0]; return m; };
    // Fierce also looks at what the next player does with the board it leaves
    let foe = -1; for (let k = 1; k < g.n && foe < 0; k++) if (!g.done.includes((s + k) % g.n)) foe = (s + k) % g.n; const fh = g.camps[foe], theirs = []; b.forEach((q, i) => { if (q === foe) theirs.push(i); });
    const second = () => top(list(own, C, h));
    const reply = () => { const l = order(list(theirs, cost[fh], fh)); if (!l.length) return second(); let sum = 0, w = 0; l.slice(0, 3).forEach((x, i) => { const p = [.6, .25, .15][i]; w += p; sum += p * after(theirs, foe, x, second); }); return sum / w - .5 * l[0][0]; };
    const l = order(list(own, C, h)); if (!l.length) return null; let pick = l[0], most = -1e9;
    for (const x of l.slice(0, level === 0 ? 60 : 26)) { let v = x[0] * 1.02 + R() * (level === 0 ? 3.2 : .1); if (level) v += (level === 1 ? 1 : .7) * after(own, s, x, level === 1 ? second : reply); if (v > most) { most = v; pick = x; } }
    return own[pick[1]] + '-' + pick[2];
  }
  return { N, cells, camp, pos, holes, near, SEATS, TIP, Game, replay, think };
})();
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = e => { const { id, n, moves, level, seed } = e.data, g = StarCore.replay(n, moves); self.postMessage({ id, move: g && !g.over ? StarCore.think(g, level, seed) : null }); };
if (typeof module !== 'undefined') module.exports = StarCore;
