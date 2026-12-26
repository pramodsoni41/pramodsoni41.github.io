'use strict';
// The shell: the front page with a live table, playing alone or side by side, online rooms, seats, host election, state sync and chat.
{
  const $ = q => document.querySelector(q), G = Arcade.games, KINDS = { Aim: ['carrom', 'skim', 'ringer', 'carom', 'glide', 'tops'], Think: ['candle', 'steps', 'frogs', 'seeds', 'moons', 'poles', 'race'], Unwind: ['clay', 'plums', 'flies', 'lights', 'mirrors', 'bells', 'kaleido'], Marbles: ['pits', 'nine', 'row', 'castle', 'gates', 'span', 'chase', 'track', 'sky', 'hill'] }, kindOf = id => Object.keys(KINDS).find(k => KINDS[k].includes(id));
  const store = (s, k, v) => { try { return v === undefined ? window[s].getItem(k) : window[s].setItem(k, v); } catch { return null; } };
  const clone = o => JSON.parse(JSON.stringify(o)), LET = 'BCDFGHJKLMNPQRSTVWXZ', memo = (k, d) => { try { return JSON.parse(store('localStorage', 'tlg-' + k)) ?? d; } catch { return d; } }, keep = (k, v) => store('localStorage', 'tlg-' + k, JSON.stringify(v));
  let cid = store('sessionStorage', 'tlg-cid') || Net.newId(); store('sessionStorage', 'tlg-cid', cid);
  let name = (store('localStorage', 'tlg-name') || 'You').slice(0, 14), pick = memo('pick', 'carrom'), opts = memo('opts', {}), best = memo('best', {}), rain = memo('rain', false), lastOf = memo('last', {}), demo = null, s = null, resume = null, joining = null; if (!G[pick]) pick = 'carrom';
  const nameOut = () => (name === 'You' ? 'Player' : name);
  const chosen = d => Object.fromEntries(d.opts.map(o => { const v = opts[d.id]?.[o.k]; return [o.k, o.v.some(x => x[0] === v) ? v : o.d]; }));

  // ---- the front page plays the chosen game by itself --------------------------
  function startDemo(id) { if (demo?.id === id) return; stopDemo(); const d = G[id], S = { ph: 'play', no: 0, seats: Array.from({ length: d.max }, (_, i) => ({ c: 'b' + i, n: BOT_NAMES[i], bot: 1 })), opt: { ...chosen(d), lvl: 2, goal: 99, sh: 0 } }; d.start(S); demo = { id, S, end: 0 }; Table.mount(d, $('#bg'), demoView()); }
  const demoView = () => ({ S: demo.S, demo: true, seat: -1, me: -1, act() {}, input() {} });
  function stopDemo() { if (!demo) return; Table.unmount(); demo = null; $('#bg').innerHTML = ''; }
  function runDemo(now, dt) { const d = G[demo.id], S = demo.S; if (S.ph === 'play') d.tick(S, dt, {}); else if ((demo.end += dt) > 3) { S.ph = 'play'; S.no++; S.g = null; d.start(S); demo.end = 0; Table.unmount(); $('#bg').innerHTML = ''; Table.mount(d, $('#bg'), demoView()); } Table.frame(d, demoView(), now, dt, rain); }

  // ---- session ------------------------------------------------------------------
  const fresh = d => ({ ph: 'lobby', no: 0, seats: [], opt: chosen(d), ack: {}, g: null });
  function begin(room, id, code, { solo = '', rank = 0, S = null } = {}) {
    const def = G[id]; stopDemo(); s = { room, id, def, code, solo, rank, S: S || fresh(def), rdy: !!S || rank === 0, host: false, q: [], lastI: 0, inp: {}, mine: [], seen: new Map(), gone: new Map(), pubAt: 0, dirty: true, inAt: 0, mounted: -1, gotAt: performance.now() };
    room.set({ cid, name: nameOut(), game: id, rank, hid: document.hidden ? 1 : 0, rdy: s.rdy ? 1 : 0, q: [], c: [] }); room.on(sync); sync(); show();
    if (!solo) { try { history.replaceState(null, '', '#room-' + code.toLowerCase()); } catch { location.hash = 'room-' + code.toLowerCase(); } } else if (!S) deal();
  }
  // Alone, against the computer, or two people taking turns on one screen.
  function deal() { const S = s.S, me = { c: cid, n: name }; S.seats = s.solo === 'bot' ? [me, { c: 'bot', n: BOT_NAMES[Math.floor(Math.random() * 8)], bot: 1 }] : s.solo === 'here' ? [{ c: cid, n: name === 'You' ? 'Rose' : name, here: 1 }, { c: 'here', n: 'Teal', here: 1 }] : [me]; s.def.start(S); S.ph = 'play'; S.no++; }
  function quit(msg = '') { if (!s) return; stopDemo(); if (s.mounted >= 0) Table.unmount(); s.room.leave(); s = null; $('#game').innerHTML = ''; store('sessionStorage', 'tlg-game', ''); try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; } note(msg); show(); }
  const newer = (a, b) => { if (!a) return false; const n = x => (x.g ? U.num(x.g.n) : -1), A = [U.num(a.no), a.g && b.g ? n(a) : 0, U.num(a.v)], B = [U.num(b.no), a.g && b.g ? n(b) : 0, U.num(b.v)]; for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return A[i] > B[i]; return false; };
  const folk = () => s.room.peers().filter(p => p.p && typeof p.p.cid === 'string' && p.p.game === s.id);
  function sync() {
    if (!s) return; const ps = folk(), key = p => [p.p.rdy ? 0 : 1, p.p.hid ? 1 : 0, U.num(p.p.rank), p.id]; ps.sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; }); const h = ps[0]; if (!h) return;
    if (s.rdy && h.me) for (const p of ps) if (!p.me && newer(p.p.s, s.S)) { s.S = clone(p.p.s); s.gotAt = performance.now(); s.dirty = true; }
    if (h.me && s.rdy) { if (!s.host) { s.host = true; s.dirty = true; s.S = clone(s.S); s.pubAt = 0; } }
    else if (!h.me) {
      if (s.host) { s.host = false; s.kept = 1; }
      const w = h.p.s, ahead = s.rdy && !!w && newer(s.S, w); if (ahead) { if (s.kept !== 2) { s.kept = 2; s.room.set({ s: clone(s.S) }); } } else if (s.kept && w) { s.kept = 0; s.room.set({ s: null }); }
      if (w && !ahead && w !== s.lastW && (w.v !== s.lastV || h.id !== s.lastH)) { s.lastW = w; s.lastV = w.v; s.lastH = h.id; try { s.S = clone(w); s.gotAt = performance.now(); if (!s.rdy) { s.rdy = true; s.room.set({ rdy: 1 }); } } catch (e) { console.warn('bad state', e); } const a = s.S.ack?.[cid] || 0; if (s.q.length && s.q[0].i <= a) { s.q = s.q.filter(x => x.i > a); s.room.set({ q: s.q }); } }
    }
    for (const p of ps) for (const [i, t] of Array.isArray(p.p.c) ? p.p.c : []) if (i > (s.seen.get(p.id) || 0)) { s.seen.set(p.id, i); if (Date.now() - i < 600000) say(p.me ? 'You' : String(p.p.name).slice(0, 14), String(t).slice(0, 160)); }
  }
  const seatOf = c => s.S.seats.findIndex(x => x.c === c);
  function act(a) { if (!s) return; if (s.host) { handle(cid, a); return; } s.lastI = Math.max(s.lastI + 1, Date.now()); s.q = [...s.q, { i: s.lastI, a }].slice(-8); s.room.set({ q: s.q }); }
  function handle(c, a) {
    const S = s.S, i = S.seats[S.g?.t]?.here && c === cid ? S.g.t : seatOf(c); if (i < 0 || !a || typeof a.t !== 'string') return; s.dirty = true;
    if (a.t === '_opt') { const o = s.def.opts.find(o => o.k === a.k); if (S.ph === 'lobby' && o?.v.some(v => v[0] === a.v)) S.opt[a.k] = a.v; return; }
    if (a.t === '_lobby') { if (S.ph === 'end') { S.ph = 'lobby'; S.g = null; S.seats = S.seats.filter(x => !x.gone); } return; }
    if (a.t === '_next') { const n = S.ph === 'end' && s.solo && s.def.nextOpt?.(S); if (n) { S.opt[n[0]] = (opts[s.id] ||= {})[n[0]] = n[1]; keep('opts', opts); deal(); } return; }
    if (a.t === '_start' || a.t === '_again') { if (S.ph === 'play') return; if (s.solo) { deal(); return; } const here = folk().map(p => p.p.cid); S.seats = S.seats.filter(x => here.includes(x.c)); if (S.seats.length < 2) { S.ph = 'lobby'; S.g = null; return; } s.def.start(S); S.ph = 'play'; S.no++; return; }
    if (S.g) s.def.act(S, i, a);
  }
  function seats(now) {
    const S = s.S, ps = folk(), here = new Map(ps.map(p => [p.p.cid, p]));
    for (let i = S.seats.length - 1; i >= 0; i--) { const x = S.seats[i], p = here.get(x.c); if (p) { const n = String(p.p.name || 'Player').slice(0, 14); if (x.gone || x.n !== n) { x.n = n; delete x.gone; s.dirty = true; } s.gone.delete(x.c); continue; } if (!s.gone.has(x.c)) s.gone.set(x.c, now); const t = now - s.gone.get(x.c); if (S.ph === 'lobby') { if (t > 1500) { S.seats.splice(i, 1); s.dirty = true; } } else if (!x.gone && t > 10000) { x.gone = 1; s.dirty = true; } }
    for (const p of ps) if (seatOf(p.p.cid) < 0) { const n = { c: p.p.cid, n: String(p.p.name || 'Player').slice(0, 14) }; if (S.ph === 'lobby') { if (S.seats.length < 2) { S.seats.push(n); s.dirty = true; } } else if (S.ph === 'play') { const b = S.seats.findIndex(x => x.gone && now - (s.gone.get(x.c) || now) > 20000); if (b >= 0) { S.seats[b] = n; s.dirty = true; } } }
  }
  function hostStep(now, dt) {
    const S = s.S, inp = {}; if (!s.solo) { seats(now); for (const p of folk()) { const c = p.p.cid; if (p.me) { inp[c] = s.inp; continue; } inp[c] = p.p.i && typeof p.p.i === 'object' ? p.p.i : {}; for (const x of Array.isArray(p.p.q) ? p.p.q : []) if (x && x.i > (S.ack[c] || 0)) { S.ack[c] = x.i; s.dirty = true; try { handle(c, x.a); } catch (e) { console.warn('action', e); } } } }
    if (S.g) { if (s.def.tick(S, dt, inp)) s.dirty = true; if (S.ph !== s.wasPh) { s.wasPh = S.ph; s.dirty = true; } } if (s.solo) return;
    if (now - s.pubAt >= (s.dirty ? 0 : 1000)) { s.pubAt = now; s.dirty = false; const here = new Set(folk().map(p => p.p.cid)); for (const c in S.ack) if (!here.has(c)) delete S.ack[c]; S.v = U.num(S.v) + 1; s.room.set({ s: clone(S) }); }
  }
  const view = () => { const S = s.S, me = seatOf(cid), side = S.seats[0]?.here; return { S, me, seat: side ? S.g.t : me, flip: !side && me === 1, act, input(i) { const j = JSON.stringify(i); if (j === s.inJ) return; const now = performance.now(); s.inp = i; if (s.host) { s.inJ = j; return; } if (now - s.inAt < 50) return; s.inAt = now; s.inJ = j; s.room.set({ i }); } }; };

  // ---- main loop ------------------------------------------------------------------
  let last = performance.now(), saveAt = 0;
  function run(now, paint) {
    const dt = Math.max(0, (now - last) / 1000); last = now; if (!s) { if (paint) { startDemo(pick); runDemo(now, Math.min(dt, .1)); } return; }
    if (!s.solo && !s.host && now - s.gotAt > 5000) sync(); if (s?.host) hostStep(now, s.solo ? Math.min(dt, .5) : dt); if (paint) render(now, Math.min(dt, .1)); if (now - saveAt > 1500) { saveAt = now; save(); }
  }
  const loop = now => { requestAnimationFrame(loop); try { run(Math.max(now, last), true); } catch (e) { console.error(e); } };
  setInterval(() => { const n = performance.now(); if (n - last > 220 && !s?.solo) try { run(n, false); } catch (e) { console.error(e); } }, 250);
  document.addEventListener('visibilitychange', () => { if (s) { s.room.set({ hid: document.hidden ? 1 : 0 }); sync(); } });
  const snap = () => (s && s.rdy ? { id: s.id, code: s.code, solo: s.solo, cid, S: s.S, t: Date.now() } : null), save = () => { const d = snap(); if (d) store('sessionStorage', 'tlg-game', JSON.stringify(d)); };
  addEventListener('pagehide', () => { save(); if (s && !s.solo) s.room.leave(); }); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  // ---- front page -------------------------------------------------------------------
  const ICON = {
    pits: '<ellipse cx="16" cy="25.500" rx="6" ry="2.800" fill="currentColor"/><ellipse cx="11" cy="15.500" rx="4.600" ry="2.100"/><ellipse cx="20" cy="7" rx="3.600" ry="1.700"/><path d="M12.500 21.500q-3-2-2.200-3.700M14.500 12.700q4-1 4.700-3.300"/>',
    nine: '<path d="M11.500 4v24M20.500 4v24M4 11.500h24M4 20.500h24"/><g fill="currentColor" stroke="none"><circle cx="7.500" cy="24.500" r="2.500"/><circle cx="16" cy="16" r="2.500"/><circle cx="24.500" cy="7.500" r="2.500"/></g><circle cx="7.500" cy="7.500" r="1.900"/><circle cx="24.500" cy="16" r="1.900"/>',
    row: '<circle cx="5.500" cy="8" r="3" fill="currentColor"/><circle cx="12.500" cy="8" r="3"/><circle cx="19.500" cy="8" r="3"/><circle cx="26.500" cy="8" r="3"/><circle cx="20" cy="26" r="3.500"/><path d="M17.500 22.500L9 12.500M9 12.500l.3 3.600M9 12.500l3.500.8"/>',
    castle: '<circle cx="10" cy="22.500" r="5"/><circle cx="22" cy="22.500" r="5"/><circle cx="16" cy="12" r="5" fill="currentColor"/><path d="M4 28.500h24"/>',
    gates: '<path d="M3 26V8h26v18h-4v-6a3 3 0 0 0-6 0v6h-5v-5a4 4 0 0 0-8 0v5z"/><circle cx="10" cy="4.500" r="1.500" fill="currentColor"/><circle cx="22" cy="4.500" r="1.500" fill="currentColor"/>',
    span: '<path d="M3 4.500h26M6 9.500h20"/><circle cx="19" cy="21" r="7.500" stroke-dasharray="2.600 2.400"/><circle cx="19" cy="21" r="2.200" fill="currentColor"/><path d="M5 28l5-15 3 5.500"/>',
    chase: '<circle cx="7" cy="25" r="3.200" fill="currentColor"/><circle cx="25" cy="7" r="3.200"/><rect x="10" y="12" width="12" height="7" rx="1.200"/><path d="M10.500 24.500q12 2 14-9M24.500 15.500l-2.200 2.700M24.500 15.500l1.700 3"/>',
    track: '<path d="M6 28V9q0-5 5-5t5 5v13q0 5 5 5t5-5V4"/><circle cx="6" cy="20" r="2.400" fill="currentColor"/><path d="M23 5h6"/>',
    sky: '<circle cx="16" cy="6" r="3.500" fill="currentColor"/><path d="M16 12v7" stroke-dasharray="1.800 2.200"/><ellipse cx="16" cy="24" rx="13" ry="5"/><circle cx="11" cy="24" r="1.700"/><circle cx="21" cy="24" r="1.700"/>',
    hill: '<path d="M2.500 27Q9 26 12.500 9h7Q23 26 29.500 27z"/><path d="M12.500 9q3.500 3 7 0"/><circle cx="11" cy="20.500" r="1.500" fill="currentColor"/><circle cx="20.500" cy="20.500" r="1.500" fill="currentColor"/><circle cx="16" cy="4.500" r="2.200" fill="currentColor"/>',
    carom: '<circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="2.200" fill="currentColor"/><circle cx="9.500" cy="20" r="2.800"/><circle cx="22" cy="21.500" r="2.800"/><circle cx="19" cy="8.500" r="2.800" fill="currentColor"/>',
    glide: '<path d="M3 15L29 5 20 26l-5.500-7.500L29 5 11 17zM11 17l.5 8 3-6.500"/>',
    tops: '<path d="M16 4v6M7 12h18q0 8-9 16Q7 20 7 12z"/><path d="M8 17h16"/><path d="M4 28q5-2 8 0M20 28q4-2 8 0"/>',
    seeds: '<rect x="2.500" y="8" width="27" height="16" rx="6"/><g fill="currentColor" stroke="none"><circle cx="10" cy="13" r="1.900"/><circle cx="16" cy="13" r="1.900"/><circle cx="22" cy="13" r="1.900"/><circle cx="10" cy="19" r="1.900"/><circle cx="16" cy="19" r="1.900"/><circle cx="22" cy="19" r="1.900"/></g>',
    moons: '<circle cx="11.500" cy="16" r="8.500"/><path d="M20.500 7.500a8.500 8.500 0 1 1 0 17 11 11 0 0 0 0-17z" fill="currentColor"/>',
    poles: '<path d="M6 28V5M13 28V5M20 28V5M27 28V5M3 28.500h26"/><g fill="currentColor" stroke="none"><circle cx="6" cy="24" r="3"/><circle cx="13" cy="24" r="3"/><circle cx="13" cy="18" r="3"/><circle cx="20" cy="18" r="3"/><circle cx="27" cy="24" r="3"/><circle cx="20" cy="24" r="3"/><circle cx="20" cy="12" r="3"/></g>',
    race: '<path d="M4 25L11 11l7 14zM11 11l3.500 9.500"/><path d="M27.500 14.500a7 7 0 1 1-7-10 5.500 5.500 0 0 0 7 10z"/><circle cx="11" cy="21" r="1" fill="currentColor"/>',
    clay: '<path d="M11 5h10q-1 4 2 7t2 7q0 5-5 7h-8q-5-2-5-7 0-4 2-7t2-7z"/><path d="M8 17h16M5 29h22"/>',
    plums: '<path d="M5 5v23h22V5"/><circle cx="11.500" cy="21.500" r="5.500"/><circle cx="21" cy="22.500" r="4" fill="currentColor"/><circle cx="18.500" cy="13" r="3.200"/><path d="M11.500 16q0-3 2.500-4"/>',
    flies: '<path d="M10 8h12v3l2 3v12q0 2-2 2H10q-2 0-2-2V14l2-3zM9 5h14"/><g fill="currentColor" stroke="none"><circle cx="13" cy="17" r="1.700"/><circle cx="19" cy="20" r="1.700"/><circle cx="14" cy="24" r="1.700"/><circle cx="28" cy="10" r="1.500"/><circle cx="4" cy="17" r="1.500"/></g>',
    carrom: '<rect x="3.500" y="3.500" width="25" height="25" rx="3"/><circle cx="16" cy="16" r="4.500"/><g fill="currentColor" stroke="none"><circle cx="7" cy="7" r="2.200"/><circle cx="25" cy="7" r="2.200"/><circle cx="7" cy="25" r="2.200"/><circle cx="25" cy="25" r="2.200"/><circle cx="16" cy="16" r="1.800"/></g>',
    skim: '<path d="M4 9q5 1 7 9 2-7 6-6t5 7"/><ellipse cx="11" cy="22" rx="5" ry="1.800"/><ellipse cx="22.500" cy="23" rx="3.500" ry="1.300"/><path d="M3 28h26"/><ellipse cx="25.500" cy="13" rx="3.200" ry="1.900" fill="currentColor"/>',
    ringer: '<circle cx="16" cy="15" r="11.500"/><g fill="currentColor" stroke="none"><circle cx="16" cy="15" r="2.400"/><circle cx="16" cy="9.500" r="2.400"/><circle cx="10.500" cy="15" r="2.400"/><circle cx="21.500" cy="15" r="2.400"/></g><circle cx="16" cy="26.500" r="3.500"/>',
    candle: '<path d="M8 13h6v14H8zM18 18h6v9h-6zM4 28.500h24"/><path d="M11 3.500q3.500 4 0 6.500-3.500-2.500 0-6.500z" fill="currentColor"/><path d="M21 18v-3"/>',
    steps: '<path d="M3 28h26M5 28v-6h22v6M9 22v-6h14v6M13 16v-6h6v6"/><circle cx="16" cy="5.500" r="2.600" fill="currentColor"/>',
    frogs: '<path d="M6 21q0-9 10-9t10 9q-3 5-10 5T6 21z"/><circle cx="10.500" cy="10" r="3.400"/><circle cx="21.500" cy="10" r="3.400"/><path d="M11.500 20q4.500 3 9 0M10.500 10h.1M21.500 10h.1"/>',
    lights: '<path d="M7 24L25 7M7 7l18 18M7 7v17M25 7v18"/><g fill="currentColor" stroke="none"><circle cx="7" cy="7" r="3.200"/><circle cx="25" cy="7" r="3.200"/><circle cx="7" cy="24.500" r="3.200"/><circle cx="25" cy="24.500" r="3.200"/></g>',
    mirrors: '<path d="M2 11h16v17"/><path d="M12.500 5.500l11 11"/><circle cx="18" cy="24" r="2.600" fill="currentColor"/><circle cx="7" cy="11" r="1.800" fill="currentColor"/>',
    bells: '<path d="M16 5q6 1 6 9l2 5H8l2-5q0-8 6-9z"/><circle cx="16" cy="21.500" r="2" fill="currentColor"/><path d="M5 26.500q5.500-2 11 0t11 0M16 5V2.500"/>',
    kaleido: '<circle cx="16" cy="16" r="12.500"/><path d="M16 3.500v25M5.200 9.800l21.600 12.400M26.800 9.800L5.200 22.200"/><circle cx="16" cy="16" r="3.500" fill="currentColor"/>',
  };
  function note(t) { $('#note').textContent = t || ''; }
  const seg = (o, v, tag) => `<fieldset><legend>${o.label}</legend>${o.v.length > 3 ? `<select id="${tag}-${o.k}" data-k="${o.k}" aria-label="${o.label}">${o.v.map(([x, t]) => `<option value="${x}"${x === v ? ' selected' : ''}>${t}</option>`).join('')}</select>` : `<div class="seg">${o.v.map(([x, t]) => `<label><input type="radio" id="${tag}-${o.k}-${x}" name="${tag}-${o.k}" data-k="${o.k}" value="${x}"${x === v ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`}</fieldset>`;
  function hub() {
    const d = G[pick], o = chosen(d), bk = id => { const b = best[id + ':' + G[id].bestKey?.({ opt: chosen(G[id]) })]; return b === undefined ? '' : G[id].bestText(b); };
    const kd = kindOf(pick); $('#kinds').innerHTML = Object.keys(KINDS).map(k => `<label><input type="radio" name="kind" id="k-${k}" value="${k}"${k === kd ? ' checked' : ''}><span>${k}</span></label>`).join(''); $('#list').innerHTML = KINDS[kd].filter(id => G[id]).map(id => `<label><input type="radio" name="game" id="g-${id}" value="${id}"${id === pick ? ' checked' : ''}><span><svg viewBox="0 0 32 32" aria-hidden="true">${ICON[id]}</svg><b>${G[id].title}</b></span></label>`).join(''); $('#about').textContent = [d.line + '.', bk(pick) && bk(pick) + '.'].filter(Boolean).join(' ');
    $('#opts').innerHTML = d.opts.map(x => seg(x, o[x.k], 'h')).join(''); $('#go').innerHTML = d.solo ? '<button class="go big" data-solo="alone">Play</button>' : `<button class="go big" data-solo="bot">Play the computer</button><button data-solo="here">Two on this screen</button>${d.alone ? '<button data-solo="alone">Just me</button>' : ''}`; $('#host').hidden = !!d.solo; $('#host').textContent = `Host ${d.title.toLowerCase()} online`;
  }
  $('#kinds').addEventListener('change', e => { const k = e.target.value; pick = KINDS[k].includes(lastOf[k]) ? lastOf[k] : KINDS[k][0]; keep('pick', pick); hub(); $('#k-' + k)?.focus(); });
  $('#list').addEventListener('change', e => { pick = e.target.value; keep('pick', pick); lastOf[kindOf(pick)] = pick; keep('last', lastOf); const f = e.target.id; hub(); document.getElementById(f)?.focus(); });
  $('#opts').addEventListener('change', e => { const x = e.target; (opts[pick] ||= {})[x.dataset.k] = +x.value; keep('opts', opts); const f = x.id; hub(); document.getElementById(f)?.focus(); });
  $('#hub').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.solo) { Sound.wake(); begin(Net.solo(), pick, 'SOLO', { solo: b.dataset.solo }); } if (b.id === 'host') create(pick); });
  function show() { document.body.dataset.view = s ? 'play' : 'hub'; $('#hub').hidden = !!s; $('#play').hidden = !s; if (s) { $('#gname').textContent = s.def.title; $('#rcode').textContent = s.code; $('#rcode').hidden = !!s.solo; $('#chat').hidden = !!s.solo; $('#log').textContent = ''; $('#lobby')._h = $('#over')._h = null; } else { hub(); } }

  // ---- in a game ---------------------------------------------------------------------
  function ending(S) {
    const d = s.def, g = S.g, solo1 = S.seats.length === 1; let key, was, news = false; if (solo1 && d.best) { key = d.id + ':' + d.bestKey(S); was = best[key]; const v = d.best(S, g); if (was === undefined || ((d.bestLow ?? d.low) ? v < was : v > was)) { news = was !== undefined; best[key] = v; keep('best', best); } }
    const [title, text] = d.ending ? d.ending(S) : g.quit ? [who(S, g.win, 'wins'), 'The other player left.'] : solo1 ? [d.ending1 ? d.ending1(S, g)[0] : d.low ? `Round in ${g.sc[0]}` : `${g.sc[0]} points`, news ? 'That is your best yet.' : was !== undefined ? d.bestText(best[key]) + '.' : 'A first score to beat.'] : g.win < 0 ? ['A draw', 'Nicely matched.'] : [who(S, g.win, 'wins'), d.why?.(S, g) || '']; return { title, text: d.ending && news ? `${text} Your best yet.` : text, ex: d.result?.(S, g).extra, next: d.nextOpt?.(S) };
  }
  function render(now, dt) {
    const S = s.S, lob = $('#lobby'), over = $('#over'), playing = S.g && S.ph !== 'lobby'; lob.hidden = !!playing; $('#game').hidden = !playing;
    if (!playing) { if (s.mounted >= 0) { Table.unmount(); $('#game').innerHTML = ''; s.mounted = -1; } over.hidden = true; drawLobby(lob); startDemo(s.id); runDemo(now, dt); return; }
    stopDemo(); if (s.mounted !== S.no) { if (s.mounted >= 0) Table.unmount(); $('#game').innerHTML = ''; Table.mount(s.def, $('#game'), view()); s.mounted = S.no; s.endAt = 0; s.end = null; } Table.frame(s.def, view(), now, dt, rain);
    if (S.ph === 'end' && !Table.busy) {
      if (!s.endAt) { s.endAt = now; s.end = ending(S); if (s.def.solo ? s.def.good ? s.def.good(S) : S.g.sc[0] === 1 : S.g.win !== 1 || s.solo !== 'bot') Tune.win(); } const { title, text, ex, next } = s.end, solo = s.def.solo;
      const h = `<div class="card"><h2 tabindex="-1">${U.esc(title)}</h2>${text ? `<p>${U.esc(text)}</p>` : ''}${solo ? '' : `<table><thead><tr><th>Player</th>${s.def.unit ? `<th>${s.def.unit}</th>` : ''}${ex ? `<th>${ex[0]}</th>` : ''}</tr></thead><tbody>${S.seats.map((x, i) => `<tr><td><i style="background:${COLORS[i]}"></i>${U.esc(x.n)}</td>${s.def.unit ? `<td>${U.num(S.g.sc[i])}</td>` : ''}${ex ? `<td>${U.num(ex[1](i))}</td>` : ''}</tr>`).join('')}</tbody></table>`}<div class="row">${next ? `<button class="go" data-a="_next">${next[2]}</button>` : ''}<button${next ? '' : ' class="go"'} data-a="_again">${s.def.again || 'Play again'}</button><button data-a="quit">Other games</button></div></div>`;
      over.hidden = now - s.endAt < 700; if (over._h !== h) over.innerHTML = over._h = h;
    } else { over.hidden = true; s.endAt = 0; }
  }
  function drawLobby(el) {
    const S = s.S, d = s.def, n = S.seats.length, can = n >= 2 && s.rdy;
    const h = `<div class="card"><p class="lead">Room code</p><div class="code"><strong>${s.code}</strong><button class="go" data-a="copy">Send the link</button></div><p class="hint">Or your friend can open pramodsoni.in/games/tiny-lantern, tap Play online and type this code.</p><ul class="who">${S.seats.map((x, i) => `<li><i style="background:${COLORS[i]}"></i>${U.esc(x.n)}${x.c === cid ? ' (you)' : ''}</li>`).join('') || '<li>Connecting…</li>'}</ul>${d.opts.filter(o => !o.bot).map(o => seg(o, S.opt[o.k], 'l')).join('')}<button class="go big" data-a="_start"${can ? '' : ' disabled'}>${can ? 'Start' : 'Waiting for one more'}</button></div>`;
    if (el._h !== h) { const f = document.activeElement, k = f?.id || '', a = f?.dataset?.a; el.innerHTML = el._h = h; (k && document.getElementById(k) || a && el.querySelector(`[data-a="${a}"]`))?.focus?.(); }
  }
  function say(who, t) { if (!t) return; const d = document.createElement('p'), b = document.createElement('b'); b.textContent = who + ': '; d.append(b, t); const l = $('#log'); l.append(d); while (l.children.length > 60) l.firstChild.remove(); l.scrollTop = 1e6; if (who !== 'You' && !$('#chat').open) { s.unread = (s.unread || 0) + 1; $('#unread').textContent = s.unread; } }

  // ---- entering rooms ------------------------------------------------------------------
  const WHY = { full: 'That room is full.', net: 'Could not connect. Check the internet and try again. Some school networks block it.', slow: 'Found the room but could not connect. Try the same Wi-Fi as your friend, or mobile data.' };
  const ready = () => Net.mode === 'online';
  async function create(id) { if (!ready() || joining) return; Sound.wake(); joining = 'new'; note('Making a room…'); const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => LET[b % 20]).join(''); try { const r = await Net.join(code, 'new'); joining = null; note(''); begin(r, id, code); } catch (e) { joining = null; if (e.message === 'taken') return create(id); note(WHY.net); } }
  async function join(code, S0 = null, id0 = null) {
    code = code.toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== 4) return note('A room code has four letters.'); if (!ready()) return note('Not connected yet. Try again in a moment.'); if (joining) return;
    joining = code; note(`Looking for room ${code}…`); let r; try { r = await Net.join(code, S0 ? 'back' : 'join'); } catch (e) { joining = null; return note(e.message === 'none' ? `Nobody is in room ${code}. Check the code, and ask your friend to keep the page open.` : WHY[e.message] || WHY.net); }
    const limit = S0 ? 30 : 60; let ps = [], turns = 0; while (turns++ < limit) { ps = r.peers().filter(p => !p.me && G[p.p?.game] && p.p.cid); if (ps.some(p => p.p.rdy) && turns > 4) break; await new Promise(f => setTimeout(f, 120)); } joining = null;
    if (!ps.length) { if (S0 && G[id0]) { note(''); return begin(r, id0, code, { S: S0 }); } r.leave(); return note(WHY.slow); }
    if (ps.some(p => p.p.cid === cid)) { cid = Net.newId(); store('sessionStorage', 'tlg-cid', cid); } note(''); const first = ps.sort((a, b) => U.num(a.p.rank) - U.num(b.p.rank)); begin(r, first[0].p.game, code, { rank: Math.max(...ps.map(p => U.num(p.p.rank))) + 1 });
  }

  // ---- events ----------------------------------------------------------------------------
  $('#name').value = name === 'You' ? '' : name; $('#name').addEventListener('input', e => { name = e.target.value.trim().slice(0, 14) || 'You'; store('localStorage', 'tlg-name', name === 'You' ? '' : name); });
  $('#joinform').addEventListener('submit', e => { e.preventDefault(); Sound.wake(); join($('#code').value); });
  async function copy(b) { const url = 'https://pramodsoni.in/games/tiny-lantern/#room-' + s.code.toLowerCase(); try { if (navigator.share) return await navigator.share({ title: 'Tiny Lantern Games', text: `Play ${s.def.title.toLowerCase()} with me. Room code ${s.code}`, url }); await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Type the code instead'; } }
  $('#play').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b || !s) return; Sound.wake(); const a = b.dataset.a; if (a === 'copy') copy(b); else if (a === 'quit') quit(); else act({ t: a }); });
  $('#lobby').addEventListener('change', e => { const x = e.target; if (x.dataset.k) act({ t: '_opt', k: x.dataset.k, v: +x.value }); });
  $('#leave').addEventListener('click', () => quit()); const rules = $('#rules'); $('#help').addEventListener('click', () => { $('#rulesT').textContent = s.def.title; $('#rulesL').innerHTML = s.def.how.map(x => `<li>${x}</li>`).join('') + `<li class="kb">${s.def.keysHelp ? `Keyboard: ${s.def.keysHelp}.` : `Keyboard: ${s.def.spring ? '' : 'left and right to aim, '}up and down for strength, Space to play${s.def.place ? ', A and D to slide along the line' : ''}${s.def.spring ? '' : ', B for the best shot'}, V for top view.`}</li>`; rules.showModal(); }); $('#rulesX').addEventListener('click', e => { rules.close(); if (e.detail) $('#help').blur(); }); rules.addEventListener('click', e => { if (e.target === rules) { rules.close(); $('#help').blur(); } });
  $('#chatform').addEventListener('submit', e => { e.preventDefault(); const i = $('#msg'), t = i.value.trim().slice(0, 160); if (!t || !s) return; s.mine = [...s.mine, [Math.max(Date.now(), (s.mine.at(-1)?.[0] || 0) + 1), t]].slice(-3); s.room.set({ c: s.mine }); i.value = ''; sync(); });
  $('#chat').addEventListener('toggle', () => { if (s) s.unread = 0; $('#unread').textContent = ''; if ($('#chat').open) $('#msg').focus(); });
  const flags = () => { $('#sound').textContent = Sound.on ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', Sound.on); $('#rain').textContent = rain ? 'Night' : 'Dusk'; $('#rain').setAttribute('aria-label', rain ? 'Time of day: night. Change to dusk' : 'Time of day: dusk. Change to night'); }; Sound.on = store('localStorage', 'tlg-sound') !== '0'; flags();
  $('#sound').addEventListener('click', () => { Sound.on = !Sound.on; store('localStorage', 'tlg-sound', Sound.on ? '1' : '0'); Sound.wake(); flags(); }); $('#rain').addEventListener('click', () => { rain = !rain; keep('rain', rain); Sound.wake(); flags(); setTimeout(() => Desk.refresh?.(), 2500); });
  addEventListener('hashchange', () => { const m = /^#room-([a-z]{4})$/i.exec(location.hash); if (m && s?.code !== m[1].toUpperCase()) { if (s) quit(); join(m[1]); } });

  let tried = false;
  function arrive() {
    const m = /^#room-([a-z]{4})$/i.exec(location.hash), want = m?.[1].toUpperCase(), r = resume; if (tried || s) return; if (r && r.solo && !want) { tried = true; return begin(Net.solo(), r.id, 'SOLO', { solo: r.solo, S: clone(r.S) }); }
    if (!ready()) { if (want || (r && !r.solo)) note(Net.mode === 'offline' ? 'This browser cannot play online.' : `Connecting to room ${want || r.code}…`); return; } tried = true; if (r && !r.solo && (!want || want === r.code)) return join(r.code, clone(r.S), r.id); if (want) join(want);
  }
  Net.onStatus(() => { const m = Net.mode; $('#net').textContent = { connecting: s ? 'Reconnecting…' : '', online: 'with a friend', offline: 'not in this browser' }[m]; $('#net').dataset.m = m; document.querySelectorAll('#host,#joinform button').forEach(b => { b.disabled = !ready(); }); if (ready()) {  } arrive(); });
  function boot(d) { let r = d?.id ? d : null; if (!r) try { r = JSON.parse(store('sessionStorage', 'tlg-game') || 'null'); } catch { r = null; } if (r && G[r.id] && r.S?.seats && Date.now() - r.t < 30 * 60000) { resume = r; if (r.cid) { cid = r.cid; store('sessionStorage', 'tlg-cid', cid); } } show(); arrive(); requestAnimationFrame(t => { $('#load').remove(); loop(t); }); Net.init(); }
  
  boot();
}
