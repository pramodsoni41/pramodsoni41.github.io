// Chess rules and the computer opponent. Runs in the page and, for the computer's thinking, in a worker.
// Squares are 0x88 indexes: rank * 16 + file, a1 = 0. Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; +8 for black.
(function (root) {
  const LET = ' pnbrqk';
  const N = [31, 33, 14, 18, -31, -33, -14, -18], D = [15, 17, -15, -17], O = [16, -16, 1, -1], A = D.concat(O);
  const name = s => 'abcdefgh'[s & 15] + ((s >> 4) + 1);
  const at = n => (n.charCodeAt(1) - 49) * 16 + n.charCodeAt(0) - 97;
  // Castling rights that survive a move touching this square (1 K, 2 Q, 4 k, 8 q)
  const KEEP = Array(128).fill(15); KEEP[4] = 12; KEEP[7] = 14; KEEP[0] = 13; KEEP[116] = 3; KEEP[119] = 11; KEEP[112] = 7;

  class Chess {
    constructor() {
      this.b = Array(128).fill(0);
      [4, 2, 3, 5, 6, 3, 2, 4].forEach((p, f) => { this.b[f] = p; this.b[16 + f] = 1; this.b[96 + f] = 9; this.b[112 + f] = p + 8; });
      this.turn = 0; this.cast = 15; this.ep = -1; this.half = 0; this.k = [4, 116];
      this.log = []; this.keys = [this.key()]; this.sans = [];
    }
    key() { return this.b.filter((_, i) => !(i & 136)).join() + '|' + this.turn + this.cast + (this.epLive() ? this.ep : ''); }
    epLive() {
      if (this.ep < 0) return false;
      const back = this.turn ? 16 : -16, me = this.turn * 8 + 1;
      return [back - 1, back + 1].some(d => !((this.ep + d) & 136) && this.b[this.ep + d] === me);
    }
    hit(sq, by) {
      const b = this.b, c = by * 8, p = by ? 16 : -16;
      for (const d of [p - 1, p + 1]) if (!((sq + d) & 136) && b[sq + d] === c + 1) return true;
      for (const d of N) if (!((sq + d) & 136) && b[sq + d] === c + 2) return true;
      for (let i = 0; i < 8; i++) {
        const d = A[i]; let t = sq + d, n = 1;
        while (!(t & 136)) {
          const q = b[t];
          if (q) { if (q === c + 5 || q === c + (i < 4 ? 3 : 4) || (n === 1 && q === c + 6)) return true; break; }
          t += d; n++;
        }
      }
      return false;
    }
    check() { return this.hit(this.k[this.turn], 1 - this.turn); }
    pseudo(capsOnly) {
      const b = this.b, me = this.turn, out = [];
      const add = (f, t, c, fl) => out.push({ f, t, p: b[f], c, fl: fl || 0, pr: 0 });
      for (let s = 0; s < 120; s++) {
        if (s & 136) { s += 7; continue; }
        const q = b[s]; if (!q || q >> 3 !== me) continue;
        const y = q & 7;
        if (y === 1) {
          const u = me ? -16 : 16, last = me ? 0 : 7;
          const push = (t, c, fl) => { if (t >> 4 === last) for (const pr of [5, 2, 4, 3]) out.push({ f: s, t, p: q, c, fl: fl || 0, pr }); else add(s, t, c, fl); };
          if (!b[s + u]) { if (!capsOnly || (s + u) >> 4 === last) push(s + u, 0); if (!capsOnly && s >> 4 === (me ? 6 : 1) && !b[s + 2 * u]) add(s, s + 2 * u, 0, 1); }
          for (const d of [u - 1, u + 1]) { const t = s + d; if (t & 136) continue; if (b[t] && b[t] >> 3 !== me) push(t, b[t]); else if (t === this.ep) add(s, t, 9 - me * 8, 2); }
        } else {
          const ds = y === 2 ? N : y === 3 ? D : y === 4 ? O : A;
          for (const d of ds) { let t = s + d; while (!(t & 136)) { if (b[t]) { if (b[t] >> 3 !== me) add(s, t, b[t]); break; } if (!capsOnly) add(s, t, 0); if (y === 2 || y === 6) break; t += d; } }
          if (y === 6 && !capsOnly) {
            const r = me * 112, cr = this.cast >> (me * 2);
            if (cr & 1 && !b[r + 5] && !b[r + 6] && !this.hit(r + 4, 1 - me) && !this.hit(r + 5, 1 - me)) add(s, r + 6, 0, 4);
            if (cr & 2 && !b[r + 3] && !b[r + 2] && !b[r + 1] && !this.hit(r + 4, 1 - me) && !this.hit(r + 3, 1 - me)) add(s, r + 2, 0, 4);
          }
        }
      }
      return out;
    }
    make(m) {
      const b = this.b, me = this.turn;
      this.log.push({ m, cast: this.cast, ep: this.ep, half: this.half });
      b[m.t] = m.pr ? m.pr + me * 8 : m.p; b[m.f] = 0;
      if (m.fl === 2) b[m.t + (me ? 16 : -16)] = 0;
      if (m.fl === 4) { const r = me * 112, k = m.t > m.f; b[r + (k ? 5 : 3)] = 4 + me * 8; b[r + (k ? 7 : 0)] = 0; }
      if ((m.p & 7) === 6) this.k[me] = m.t;
      this.cast &= KEEP[m.f] & KEEP[m.t];
      this.ep = m.fl === 1 ? (m.f + m.t) / 2 : -1;
      this.half = m.c || (m.p & 7) === 1 ? 0 : this.half + 1;
      this.turn = 1 - me;
    }
    unmake() {
      const { m, cast, ep, half } = this.log.pop(), b = this.b, me = this.turn = 1 - this.turn;
      b[m.f] = m.p; b[m.t] = m.fl === 2 ? 0 : m.c;
      if (m.fl === 2) b[m.t + (me ? 16 : -16)] = m.c;
      if (m.fl === 4) { const r = me * 112, k = m.t > m.f; b[r + (k ? 7 : 0)] = 4 + me * 8; b[r + (k ? 5 : 3)] = 0; }
      if ((m.p & 7) === 6) this.k[me] = m.f;
      this.cast = cast; this.ep = ep; this.half = half;
    }
    moves(capsOnly) {
      const me = this.turn;
      return this.pseudo(capsOnly).filter(m => { this.make(m); const ok = !this.hit(this.k[me], 1 - me); this.unmake(); return ok; });
    }
    uci(m) { return name(m.f) + name(m.t) + (m.pr ? LET[m.pr] : ''); }
    san(m, all) {
      if (m.fl === 4) return m.t > m.f ? 'O-O' : 'O-O-O';
      const y = m.p & 7, to = name(m.t), x = m.c ? 'x' : '';
      if (y === 1) return (m.c ? name(m.f)[0] + 'x' : '') + to + (m.pr ? '=' + LET[m.pr].toUpperCase() : '');
      const twins = all.filter(o => o.p === m.p && o.t === m.t && o.f !== m.f);
      let dis = '';
      if (twins.length) dis = !twins.some(o => (o.f & 15) === (m.f & 15)) ? name(m.f)[0] : !twins.some(o => o.f >> 4 === m.f >> 4) ? name(m.f)[1] : name(m.f);
      return LET[y].toUpperCase() + dis + x + to;
    }
    // Play a move written like e2e4 or e7e8q. Returns the move, or null if it is not legal.
    play(u) {
      const all = this.moves(), m = all.find(o => this.uci(o) === u); if (!m) return null;
      let s = this.san(m, all); this.make(m); this.keys.push(this.key());
      if (this.check()) s += this.moves().length ? '+' : '#';
      this.sans.push(s); return m;
    }
    undo() { if (!this.sans.length) return null; const m = this.log[this.log.length - 1].m; this.unmake(); this.sans.pop(); this.keys.pop(); return m; }
    result() {
      if (!this.moves().length) return this.check() ? { win: 1 - this.turn, why: 'Checkmate' } : { win: -1, why: 'Stalemate' };
      if (this.half >= 100) return { win: -1, why: 'Fifty quiet moves' };
      const k = this.keys[this.keys.length - 1]; if (this.keys.filter(x => x === k).length >= 3) return { win: -1, why: 'Same position three times' };
      const left = []; this.b.forEach((q, i) => { if (q && (q & 7) !== 6) left.push([q & 7, ((i >> 4) + i) & 1]); });
      if (!left.length || (left.length === 1 && (left[0][0] === 2 || left[0][0] === 3)) || left.every(l => l[0] === 3 && l[1] === left[0][1])) return { win: -1, why: 'Not enough pieces to win' };
      return null;
    }
  }

  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const CENTRE = s => { const f = s & 15, r = s >> 4; return 6 - Math.abs(f - 3.5) - Math.abs(r - 3.5); };
  function evaluate(g) {
    let v = 0, heavy = 0;
    for (let s = 0; s < 120; s++) { if (s & 136) { s += 7; continue; } const y = g.b[s] & 7; if (y > 1 && y < 6) heavy += VAL[y]; }
    for (let s = 0; s < 120; s++) {
      if (s & 136) { s += 7; continue; }
      const q = g.b[s]; if (!q) continue;
      const y = q & 7, c = q >> 3, r = c ? 7 - (s >> 4) : s >> 4, f = s & 15; let e = VAL[y];
      if (y === 1) e += r * (heavy < 2600 ? 14 : 4) + (f > 1 && f < 6 ? r * 5 : 0) + (r === 1 && (f === 3 || f === 4) ? -18 : 0);
      else if (y === 2) e += CENTRE(s) * 9 - (r === 0 ? 14 : 0);
      else if (y === 3) e += CENTRE(s) * 5 - (r === 0 ? 14 : 0);
      else if (y === 4) e += r === 6 ? 22 : f === 3 || f === 4 ? 10 : 0;
      else if (y === 5) e += CENTRE(s) * 2;
      else e += heavy > 2600 ? (r === 0 ? (f === 6 || f === 2 || f === 1 ? 38 : 4) : -26 * r) : CENTRE(s) * 9;
      v += c ? -e : e;
    }
    return g.turn ? -v : v;
  }
  const rank = m => (m.c ? 1000 + VAL[m.c & 7] * 10 - VAL[m.p & 7] : 0) + (m.pr ? 800 + VAL[m.pr] : 0);
  // level 0 plays kindly, 1 sensibly, 2 as well as it can in about a second and a half
  function think(g, level) {
    const end = Date.now() + [250, 700, 1500][level], max = [1, 2, 12][level]; let nodes = 0;
    const stop = {};
    const quiet = (a, b) => {
      if (!(++nodes & 1023) && Date.now() > end) throw stop;
      const e = evaluate(g); if (e >= b) return e; if (e > a) a = e;
      for (const m of g.pseudo(true).sort((x, y) => rank(y) - rank(x))) {
        if ((m.c & 7) === 6) return 90000;
        const me = g.turn; g.make(m); let v;
        try { if (g.hit(g.k[me], 1 - me)) continue; v = -quiet(-b, -a); } finally { g.unmake(); }
        if (v >= b) return v; if (v > a) a = v;
      }
      return a;
    };
    const dive = (d, a, b, ply) => {
      if (d <= 0) return quiet(a, b);
      if (!(++nodes & 1023) && Date.now() > end) throw stop;
      if (g.half >= 100) return 0;
      let any = false; const me = g.turn;
      for (const m of g.pseudo().sort((x, y) => rank(y) - rank(x))) {
        g.make(m); let v;
        try { if (g.hit(g.k[me], 1 - me)) continue; any = true; v = -dive(d - 1 + (d === 1 && ply < 8 && g.check() ? 1 : 0), -b, -a, ply + 1); } finally { g.unmake(); }
        if (v >= b) return v; if (v > a) a = v;
      }
      return any ? a : g.check() ? -80000 + ply : 0;
    };
    let list = g.moves().map(m => ({ m, v: 0, j: Math.random() * [140, 30, 8][level] })).sort((x, y) => rank(y.m) - rank(x.m)), best = list[0];
    if (!best) return null;
    try {
      for (let d = 1; d <= max; d++) {
        for (const o of list) {
          g.make(o.m); g.keys.push(g.key());
          try { o.n = g.keys.filter(k => k === g.keys[g.keys.length - 1]).length > 2 ? 0 : -dive(d - 1, -1e6, 1e6, 1); } finally { g.unmake(); g.keys.pop(); }
          if (d === 1) o.v = o.n;
        }
        for (const o of list) o.v = o.n;
        list.sort((x, y) => y.v + y.j - x.v - x.j); best = list[0];
        if (Math.abs(best.v) > 70000) break;
      }
    } catch (e) { if (e !== stop) throw e; }
    return g.uci(best.m);
  }
  const replay = list => { const g = new Chess(); for (const u of list) if (!g.play(u)) return null; return g; };
  root.ChessCore = { Chess, think, replay, name, at, LET };
  if (typeof module !== 'undefined') module.exports = root.ChessCore;
  if (typeof document === 'undefined' && typeof importScripts === 'function')
    root.onmessage = e => root.postMessage({ id: e.data.id, move: think(replay(e.data.moves), e.data.level) });
})(typeof self !== 'undefined' ? self : globalThis);
