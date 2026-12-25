'use strict';
// The shell: front page with a live demo, rooms, seats, host election, state sync, chat. Games plug in through Arcade.games.
{
  const $ = q => document.querySelector(q), G = Arcade.games, ONLY = Object.keys(G)[0];
  const store = (s, k, v) => { try { return v === undefined ? window[s].getItem('classic-pool.' + k) : window[s].setItem('classic-pool.' + k, v); } catch { return null; } };
  const clone = o => JSON.parse(JSON.stringify(o)), LET = 'BCDFGHJKLMNPQRSTVWXZ';
  let cid = store('sessionStorage', 'cid') || Net.newId(); store('sessionStorage', 'cid', cid);
  let name = (store('localStorage', 'name') || 'Player ' + (10 + Math.floor(Math.random() * 90))).slice(0, 14);
  let demo = null, s = null, resume = null, joining = null, lastAd = '';

  // ---- session -----------------------------------------------------------
  const fresh = d => ({ ph: 'lobby', no: 0, seats: [], opt: Object.fromEntries((d.opts || []).map(o => [o.k, o.d])), ack: {}, g: null, last: null });
  // The front page and the lobby show the game playing itself.
  function startDemo() {
    if (demo) return; const d = G[ONLY], n = d.demoN || { tanks: 6, props: 7 }[ONLY] || 2, S = { ph: 'play', no: 0, seats: Array.from({ length: n }, (_, i) => ({ c: 'b' + i, n: (d.names || BOT_NAMES)[i], bot: 1 })), opt: { ...Object.fromEntries(d.opts.map(o => [o.k, o.d])), goal: 99, clock: 0, ...(d.teams ? { fill: n } : {}) }, last: null };
    S.g = d.start(S); demo = { S, end: 0 }; d.mount($('#bg'), demoView());
  }
  const demoView = () => ({ S: demo.S, host: true, solo: true, demo: true, seat: -1, gotAt: performance.now(), act() {}, input() {}, ents: k => demo.S.g[k] });
  function stopDemo() { if (!demo) return; try { G[ONLY].unmount?.(); } catch { /* already gone */ } demo = null; $('#bg').innerHTML = ''; }
  function runDemo(now, dt) {
    if (!demo) return; Sound.demo = true; const d = G[ONLY], S = demo.S;
    if (S.ph === 'play') { if (d.live) for (let i = 0, n = Math.ceil(dt / .02); i < n; i++) d.tick(S, dt / n, {}); else d.tick(S, dt); } else if ((demo.end += dt) > 4) { S.ph = 'play'; S.last = null; S.g = d.start(S); demo.end = 0; }
    d.frame(demoView(), now, dt); Sound.demo = false;
  }
  function begin(room, id, code, { solo = false, rank = 0, S = null } = {}) {
    const def = G[id];
    s = { room, id, def, code, solo, rank, S: S || fresh(def), rdy: !!S || rank === 0, host: false, snaps: [], q: [], lastI: 0, inp: {}, chat: [], chatN: 0, mine: [], seen: new Map(), gone: new Map(), pubAt: 0, dirty: true, inAt: 0, mounted: -1, gotAt: performance.now(), said: [], hostGone: 0 };
    room.set({ cid, name, game: id, rank, hid: document.hidden ? 1 : 0, rdy: s.rdy ? 1 : 0, q: [], c: [] });
    room.on(sync); sync(); show();
    if (!solo) { try { history.replaceState(null, '', '#room-' + code.toLowerCase()); } catch { location.hash = 'room-' + code.toLowerCase(); } }
    if (solo && !S) { seats(performance.now()); act({ t: '_start' }); }
  }
  function quit(msg = '') {
    if (!s) return; stopDemo(); try { s.def.unmount?.(); } catch { /* already gone */ } s.room.leave(); s = null; store('sessionStorage', 'game', ''); try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; } note(msg); show();
  }
  const newer = (a, b) => { if (!a) return false; const h = x => (x.g && typeof x.g.h === 'string' ? x.g.h.length : -1), A = [U.num(a.no), a.g && b.g ? h(a) : 0, U.num(a.v)], B = [U.num(b.no), a.g && b.g ? h(b) : 0, U.num(b.v)]; for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return A[i] > B[i]; return false; };
  const folk = () => s.room.peers().filter(p => p.p && typeof p.p.cid === 'string' && p.p.game === s.id);
  function sync() {
    if (!s) return; const ps = folk(), key = p => [p.p.rdy ? 0 : 1, p.p.hid ? 1 : 0, U.num(p.p.rank), p.id];
    ps.sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
    const h = ps[0]; if (!h) return;
    if (s.rdy && h.me) for (const p of ps) if (!p.me && newer(p.p.s, s.S)) { s.S = clone(p.p.s); s.S.g = open(s.S.g); s.gotAt = performance.now(); s.dirty = true; }
    if (h.me && s.rdy) { if (!s.host) { s.host = true; s.dirty = true; s.S = clone(wire()); s.S.g = open(s.S.g); s.pubAt = 0; } }
    else if (!h.me) {
      if (s.host) { s.host = false; s.kept = 1; }
      const w = h.p.s, ahead = s.rdy && !!w && newer(s.S, w); if (ahead) { if (s.kept !== 2) { s.kept = 2; s.room.set({ s: clone(wire()) }); } } else if (s.kept && w) { s.kept = 0; s.room.set({ s: null }); }
      if (w && !ahead && w !== s.lastW && (w.v !== s.lastV || h.id !== s.lastH)) {
        s.lastW = w; s.lastV = w.v; s.lastH = h.id;
        try { const c = clone(w); c.g = open(c.g); s.S = c; s.gotAt = performance.now(); if (!c.g || s.snaps.at(-1)?.no !== c.no) s.snaps = []; if (c.g) s.snaps.push({ t: s.gotAt, g: c.g, no: c.no }); if (s.snaps.length > 12) s.snaps.shift(); if (!s.rdy) { s.rdy = true; s.room.set({ rdy: 1 }); } } catch (e) { console.warn('bad state', e); }
        const a = s.S.ack?.[cid] || 0; if (s.q.length && s.q[0].i <= a) { s.q = s.q.filter(x => x.i > a); s.room.set({ q: s.q }); }
      }
    }
    for (const p of ps) for (const [i, t] of Array.isArray(p.p.c) ? p.p.c : []) if (i > (s.seen.get(p.id) || 0)) { s.seen.set(p.id, i); if (Date.now() - i < 60000 * 10) say(p.me ? 'You' : String(p.p.name).slice(0, 14), String(t).slice(0, 160)); }
  }
  const open = g => (g && s.def.unpack ? s.def.unpack(g) : g), wire = () => ({ ...s.S, g: s.S.g && s.def.pack ? s.def.pack(s.S.g) : s.S.g });
  const seatOf = c => s.S.seats.findIndex(x => x.c === c);
  function act(a) {
    if (!s) return; if (s.host) { handle(cid, a); return; }
    s.lastI = Math.max(s.lastI + 1, Date.now()); s.q = [...s.q, { i: s.lastI, a }].slice(-8); s.room.set({ q: s.q });
  }
  function handle(c, a) {
    const S = s.S, i = seatOf(c); if (i < 0 || !a || typeof a.t !== 'string') return; s.dirty = true;
    if (a.t === '_opt') { const o = s.def.opts.find(o => o.k === a.k); if (S.ph === 'lobby' && o?.v.some(v => v[0] === a.v)) S.opt[a.k] = a.v; return; }
    if (a.t === '_team') { const x = S.seats[i], to = 1 - (x.tm || 0); if (S.ph === 'lobby' && s.def.teams && S.seats.filter(y => y.tm === to).length < s.def.max / 2) x.tm = to; return; }
    if (a.t === '_lobby') { if (S.ph === 'end') { S.last = S.g?.sw != null ? { sw: S.g.sw } : null; S.ph = 'lobby'; S.g = null; S.seats = S.seats.filter(x => !x.bot && !x.gone); } return; }
    if (a.t === '_start' || a.t === '_again') {
      if (S.ph === 'play') return; if (S.g?.sw != null) S.last = { sw: S.g.sw };
      const here = folk().map(p => p.p.cid); let seats = S.seats.filter(x => x.bot && s.def.bots === 'fill' || here.includes(x.c)); for (const p of folk()) if (!seats.some(x => x.c === p.p.cid)) { const b = seats.findIndex(x => x.bot); const n = { c: p.p.cid, n: String(p.p.name || 'Player').slice(0, 14) }; if (b >= 0) seats[b] = n; else if (seats.length < s.def.max) seats.push(n); }
      const want = s.def.bots === 'count' ? S.opt.fill : s.def.bots === 'fill' ? s.def.min : 0; const names = U.rng(U.seed()).shuffle(s.def.names || BOT_NAMES); if (s.def.teams) seats = line(seats, Math.max(want, s.def.min), names); else while (seats.length < want) seats.push({ c: 'bot' + seats.length, n: s.def.id === 'chess' ? 'Bot' : names[seats.length], bot: 1 });
      if (seats.length < s.def.min && !(s.solo && s.def.bots === 'solo')) { S.ph = 'lobby'; S.g = null; S.seats = seats; return; }
      S.seats = seats; S.g = s.def.start(S); S.ph = 'play'; S.no++; return;
    }
    if (S.g) s.def.act(S, i, a, s.solo);
  }
  // Two-team games: even places are team 0, odd places team 1, with bots in the gaps.
  function line(seats, want, names) {
    const t = [[], []], out = []; for (const x of seats) if (!x.bot) { const q = x.tm ?? (t[0].length <= t[1].length ? 0 : 1); (t[q].length < s.def.max / 2 ? t[q] : t[1 - q]).push(x); } t.forEach((l, q) => l.forEach(x => { x.tm = q; }));
    const n = Math.max(want / 2, t[0].length, t[1].length); for (let i = 0; i < n; i++) for (const q of [0, 1]) out.push(t[q][i] || { c: 'bot' + out.length, n: names[out.length % names.length], bot: 1, tm: q }); return out;
  }
  const lighter = l => (l.filter(x => !x.bot && x.tm === 1).length < l.filter(x => !x.bot && x.tm !== 1).length ? 1 : 0);
  // Which bot a late joiner replaces: one on the side with fewer people.
  const spare = S => { if (!s.def.teams) return S.seats.findIndex(x => x.bot); const q = lighter(S.seats), i = S.seats.findIndex((x, j) => x.bot && j % 2 === q); return i >= 0 ? i : S.seats.findIndex(x => x.bot); };
  function seats(now) {
    const S = s.S, ps = folk(), here = new Map(ps.map(p => [p.p.cid, p]));
    for (let i = S.seats.length - 1; i >= 0; i--) {
      const x = S.seats[i]; if (x.bot) continue; const p = here.get(x.c);
      if (p) { const n = String(p.p.name || 'Player').slice(0, 14); if (x.gone || x.n !== n) { x.n = n; delete x.gone; s.dirty = true; } s.gone.delete(x.c); continue; }
      if (!s.gone.has(x.c)) s.gone.set(x.c, now); const t = now - s.gone.get(x.c);
      if (S.ph === 'lobby') { if (t > 1500) { S.seats.splice(i, 1); s.dirty = true; } }
      else if (s.def.live && S.ph === 'play') { if (t > 5000) { S.seats[i] = { c: 'bot' + i, n: x.n + ' (bot)', bot: 1, tm: x.tm }; s.dirty = true; } }
      else if (!x.gone && t > 10000) { x.gone = 1; s.dirty = true; }
    }
    for (const p of ps) if (seatOf(p.p.cid) < 0) {
      const n = { c: p.p.cid, n: String(p.p.name || 'Player').slice(0, 14) };
      if (S.ph === 'lobby') { if (S.seats.length < s.def.max) { if (s.def.teams) n.tm = lighter(S.seats); S.seats.push(n); s.dirty = true; } }
      else if (S.ph === 'play' && s.def.live) { const b = spare(S); if (b >= 0) { if (s.def.teams) n.tm = b % 2; S.seats[b] = n; } else if (s.def.join && S.seats.length < s.def.max) { S.seats.push(n); s.def.join(S, S.seats.length - 1); } s.dirty = true; }
      else if (S.ph === 'play') { const b = S.seats.findIndex(x => x.gone && now - (s.gone.get(x.c) || now) > 20000); if (b >= 0) { S.seats[b] = n; s.dirty = true; } }
    }
  }
  function hostStep(now, dt) {
    const S = s.S, inp = {}; seats(now);
    for (const p of folk()) {
      const c = p.p.cid; if (p.me) { inp[c] = s.inp; continue; } inp[c] = p.p.i && typeof p.p.i === 'object' ? p.p.i : {};
      for (const x of Array.isArray(p.p.q) ? p.p.q : []) if (x && x.i > (S.ack[c] || 0)) { S.ack[c] = x.i; s.dirty = true; try { handle(c, x.a); } catch (e) { console.warn('action', e); } }
    }
    if (S.g) { if (s.def.live) { const d = Math.min(dt, .25), n = Math.ceil(d / .02); for (let i = 0; i < n; i++) s.def.tick(S, d / n, inp); } else if (s.def.tick(S, dt, inp)) s.dirty = true; if (S.ph !== s.wasPh) { s.wasPh = S.ph; s.dirty = true; } }
    if (s.solo) return; const gap = s.def.live && S.ph === 'play' ? 48 : s.dirty ? 0 : 1000;
    if (now - s.pubAt >= gap) { s.pubAt = now; s.dirty = false; const here = new Set(folk().map(p => p.p.cid)); for (const c in S.ack) if (!here.has(c)) delete S.ack[c]; s.S.v = U.num(s.S.v) + 1; const w = clone(wire()); if (window.ARCADE_DEBUG) window.ARCADE_MAX = Math.max(window.ARCADE_MAX || 0, JSON.stringify(w).length); s.room.set({ s: w }); }
  }
  const view = () => ({
    S: s.S, host: s.host, solo: s.solo, seat: seatOf(cid), gotAt: s.gotAt, act,
    input(i) { const j = JSON.stringify(i); if (j === s.inJ) return; const now = performance.now(); s.inp = i; if (s.host) { s.inJ = j; return; } if (now - s.inAt < 33) return; s.inAt = now; s.inJ = j; s.room.set({ i }); },
    ents(k) {
      if (s.host || s.snaps.length < 2) return s.S.g[k]; const t = performance.now() - 110, n = s.snaps; let j = n.length - 1; while (j > 0 && n[j - 1].t > t) j--; const b = n[j], a = n[j - 1]; if (!a) return b.g[k];
      const q = U.clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1.3), m = new Map(a.g[k].map(o => [o.id, o]));
      return b.g[k].map(o => { const p = m.get(o.id); if (!p || Math.hypot(p.x - o.x, p.y - o.y) > 110) return o; const r = { ...o, x: p.x + (o.x - p.x) * q, y: p.y + (o.y - p.y) * q }; if (typeof o.z === 'number') r.z = p.z + (o.z - p.z) * q; for (const w of ['a', 't']) if (typeof o[w] === 'number') r[w] = p[w] + U.angDiff(p[w], o[w]) * q; return r; });
    },
  });

  // ---- main loop ---------------------------------------------------------
  let last = performance.now(), saveAt = 0;
  function run(now, paint) {
    const dt = Math.max(0, (now - last) / 1000); last = now; if (!s) { if (paint) { startDemo(); runDemo(now, Math.min(dt, .1)); } return; }
    if (!s.solo && !s.host && now - s.gotAt > 5000) sync();
    if (s?.host) hostStep(now, dt); if (paint) render(now, Math.min(dt, .1)); advert();
    if (now - saveAt > 1500) { saveAt = now; save(); }
  }
  const loop = now => { requestAnimationFrame(loop); try { run(Math.max(now, last), true); } catch (e) { console.error(e); } };
  setInterval(() => { const n = performance.now(); if (n - last > 220) try { run(n, false); } catch (e) { console.error(e); } }, 250);
  document.addEventListener('visibilitychange', () => { if (s) { s.room.set({ hid: document.hidden ? 1 : 0 }); sync(); } });
  const snap = () => (s && s.rdy ? { id: s.id, code: s.code, solo: s.solo, cid, S: wire(), t: Date.now() } : null);
  const save = () => { const d = snap(); if (d) store('sessionStorage', 'game', JSON.stringify(d)); };
  addEventListener('pagehide', () => { save(); if (s && !s.solo) s.room.leave(); });

  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

  // ---- lobby list --------------------------------------------------------
  function advert() { if (!Net.lobby) return; const ad = s && !s.solo && s.host ? { g: s.id, code: s.code, n: s.S.seats.filter(x => !x.bot).length, by: name, ph: s.S.ph } : null, j = JSON.stringify(ad); if (j !== lastAd) { lastAd = j; Net.lobby.set({ ad }); } }
  function rooms() {
    if (s) return; const list = (Net.lobby?.peers() || []).filter(p => !p.me && p.p?.ad && p.p.ad.g === ONLY && /^[A-Z]{4}$/.test(p.p.ad.code)).map(p => p.p.ad).slice(0, 8);
    const h = list.map(a => `<button data-join="${a.code}"><b>${U.esc(String(a.by).slice(0, 14))}</b><span>${U.num(a.n)} of ${G[a.g].max} players${a.ph === 'play' ? ', playing' : ''}</span></button>`).join(''), e = $('#open'); if (e._h !== h) { e._h = h; $('#openlist').innerHTML = h; e.hidden = !h; }
  }
  setInterval(rooms, 700);

  // ---- rendering ---------------------------------------------------------
  function note(t) { $('#note').textContent = t || ''; }
  function show() { document.body.dataset.view = s ? 'play' : 'hub'; $('#hub').hidden = !!s; $('#play').hidden = !s; if (s) { $('#rcode').textContent = s.solo ? 'Solo' : s.code; $('#chat').hidden = s.solo; $('#log').textContent = ''; $('#lobby')._h = $('#over')._h = null; $('#game').innerHTML = ''; } else { rooms(); lastAd = ''; advert(); } }
  function render(now, dt) {
    const S = s.S, lob = $('#lobby'), over = $('#over'), playing = S.g && S.ph !== 'lobby'; lob.hidden = playing; $('#game').hidden = !playing;
    if (!playing) { if (s.mounted >= 0) { s.def.unmount?.(); $('#game').innerHTML = ''; s.mounted = -1; } over.hidden = true; drawLobby(lob); startDemo(); runDemo(now, dt); return; }
    stopDemo(); if (s.mounted !== S.no) { if (s.mounted >= 0) s.def.unmount?.(); $('#game').innerHTML = ''; s.def.mount($('#game'), view()); s.mounted = S.no; if (S.ph === 'play') s.endAt = 0; }
    s.def.frame(view(), now, dt);
    if (S.ph === 'end' && !s.def.panelEnd) {
      if (!s.endAt) { s.endAt = now; const r = s.def.result(S); if (s.id !== 'escape') Sound.play(r.win === seatOf(cid) || r.team === seatOf(cid) % 2 ? 'win' : 'good'); }
      const r = s.def.result(S), h = `<div class="card"><h2 tabindex="-1">${U.esc(r.title)}</h2>${r.text ? `<p>${U.esc(r.text)}</p>` : ''}${r.rows ? `<table><thead><tr>${r.head.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${r.rows.map(x => `<tr${x[0] === seatOf(cid) ? ' class="me"' : ''}><td><i style="background:${s.def.color?.(x[0]) || PLAYER_COLORS[x[0]] || '#888'}"></i>${U.esc(x[1])}</td>${x.slice(2).map(v => `<td>${U.num(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}<div class="row"><button class="go" data-a="_again">Play again</button><button data-a="_lobby">Settings</button><button data-a="quit">Leave</button></div></div>`;
      over.hidden = now - s.endAt < 500; if (over._h !== h) over.innerHTML = over._h = h;
    } else { over.hidden = true; s.endAt = 0; }
  }
  function drawLobby(el) {
    const S = s.S, d = s.def, n = S.seats.length, waiting = !s.rdy, bots = d.bots === 'count' ? S.opt.fill >= d.min : d.bots === 'fill' || (s.solo && d.bots === 'solo'), can = n >= d.min || bots;
    const h = `<div class="card">${s.solo ? '' : `<p class="lead">Room code</p><div class="code"><strong>${s.code}</strong><button class="go" data-a="copy">Send the link</button></div><p class="hint">Or your friend can open pramodsoni.in/games/classic-pool and type this code.</p>`}
      <h3>Players, ${n} of ${d.max}</h3>${d.teams ? `<div class="teams">${[0, 1].map(q => `<div><b><i style="background:${d.color(q)}"></i>${Desi.TEAM[q]}</b>${S.seats.filter(x => (x.tm || 0) === q).map(x => `<span>${U.esc(x.n)}${x.c === cid ? ' (you)' : ''}</span>`).join('') || '<span class="none">Bots for now</span>'}</div>`).join('')}</div><button class="line" data-a="_team"${n ? '' : ' disabled'}>Switch team</button>` : `<ul class="who">${S.seats.map((x, i) => `<li><i style="background:${PLAYER_COLORS[i]}"></i>${U.esc(x.n)}${x.c === cid ? ' (you)' : ''}</li>`).join('') || '<li>Connecting…</li>'}</ul>`}
      ${d.opts.map(o => `<label for="o-${o.k}">${o.label}<select id="o-${o.k}" data-k="${o.k}">${o.v.map(([v, t]) => `<option value="${v}"${S.opt[o.k] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`).join('')}
      <div class="row"><button class="go big" data-a="_start"${can && !waiting ? '' : ' disabled'}>${can ? (n < d.min && d.bots !== 'solo' ? 'Start with bots' : 'Start') : `Waiting for ${d.min - n} more`}</button></div></div>
      <div class="how"><h2>How to play</h2><ul>${d.how.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
    if (el._h !== h && !el.contains(document.activeElement?.closest?.('select'))) { const k = document.activeElement?.dataset?.a; el.innerHTML = el._h = h; if (k) el.querySelector(`[data-a="${k}"]`)?.focus(); }
  }
  function say(who, t) { if (!t) return; const d = document.createElement('p'), b = document.createElement('b'); b.textContent = who + ': '; d.append(b, t); const l = $('#log'); l.append(d); while (l.children.length > 60) l.firstChild.remove(); l.scrollTop = 1e6; const c = $('#chat'); if (who !== 'You' && !c.open) { s.unread = (s.unread || 0) + 1; $('#unread').textContent = s.unread; } }

  // ---- entering rooms ----------------------------------------------------
  const WHY = { full: 'That room is full.', net: 'Could not connect. Check the internet and try again. Some school networks block it.', slow: 'Found the room but could not connect. Try the same Wi-Fi as your friend, or mobile data.' };
  const ready = () => ['online', 'tabs'].includes(Net.mode);
  async function create(id) {
    if (!ready() || joining) return; Sound.wake(); joining = 'new'; note('Making a room…'); const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => LET[b % 20]).join('');
    try { const r = await Net.join(code, 'new'); joining = null; note(''); begin(r, id, code); } catch (e) { joining = null; if (e.message === 'taken') return create(id); note(WHY.net); }
  }
  async function join(code, S0 = null, id0 = null) {
    code = code.toUpperCase().replace(/[^A-Z]/g, ''); if (code.length !== 4) return note('A room code has four letters.'); if (!ready()) return note('Not connected yet. Try again in a moment.'); if (joining) return;
    joining = code; note(`Looking for room ${code}…`); let r; try { r = await Net.join(code, S0 ? 'back' : 'join'); } catch (e) { joining = null; return note(e.message === 'none' ? `Nobody is in room ${code}. Check the code, and ask your friend to keep the page open.` : WHY[e.message] || WHY.net); }
    const t0 = Date.now(), limit = S0 ? 3500 : 7000; let ps = []; while (Date.now() - t0 < limit) { ps = r.peers().filter(p => !p.me && G[p.p?.game] && p.p.cid); if (ps.some(p => p.p.rdy) && Date.now() - t0 > 400) break; await new Promise(f => setTimeout(f, 120)); }
    joining = null;
    if (!ps.length) { if (S0 && G[id0]) { note(''); return begin(r, id0, code, { S: S0 }); } r.leave(); return note(WHY.slow); }
    if (ps.some(p => p.p.cid === cid)) { cid = Net.newId(); store('sessionStorage', 'cid', cid); }
    note(''); const top = ps.sort((a, b) => U.num(a.p.rank) - U.num(b.p.rank)); begin(r, top[0].p.game, code, { rank: Math.max(...ps.map(p => U.num(p.p.rank))) + 1 });
  }
  const solo = id => { Sound.wake(); begin(Net.solo(), id, 'SOLO', { solo: true }); };

  // ---- events ------------------------------------------------------------
  $('#name').value = name; $('#name').addEventListener('input', e => { name = e.target.value.trim().slice(0, 14) || 'Player'; store('localStorage', 'name', name); });
  $('#joinform').addEventListener('submit', e => { e.preventDefault(); Sound.wake(); join($('#code').value); });
  $('#hub').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('new' in b.dataset) create(ONLY); if ('solo' in b.dataset) solo(ONLY); if (b.dataset.join) { Sound.wake(); join(b.dataset.join); } });
  async function copy(b) { const url = 'https://pramodsoni.in/games/classic-pool/#room-' + s.code.toLowerCase(); try { if (navigator.share) return await navigator.share({ title: 'Classic Pool', text: 'Play Classic Pool with me. Room code ' + s.code, url }); await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Type the code instead'; } }
  $('#play').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b || !s || b.closest('#game')) return; Sound.wake(); const a = b.dataset.a; if (a === 'copy') copy(b); else if (a === 'quit') quit(); else act({ t: a }); });
  $('#leave').addEventListener('click', () => quit());
  $('#play').addEventListener('change', e => { const x = e.target.closest('select[data-k]'); if (x) { act({ t: '_opt', k: x.dataset.k, v: +x.value }); x.blur(); } });
  $('#chatform').addEventListener('submit', e => { e.preventDefault(); const i = $('#msg'), t = i.value.trim().slice(0, 160); if (!t || !s) return; s.mine = [...s.mine, [Math.max(Date.now(), (s.mine.at(-1)?.[0] || 0) + 1), t]].slice(-3); s.room.set({ c: s.mine }); i.value = ''; sync(); });
  $('#chat').addEventListener('toggle', () => { if (s) s.unread = 0; $('#unread').textContent = ''; if ($('#chat').open) $('#msg').focus(); });
  const mute = () => { $('#sound').textContent = Sound.on ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', Sound.on); }; Sound.on = store('localStorage', 'sound') !== '0'; mute();
  $('#sound').addEventListener('click', () => { Sound.on = !Sound.on; store('localStorage', 'sound', Sound.on ? '1' : '0'); Sound.wake(); mute(); });
  addEventListener('hashchange', () => { const m = /^#room-([a-z]{4})$/i.exec(location.hash); if (m && s?.code !== m[1].toUpperCase()) { if (s) quit(); join(m[1]); } });

  let tried = false;
  function arrive() {
    const m = /^#room-([a-z]{4})$/i.exec(location.hash), want = m?.[1].toUpperCase(), r = resume;
    if (tried || s) return; if (r && r.solo && !want) { tried = true; return begin(Net.solo(), r.id, 'SOLO', { solo: true, S: thaw(r) }); }
    if (!ready()) { if (want || (r && !r.solo)) note(Net.mode === 'offline' ? 'This browser cannot play online.' : `Connecting to room ${want || r.code}…`); return; }
    tried = true; if (r && !r.solo && (!want || want === r.code)) return join(r.code, thaw(r), r.id); if (want) join(want);
  }
  const thaw = r => { const S = clone(r.S); if (S.g && G[r.id].unpack) S.g = G[r.id].unpack(S.g); return S; };
  Net.onStatus(() => {
    const m = Net.mode; $('#net').textContent = { connecting: s ? 'Reconnecting…' : 'Connecting…', online: '', offline: 'Bot games only' }[m]; $('#net').dataset.m = m;
    document.querySelectorAll('[data-new],#joinform button').forEach(b => { b.disabled = !ready(); }); $('#why').hidden = m !== 'offline'; if (m === 'online' || m === 'tabs') { Net.lobby?.set({ hi: 1 }); lastAd = ''; } arrive();
  });
  function boot(d) {
    let r = d?.id ? d : null; if (!r) try { r = JSON.parse(store('sessionStorage', 'game') || 'null'); } catch { r = null; }
    if (r && G[r.id] && r.S && Date.now() - r.t < 15 * 60000) { resume = r; if (r.cid) { cid = r.cid; store('sessionStorage', 'cid', cid); } }
    arrive(); requestAnimationFrame(loop); Net.init();
  }
  
  boot();
}
