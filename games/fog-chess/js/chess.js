'use strict';
// Fog Chess: normal chess moves, but you only see squares your pieces can move to. Capture the king to win.
{
  const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
  const VAL = { p: 1, n: 3, b: 3.2, r: 5, q: 9, k: 1000 };
  const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const side = p => (p === '.' || !p ? null : p === p.toUpperCase() ? 'w' : 'b');
  const sq = i => 'abcdefgh'[i % 8] + (8 - (i >> 3));
  const un = s => 'abcdefgh'.indexOf(s[0]) + (8 - +s[1]) * 8;
  const DIRS = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
  DIRS.q = DIRS.k = [...DIRS.b, ...DIRS.r];

  function moves(g, s, only = -1) {
    const out = [], b = g.b;
    for (let i = 0; i < 64; i++) {
      if (side(b[i]) !== s || (only >= 0 && only !== i)) continue;
      const x = i % 8, y = i >> 3, p = b[i].toLowerCase();
      const add = (nx, ny) => out.push([i, ny * 8 + nx]);
      if (p === 'p') {
        const d = s === 'w' ? -1 : 1, ny = y + d;
        if (ny < 0 || ny > 7) continue;
        if (b[ny * 8 + x] === '.') { add(x, ny); if (y === (s === 'w' ? 6 : 1) && b[(y + 2 * d) * 8 + x] === '.') add(x, y + 2 * d); }
        for (const nx of [x - 1, x + 1]) if (nx >= 0 && nx < 8) { const t = ny * 8 + nx; if ((side(b[t]) && side(b[t]) !== s) || t === g.ep) add(nx, ny); }
        continue;
      }
      for (const [dx, dy] of DIRS[p]) for (let n = 1; n < (p === 'n' || p === 'k' ? 2 : 8); n++) {
        const nx = x + dx * n, ny = y + dy * n; if (nx < 0 || ny < 0 || nx > 7 || ny > 7) break;
        const o = side(b[ny * 8 + nx]); if (o === s) break; add(nx, ny); if (o) break;
      }
      if (p === 'k') {
        const [K, Q] = s === 'w' ? 'KQ' : 'kq';
        if (g.cr.includes(K) && b[i + 1] === '.' && b[i + 2] === '.') add(x + 2, y);
        if (g.cr.includes(Q) && b[i - 1] === '.' && b[i - 2] === '.' && b[i - 3] === '.') add(x - 2, y);
      }
    }
    return out;
  }
  function sees(g, s) { const v = new Set(); for (let i = 0; i < 64; i++) if (side(g.b[i]) === s) v.add(i); for (const [f, t] of moves(g, s)) { v.add(t); if (t === g.ep && g.b[f].toLowerCase() === 'p' && f % 8 !== t % 8) v.add((f >> 3) * 8 + t % 8); } return v; }
  function play(g, f, t, promo = 'q') {
    const b = g.b.split(''), p = b[f], s = side(p), low = p.toLowerCase(); let cap = b[t], ep = -1;
    b[t] = p; b[f] = '.';
    if (low === 'p') {
      if (t === g.ep && f % 8 !== t % 8) { const c = (f >> 3) * 8 + t % 8; cap = b[c]; b[c] = '.'; }
      if (Math.abs(t - f) === 16) ep = (t + f) / 2;
      if (t < 8 || t > 55) b[t] = s === 'w' ? promo.toUpperCase() : promo;
    }
    if (low === 'k' && Math.abs(t - f) === 2) { const r = t > f ? f + 3 : f - 4; b[(t + f) / 2] = b[r]; b[r] = '.'; }
    let cr = g.cr; if (low === 'k') cr = cr.replace(s === 'w' ? /[KQ]/g : /[kq]/g, '');
    for (const [i, c] of [[0, 'q'], [7, 'k'], [56, 'Q'], [63, 'K']]) if (f === i || t === i) cr = cr.replace(c, '');
    return { b: b.join(''), t: s === 'w' ? 'b' : 'w', cr, ep, hm: low === 'p' || cap !== '.' ? 0 : g.hm + 1, cap };
  }
  const fresh = () => ({ b: START, t: 'w', cr: 'KQkq', ep: -1, hm: 0 });
  const seatOf = (g, s) => (s === 'w' ? g.sw : 1 - g.sw), sideOf = (g, seat) => (seat === g.sw ? 'w' : seat === 1 - g.sw ? 'b' : null);

  // The bot sees only what a player in its seat would see.
  function botMove(g) {
    const s = g.t, foe = s === 'w' ? 'b' : 'w', v = sees(g, s), blind = { ...g, b: [...g.b].map((p, i) => (v.has(i) ? p : '.')).join('') };
    const hit = (pos, by) => { const m = new Map(); for (const [f, t] of moves(pos, by)) { const w = VAL[pos.b[f].toLowerCase()]; if (!m.has(t) || m.get(t) > w) m.set(t, w); } return m; };
    let best = null, top = -1e9;
    for (const [f, t] of moves(g, s)) {
      const p = g.b[f].toLowerCase(), n = play(blind, f, t); let sc = Math.random() * .5;
      if (n.cap !== '.') sc += VAL[n.cap.toLowerCase()] * 1.05;
      const threat = hit(n, foe); let worst = 0;
      const guard = hit({ ...n, b: [...n.b].map((q, i) => (threat.has(i) && side(q) === s ? q.toLowerCase() === q ? 'P' : 'p' : q)).join('') }, s);
      for (const [q, w] of threat) if (side(n.b[q]) === s) { const val = VAL[n.b[q].toLowerCase()]; worst = Math.max(worst, guard.has(q) ? Math.max(0, val - w) : val); }
      sc -= worst * .95;
      if (p === 'p') { sc += .12 + (t < 8 || t > 55 ? 8 : 0); if ([27, 28, 35, 36].includes(t)) sc += .5; }
      if ('nb'.includes(p) && (f >> 3) === (s === 'w' ? 7 : 0)) sc += .55;
      if (p === 'k') sc += Math.abs(t - f) === 2 ? 1 : -.6;
      if (p === 'q' && g.h.length < 60) sc -= .35;
      sc += Math.min(.8, moves(n, s).length * .015);
      if (sc > top) { top = sc; best = [f, t]; }
    }
    return best;
  }
  function finish(S, w, why) { S.g.over = { w, why }; S.ph = 'end'; }
  function doMove(S, f, t, promo) {
    const g = S.g, n = play(g, f, t, promo);
    g.h += (g.h ? ' ' : '') + sq(f) + sq(t) + (promo && g.b[f].toLowerCase() === 'p' && (t < 8 || t > 55) ? promo : '');
    const mover = g.t; Object.assign(g, { b: n.b, t: n.t, cr: n.cr, ep: n.ep, hm: n.hm, cap: n.cap === '.' ? '' : n.cap, dr: -1 });
    if (n.cap.toLowerCase() === 'k') finish(S, mover, 'captured the king');
    else if (n.hm >= 100) finish(S, 'd', '50 moves without a capture or pawn move');
    else if (g.h.length > 2000) finish(S, 'd', 'the game reached 400 moves');
    else if (!moves(g, g.t).length) finish(S, 'd', 'there were no moves left');
    brain = 0;
  }
  let brain = 0, cur = null;

  // ---- drawing -----------------------------------------------------------
  const SHAPE = {
    p: '<circle cx="22.5" cy="14.5" r="6"/><path d="M16 35c0-7 4-9 4-15h5c0 6 4 8 4 15z"/>',
    r: '<path d="M12 9h5.5v4h2.500V9h5v4h2.500V9H33v9l-3.500 3v14h-14V21L12 18z"/>',
    n: '<path d="M14 35c0-8 7-10 8-16l-7 4-4.500-4 7.500-9.500L19 5l4.500 3.500C33 10 36 19 34 35z"/><circle class="eye" cx="20.500" cy="13.500" r="1.300"/>',
    b: '<circle cx="22.5" cy="7.500" r="2.600"/><path d="M22.500 10.500c6 4 8.500 9 8.500 13 0 4-3 6-4.500 7.500v4h-8v-4C17 29.500 14 27.500 14 23.500c0-4 2.500-9 8.500-13z"/><path class="cut" d="M22.500 17v8M18.500 21h8"/>',
    q: '<path d="M14 35L8.500 15l7.500 7 2-12 4.500 10L27 10l2 12 7.500-7L31 35z"/><circle cx="8.500" cy="13.500" r="2.200"/><circle cx="18" cy="8.500" r="2.200"/><circle cx="27" cy="8.500" r="2.200"/><circle cx="36.500" cy="13.500" r="2.200"/>',
    k: '<path d="M21 3.500h3v3h3v3h-3v4h-3v-4h-3v-3h3z"/><path d="M22.500 15c8-5 15.500 1 11.500 9.500-1.500 4-3.500 6.500-3.500 10.500h-16c0-4-2-6.500-3.500-10.500C7 16 14.500 10 22.500 15z"/>',
  };
  const pic = p => `<svg viewBox="0 0 45 45" class="pc ${side(p)}" aria-hidden="true">${SHAPE[p.toLowerCase()]}<rect x="10" y="35" width="25" height="5" rx="1.500"/></svg>`;
  let el, sel = -1, view = -1, lastPly = -1, drag = null, promo = null, focus = 60, sig = '', clockAt = 0, V;

  function positions(h) { const out = [fresh()]; for (const m of h ? h.split(' ') : []) { const g = out[out.length - 1]; out.push(play(g, un(m), un(m.slice(2)), m[4])); } return out; }
  function tryMove(f, t) {
    const g = V.S.g, s = sideOf(g, V.seat);
    if (V.S.ph !== 'play' || g.t !== s || !moves(g, s, f).some(m => m[1] === t)) return false;
    if (g.b[f].toLowerCase() === 'p' && (t < 8 || t > 55)) { promo = [f, t]; sig = ''; return true; }
    sel = -1; V.act({ t: 'mv', f, to: t }); return true;
  }
  function tap(i) {
    const g = V.S.g, s = sideOf(g, V.seat); promo = null;
    if (sel >= 0 && sel !== i && tryMove(sel, i)) return;
    sel = side(g.b[i]) === s && V.S.ph === 'play' && sel !== i ? i : -1; sig = '';
  }
  function draw() {
    const S = V.S, g = S.g, mine = sideOf(g, V.seat), over = S.ph === 'end', plies = g.h ? g.h.split(' ') : [];
    if (plies.length !== lastPly) { if (lastPly >= 0) Sound.play(g.cap ? 'take' : 'move'); lastPly = plies.length; if (sel >= 0 && side(g.b[sel]) !== mine) sel = -1; promo = null; }
    if (!over) view = -1;
    const k = [g.h, S.ph, V.seat, sel, view, promo, g.dr, S.seats.map(s => s.n + s.gone).join(), V.peek].join('|'); if (k === sig) return; sig = k;
    const flip = mine === 'b', shown = over && view >= 0 ? positions(g.h)[view] : g;
    const eye = mine || (V.demo ? 'w' : null), vis = over || !eye ? null : sees(g, eye), can = new Set(sel >= 0 && !over ? moves(g, mine, sel).map(m => m[1]) : []);
    const li = over && view >= 0 ? view - 1 : plies.length - 1, last = li >= 0 ? [un(plies[li]), un(plies[li].slice(2))] : [];
    let h = '';
    for (let r = 0; r < 64; r++) {
      const i = flip ? 63 - r : r, x = i % 8, y = i >> 3, p = shown.b[i], fog = vis && !vis.has(i);
      const lab = `${sq(i)}, ${fog ? 'fog' : p === '.' ? 'empty' : (side(p) === 'w' ? 'white ' : 'black ') + NAMES[p.toLowerCase()]}${can.has(i) ? ', can move here' : ''}`;
      const cl = ['sq', (x + y) % 2 ? 'dk' : 'lt', fog && 'fog f' + ((x * 7 + y * 13) % 4), i === sel && 'sel', can.has(i) && 'can', !fog && last.includes(i) && 'last', can.has(i) && p !== '.' && !fog && 'cap'].filter(Boolean).join(' ');
      h += `<button class="${cl}" data-i="${i}" tabindex="${i === focus ? 0 : -1}" aria-label="${lab}">${r % 8 === 0 ? `<i class="rk">${8 - y}</i>` : ''}${r > 55 ? `<i class="fl">${'abcdefgh'[x]}</i>` : ''}${!fog && p !== '.' ? pic(p) : ''}</button>`;
    }
    cur = { b: Array.from({ length: 64 }, (_, i) => (vis && !vis.has(i) ? '.' : shown.b[i])), vis, can, sel, last, flip, mine, over, id: S.no };
    const had = el.querySelector('.board').contains(document.activeElement);
    el.querySelector('.board').innerHTML = h; if (had) el.querySelector(`[data-i="${focus}"]`)?.focus();
    const pr = el.querySelector('.promo'); pr.hidden = !promo;
    if (promo) pr.innerHTML = '<b>Promote to</b>' + 'qrbn'.split('').map(c => `<button data-pr="${c}" aria-label="${NAMES[c]}">${pic(mine === 'w' ? c.toUpperCase() : c)}</button>`).join('');
    // side panel
    const top = flip || !mine ? 'w' : 'b', lost = s => { const n = {}; for (const c of START) n[c] = (n[c] || 0) + 1; for (const c of shown.b) if (c !== '.') n[c]--; return 'qrbnp'.split('').map(c => (s === 'w' ? c.toUpperCase() : c)).flatMap(c => Array(Math.max(0, n[c])).fill(c)); };
    el.querySelectorAll('.pl').forEach((d, j) => {
      const s = j ? (top === 'w' ? 'b' : 'w') : top, seat = S.seats[seatOf(g, s)]; d.dataset.s = s;
      d.className = 'pl' + (g.t === s && !over ? ' on' : '');
      d.querySelector('b').textContent = (seat?.n || 'Empty seat') + (seatOf(g, s) === V.seat ? ' (you)' : ''); d.querySelector('small').textContent = seat?.gone ? 'Disconnected, waiting' : s === 'w' ? 'White' : 'Black';
      d.querySelector('.lost').innerHTML = lost(s).map(pic).join('');
    });
    const say = el.querySelector('.say'), gone = S.seats.some(s => s.gone);
    say.textContent = over ? (g.over.w === 'd' ? 'Draw: ' : (S.seats[seatOf(g, g.over.w)]?.n || 'Player') + ' won: ') + g.over.why
      : !mine ? 'You are watching. Spectators see the whole board.' : g.t === mine ? (g.cap && plies.length ? `Your ${NAMES[g.cap.toLowerCase()]} was taken on ${plies[plies.length - 1].slice(2, 4)}. Your move.` : 'Your move.') : 'Waiting for the other side.';
    const b = el.querySelector('.acts'), tg = Arcade.games.chess.flat ? `<button data-a="view">${Arcade.games.chess.flat() ? '3D' : 'Flat'} board</button>` : '';
    b.innerHTML = over ? `<div class="replay"><button data-v="-9" aria-label="Start">|‹</button><button data-v="-1" aria-label="Back">‹</button><span>${view < 0 ? plies.length : view} of ${plies.length}</span><button data-v="1" aria-label="Forward">›</button><button data-v="9" aria-label="End">›|</button></div><button class="go" data-a="_again">Rematch</button><button data-a="_lobby">Settings</button>${tg}`
      : mine ? (g.dr === 1 - V.seat ? '<button class="go" data-a="yes">Accept draw</button>' : `<button data-a="draw"${g.dr === V.seat ? ' disabled' : ''}>${g.dr === V.seat ? 'Draw offered' : 'Offer draw'}</button>`) + '<button data-a="resign">Resign</button>' + (gone ? '<button class="go" data-a="claim">Claim win</button>' : '') + tg : tg;
    const vl = el.querySelector('.mvs'); vl.textContent = over || !mine ? plies.map((m, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + m).join('  ') : plies.map((m, i) => (i % 2 === (mine === 'w' ? 0 : 1) ? (i >> 1) + 1 + '. ' + m : '')).filter(Boolean).join('  ') || 'Your moves appear here.';
  }

  Arcade.games.chess = {
    id: 'chess', title: 'Fog Chess', min: 2, max: 2, bots: 'fill', live: false, panelEnd: true,
    how: ['You see only the squares your pieces can move to. Everything else is fog.', 'There is no check or checkmate. Capture the king to win, and mind your own.', 'If a pawn cannot step forward, something is standing in the fog ahead of it.'],
    opts: [{ k: 'clock', label: 'Clock', v: [[0, 'None'], [5, '5 min each'], [10, '10 min each']], d: 0 }],
    start(S) { const sw = S.last?.sw != null ? 1 - S.last.sw : Math.random() < .5 ? 0 : 1, ms = S.opt.clock * 60000; brain = 0; return { ...fresh(), h: '', cap: '', dr: -1, sw, ck: ms ? [ms, ms] : null, over: null }; },
    act(S, seat, a) {
      const g = S.g, s = sideOf(g, seat); if (!s || S.ph !== 'play') return;
      if (a.t === 'mv' && g.t === s) { const f = a.f | 0, to = a.to | 0; if (moves(g, s, f).some(m => m[1] === to)) doMove(S, f, to, 'qrbn'.includes(a.p || 'q') ? a.p || 'q' : 'q'); }
      if (a.t === 'resign') finish(S, s === 'w' ? 'b' : 'w', 'the other side resigned');
      if (a.t === 'draw') { if (S.seats[1 - seat]?.bot) return; g.dr = seat; }
      if (a.t === 'yes' && g.dr === 1 - seat) finish(S, 'd', 'agreed by both players');
      if (a.t === 'claim' && S.seats[1 - seat]?.gone) finish(S, s, 'the other player left');
    },
    tick(S, dt) {
      const g = S.g; if (S.ph !== 'play') return false;
      if (g.ck) { const i = g.t === 'w' ? 0 : 1; g.ck[i] -= dt * 1000; if (g.ck[i] <= 0) { g.ck[i] = 0; finish(S, g.t === 'w' ? 'b' : 'w', 'the clock ran out'); return true; } }
      if (S.seats[seatOf(g, g.t)]?.bot) { brain = brain || .7 + Math.random(); brain -= dt; if (brain <= 0) { const m = botMove(g); if (m) doMove(S, m[0], m[1], 'q'); return true; } }
      return false;
    },
    mount(root, v) {
      V = v; el = root; sel = view = lastPly = -1; sig = ''; promo = null; cur = null;
      el.innerHTML = `<div class="chess${G3.ok ? '' : ' flat'}"><div class="bwrap"><div class="view3"></div><div class="board" role="group" aria-label="Chess board"></div><div class="promo" hidden></div></div>
        <aside><div class="pl"><b></b><small></small><span class="ck"></span><div class="lost"></div></div><p class="say" role="status"></p><div class="acts"></div><p class="mvs"></p><div class="pl"><b></b><small></small><span class="ck"></span><div class="lost"></div></div></aside></div>`;
      this.mount3?.(el, { tap: i => { tap(i); draw(); }, move: (f, t) => { const ok = tryMove(f, t); sig = ''; draw(); return ok; }, own: i => V.S.ph === 'play' && side(V.S.g.b[i]) === sideOf(V.S.g, V.seat) && !V.demo, pick: i => { sel = i; sig = ''; draw(); }, sel: () => sel, redraw: () => { sig = ''; }, focus: () => (el.querySelector('.board').contains(document.activeElement) ? +document.activeElement.dataset.i : -1) });
      const bd = el.querySelector('.board');
      bd.onpointerdown = e => { const b = e.target.closest('.sq'); if (!b || e.button) return; const i = +b.dataset.i, g = V.S.g; drag = { i, x: e.clientX, y: e.clientY, was: sel, own: V.S.ph === 'play' && side(g.b[i]) === sideOf(g, V.seat) }; if (drag.own && sel !== i) { sel = i; drag.fresh = true; sig = ''; draw(); } if (drag.own) e.preventDefault(); };
      bd.onpointermove = e => { if (!drag?.own) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) < 6) return; if (!drag.on) { drag.on = true; bd.setPointerCapture(e.pointerId); } const p = bd.querySelector(`[data-i="${drag.i}"] .pc`); if (p) { p.style.transform = `translate(${dx}px,${dy}px) scale(1.15)`; p.parentNode.style.zIndex = 5; } };
      bd.onpointerup = e => { const d = drag; drag = null; if (!d) return; if (d.on) { const t = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest?.('.sq')).find(n => n && +n.dataset.i !== d.i); if (!t || !tryMove(d.i, +t.dataset.i)) { sel = d.i; } sig = ''; draw(); return; } if (!d.fresh) tap(d.i); draw(); };
      bd.onpointercancel = () => { drag = null; sig = ''; };
      bd.onkeydown = e => {
        const b = e.target.closest('.sq'); if (!b) return; const i = +b.dataset.i, f = sideOf(V.S.g, V.seat) === 'b' ? -1 : 1, st = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focus = i; tap(i); draw(); } else if (st) { e.preventDefault(); const n = i + st * f; if (n >= 0 && n < 64 && !(Math.abs(st) === 1 && n >> 3 !== i >> 3)) { focus = n; b.tabIndex = -1; const m = bd.querySelector(`[data-i="${n}"]`); m.tabIndex = 0; m.focus(); } }
      };
      el.querySelector('.promo').onclick = e => { const b = e.target.closest('[data-pr]'); if (b && promo) { V.act({ t: 'mv', f: promo[0], to: promo[1], p: b.dataset.pr }); promo = null; sel = -1; sig = ''; } };
      el.querySelector('.acts').onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.v) { const n = V.S.g.h ? V.S.g.h.split(' ').length : 0, d = +b.dataset.v, cur = view < 0 ? n : view; view = d === -9 ? 0 : d === 9 ? n : U.clamp(cur + d, 0, n); sig = ''; }
        else if (b.dataset.a === 'view') { Arcade.games.chess.flat(true); sig = ''; }
        else if (b.dataset.a === 'resign' && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Tap again to resign'; }
        else V.act({ t: b.dataset.a });
      };
    },
    unmount() { this.unmount3?.(); },
    frame(v, now, dt) {
      V = v; if (!drag?.on) draw(); this.frame3?.(cur, now, dt, v); const g = v.S.g;
      if (g.ck && now - clockAt > 200) { clockAt = now; el.querySelectorAll('.pl').forEach(d => { const i = d.dataset.s === 'w' ? 0 : 1; const run = v.S.ph === 'play' && !v.host && g.t === d.dataset.s ? now - v.gotAt : 0; d.querySelector('.ck').textContent = U.mmss((g.ck[i] - run) / 1000); }); }
    },
    _t: { moves, sees, play, fresh, un, botMove },
  };
}
