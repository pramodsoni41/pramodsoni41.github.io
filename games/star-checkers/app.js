// Turns, menus, sound, computer players and online play.
{
  const { Game, SEATS, replay, think, near, pos } = StarCore, $ = i => document.getElementById(i), show = (i, v = true) => { $(i).hidden = !v; }, NAMES = Worlds.names;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('starhop.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('starhop.' + k, JSON.stringify(v)); } catch { } } };
  const opt = Object.assign({ sound: true, world: 'lake', n: 2, level: 1 }, store.get('opt', {})), saveOpt = () => store.set('opt', opt);

  // ---- sound, all synthesised: struck glass on a rising scale, one note higher with every hop
  let ac, noise, out; const A = () => { if (!opt.sound) return null; try { if (!ac) { ac = new (window.AudioContext || webkitAudioContext)(); out = ac.createGain(); const d = ac.createDelay(1), f = ac.createGain(), w = ac.createGain(), lp = ac.createBiquadFilter(); d.delayTime.value = .19; f.gain.value = .34; w.gain.value = .3; lp.type = 'lowpass'; lp.frequency.value = 2600; out.connect(ac.destination); out.connect(d); d.connect(lp); lp.connect(f).connect(d); lp.connect(w).connect(ac.destination); } if (ac.state === 'suspended') ac.resume().catch(() => { }); } catch { return null; } return ac; };
  function tone(f, to, d, type = 'sine', v = .2, at = 0) { const c = A(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .02); }
  function hiss(f, to, d, v = .2, at = 0) { const c = A(); if (!c) return; if (!noise) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = noise.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + d); }
  const BASE = { lake: 392, bloom: 440, orrery: 330, frost: 523 }, glass = (st, v = .2, at = 0) => { const f = BASE[opt.world] * 2 ** (st / 12); tone(f, f, .75, 'sine', v, at); tone(f * 2.76, f * 2.76, .3, 'sine', v * .32, at); tone(f * 5.4, f * 5.4, .12, 'sine', v * .16, at); };
  const SFX = { land: st => { glass(st || 0); hiss(2400, 900, .04, .16); tone(190, 90, .07, 'sine', .22); }, duck: () => tone(520, 380, .09, 'sine', .05), home: () => [12, 16, 19, 24].forEach((s, i) => glass(s, .11, .05 + i * .07)), pick: () => { glass(12, .07); hiss(1800, 3200, .06, .05); }, win: () => [0, 4, 7, 12, 7, 12, 16, 19, 24].forEach((s, i) => glass(s, .16, i * .13)), boom: () => { hiss(900, 120, .5, .16); tone(150, 45, .4, 'sine', .18); for (let i = 0; i < 6; i++) tone(1400 + Math.random() * 2200, 900, .18, 'sine', .025, .1 + Math.random() * .5); }, join: () => [0, 7, 12].forEach((s, i) => glass(s, .13, i * .1)), say: () => glass(19, .08) };
  const sfx = (n, p) => SFX[n] && SFX[n](p);

  // ---- the match on screen
  let g = new Game(2), mode = null, me = 0, bots = [], level = 1, seed = 1, sel = -1, legal = [], jobs = [], run = 0, told = false, thinking = 0, cur = 60, keys = false, noteT;
  const human = s => mode === 'online' ? !!(net.g && net.g.s[s] && !(net.g.q[s] & 1)) : !bots[s], begun = () => mode !== 'online' || !!(net.g && net.g.go);
  const mine = () => mode === 'share' ? g.turn : me, watching = () => mode === 'online' && seat() < 0, quit = () => mode === 'online' && net.g && net.g.x >= 0;
  const canMove = () => mode && begun() && !g.over && !quit() && !jobs.length && !run && !watching() && g.turn === mine() && human(g.turn);
  const say = t => { $('live').textContent = t; }, note = (t, ms = 3200) => { $('note').textContent = t; show('note', !!t); clearTimeout(noteT); if (t && ms) noteT = setTimeout(() => show('note', false), ms); };
  const nameOf = s => NAMES[g.camps[s]], isMe = s => mode !== 'share' && s === me && !watching();

  function pick(i) { sel = i; legal = i < 0 ? [] : g.dests(i); Stage.mark('pick', i < 0 ? [] : [i]); Stage.mark('move', legal); if (i >= 0) { sfx('pick'); if (!legal.length) note('That marble has nowhere to go yet', 1500); } }
  function choose(h) { if (!canMove()) return pick(-1); if (h.hole >= 0 && legal.includes(h.hole)) return commit(sel, h.hole); const i = g.b[h.marble] === g.turn ? h.marble : g.b[h.hole] === g.turn ? h.hole : -1; pick(i === sel ? -1 : i); }
  Stage.canPick = h => canMove() && (legal.includes(h.hole) || g.b[h.marble] === g.turn);
  function commit(f, t) { pick(-1); if (!advance(f + '-' + t)) return false; if (mode === 'online') { net.g.m = g.moves; push(); } keep(); return true; }
  function advance(u) { const r = g.play(...u.split('-').map(Number)); if (!r) return false; jobs.push(r); thinking++; work(); return true; }
  async function work() {
    if (run) return; const id = run = {}; while (jobs.length) { const r = jobs[0]; Stage.mark('last', []); draw(); try { await Stage.play(r); } catch (e) { console.error(e); Stage.sync(g.b); jobs.length = 1; } if (run !== id) return; jobs.shift(); Stage.mark('last', [r.f, r.t]); say(nameOf(r.s) + (r.hops ? ', ' + r.hops + (r.hops > 1 ? ' hops' : ' hop') : ' steps') + '. ' + (g.over ? '' : nameOf(g.turn) + ' to move.')); if (r.hops > 3) note(r.hops + ' hops in one go!', 1700); if (r.won && !g.over) { note(nameOf(r.s) + ' is home' + (g.done[0] === r.s ? ' first!' : '!'), 4200); Stage.finale(r.s); } }
    run = 0; draw(); next();
  }
  function next() { if (run || jobs.length || !mode) return; if (g.over || quit()) return finish(); if (begun() && !human(g.turn)) reply(); }
  function reset(n, moves = []) { run = 0; jobs = []; told = false; thinking++; g = replay(n, moves) || new Game(n); Stage.seats(g.camps); Stage.sync(g.b); pick(-1); const l = g.log[g.log.length - 1]; Stage.mark('last', l ? [l.f, l.t] : []); Stage.mark('cursor', []); show('box', false); draw(); }

  // ---- computer players think in a worker. Online, every page works out the same move by itself, so nobody has to host
  let brain; try { brain = new Worker('core.js'); brain.onerror = e => { e.preventDefault(); brain = null; thinking++; next(); }; } catch { brain = null; }
  function reply() { const id = ++thinking, t0 = Date.now(), n = g.log.length, lv = mode === 'online' ? 1 : level, sd = mode === 'online' ? [...net.g.c].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) : seed, done = u => setTimeout(() => { if (id !== thinking || g.log.length !== n || !u || human(g.turn) || !begun() || quit()) return; advance(u); if (mode === 'online') { net.g.m = g.moves; push(); } keep(); }, Math.max(0, (Stage.hurry ? 60 : 520) - (Date.now() - t0))); draw(); if (brain) { brain.onmessage = e => { if (e.data.id === id) done(e.data.move); }; brain.postMessage({ id, n: g.n, moves: g.moves, level: lv, seed: sd }); } else setTimeout(() => { if (id === thinking) done(think(g, lv, sd)); }, 30); }
  const keep = () => { if (mode !== 'online') store.set('local', g.over || !mode ? null : { mode, me, level, bots, seed, n: g.n, m: g.moves }); };

  function finish() {
    if (told) return; told = true; keep(); const w = quit() ? 1 - net.g.x : g.done[0], solo = mode === 'share' || watching(), place = g.done.indexOf(me), now = g; if (quit() || g.n === 2 || g.done.length === g.n) Stage.finale(quit() ? w : g.log[g.log.length - 1].won ? g.log[g.log.length - 1].s : w); draw(); Stage.turn(-1);
    setTimeout(() => { if (g !== now || !mode) return; const nth = ['first', 'second', 'third', 'fourth', 'fifth', 'last'], won = w === me; ask(solo ? nameOf(w) + ' wins!' : won ? 'You win!' : quit() || g.n === 2 ? 'So close!' : 'You came ' + (place === g.n - 1 ? 'last' : nth[place]), quit() ? (won ? 'Your opponent left the game.' : 'You left this one early.') : g.n === 2 ? (solo || won ? 'All ten marbles home in ' + g.took[w] + ' turns.' : nameOf(w) + ' got all ten marbles home first.') : g.done.map((s, i) => (i + 1) + '. ' + nameOf(s) + (isMe(s) ? ' (you)' : '')).join('  '), [mode === 'online' ? (watching() ? null : ['Rematch', rematch]) : ['Play again', () => start(mode, g.n, level)], ['Look at the board', () => { }], ['Menu', menu]].filter(Boolean)); }, 3400);
  }
  function start(md, n, lv = 1) { leave(); mode = md; me = 0; level = lv; seed = 1 + Math.random() * 1e6 | 0; bots = Array.from({ length: n }, (_, i) => md === 'ai' && i > 0); show('menu', false); reset(n); Stage.view(0); draw(); keep(); note(md === 'share' ? 'Coral goes first. Take turns round the board.' : 'You are Coral. Reach the far side of the star.', 4200); }

  // ---- what is drawn around the board
  function draw() {
    const on = !!mode; show('seats', on); show('bar', on); if (!on) return; const S = $('seats'), turn = jobs.length ? jobs[0].s : g.turn, w = Stage.world, live = !g.over && !quit() && begun(); S.dataset.n = g.n; while (S.children.length > g.n) S.lastChild.remove();
    for (let i = 0; i < g.n; i++) {
      let e = S.children[i]; if (!e) { e = document.createElement('div'); e.innerHTML = '<i></i><span><b></b><small></small></span><em hidden></em>'; S.append(e); } const c = w.marble.sides[g.camps[i]], done = g.done.indexOf(i), home = g.home(i); e.className = live && turn === i ? 'on' : ''; e.style.setProperty('--a', c[0]); e.style.setProperty('--b', c[1]); e.firstChild.style.setProperty('--p', home * 36 + 'deg');
      let n = nameOf(i), s = home + ' of 10 home'; if (mode === 'online') { const p = net.g.s[i]; n = p ? p.n + (seat() === i ? ' (you)' : '') : net.g.go ? 'Computer' : 'Open seat'; if (!net.g.go) s = nameOf(i); else if (p && net.g.q[i] & 1) s = 'Computer is playing'; else if (p && seat() !== i && !here(p)) s = 'Away'; } else if (mode === 'ai') n = i === me ? 'You' : nameOf(i); if (done >= 0 && !(g.n === 2 && done)) s = ['Home first!', 'Home second', 'Home third', 'Home fourth', 'Home fifth', 'Last'][done]; else if (live && turn === i && !human(i) && !jobs.length) s = 'Thinking…';
      e.querySelector('b').textContent = n; e.querySelector('small').textContent = s;
    }
    Stage.turn(live && !jobs.length ? g.turn : -1); const play = mode === 'online' && !watching() && live; show('bUndo', mode !== 'online'); $('bUndo').disabled = !g.log.length; show('bSay', mode === 'online' && !watching()); show('bQuit', play); show('bGo', mode === 'online' && !net.g.go && seat() >= 0); show('bCode', mode === 'online' && !net.g.go);
    const m = play && net.g.q[seat()] & 1; show('bBack', !!m); if (m) show('bQuit', false); const away = play && human(g.turn) && g.turn !== seat() && g.n > 2 && !here(net.g.s[g.turn]) ? g.turn : -1; show('bCover', away >= 0); $('bCover').onclick = () => { if (away >= 0) { net.g.q[away] |= 1; push(); next(); } }; room();
  }
  function room() { // keep the board clear of whatever is on screen
    const r = i => $(i).hidden ? null : $(i).getBoundingClientRect(), wide = innerWidth > 820 || (innerHeight <= 520 && innerWidth > 520), menuOn = !$('menu').hidden; if (menuOn) { const c = $('menu').firstElementChild.getBoundingClientRect(); Stage.inset = wide ? { l: 10, t: 50, r: innerWidth - c.left + 10, b: 20 } : { l: 0, t: 50, r: 0, b: Math.min(innerHeight * .62, innerHeight - c.top) }; return; }
    const s = r('seats'), b = r('bar'), side = wide && s && s.width < innerWidth * .4; Stage.inset = { l: side ? s.right : 6, r: side ? 40 : 6, t: side ? 24 : s ? s.bottom + 4 : 70, b: b ? innerHeight - b.top + (side ? -10 : 4) : 20 };
  }
  function ask(title, text, buttons, code) { $('boxT').textContent = title; $('boxP').textContent = text; show('boxP', !!text); $('boxC').textContent = code || ''; show('boxC', !!code); const B = $('boxB'); B.textContent = ''; buttons.forEach(([t, f], i) => { const b = document.createElement('button'); b.textContent = t; if (!i) b.className = 'go'; b.onclick = () => { show('box', false); $('view').focus({ preventScroll: true }); f(); }; B.append(b); }); show('box'); B.firstChild.focus({ preventScroll: true }); }
  function page(p) { for (const i of ['pMain', 'pNew', 'pOn', 'pWorld', 'pHow']) show(i, i === p); if (p === 'pOn') lobby(); room(); }
  function menu() { show('mBack', !!mode); page('pMain'); show('menu'); show('seats', false); show('bar', false); Stage.view(0, true); room(); }
  function shut() { show('menu', false); if (mode) { Stage.view(g.camps[mode === 'share' ? 0 : Math.max(0, me)]); draw(); } }

  // ---- worlds. Only this screen changes, so friends online can each play in their own
  function wear() { const r = document.documentElement.style, w = Stage.world, u = w.ui; ['--deep', '--deeper', '--go', '--gold', '--card', '--ink2'].forEach((k, i) => r.setProperty(k, u[i])); $('line').textContent = w.line; $('mWorld').querySelector('b').textContent = w.name; document.querySelectorAll('#ws button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === w.id)); }
  function travel(id) { opt.world = id; saveOpt(); const last = g.log[g.log.length - 1], p = jobs.length; if (p) { run = 0; jobs = []; } pick(-1); $('ws').inert = true; setTimeout(() => { Stage.dress(id, g.b); if (last) Stage.mark('last', [last.f, last.t]); wear(); draw(); if (!$('menu').hidden) { show('seats', false); show('bar', false); room(); } $('ws').inert = false; sfx('join'); if (p) next(); }, 30); }
  for (const w of Worlds) { const b = document.createElement('button'), i = document.createElement('img'), n = document.createElement('span'); b.dataset.id = w.id; i.src = 'world-' + w.id + '.jpg'; i.alt = ''; i.width = 320; i.height = 200; n.textContent = w.name; b.append(i, n); b.onclick = () => { if (w.id !== opt.world) travel(w.id); }; $('ws').append(b); }

  // ---- online play. A game is a list of moves plus its seats. Every page publishes the copy it holds, live to whoever
  // is here and to the shared store; any two copies merge the same way whatever the order, so nobody can fall out of step.
  const net = { room: null, g: null, code: '', role: '', turn: 0, busy: '', why: '', said: {}, sig: '' };
  let pid; try { pid = sessionStorage.getItem('starhop.pid'); } catch { } const newId = () => { pid = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('starhop.pid', pid); } catch { } }; if (!pid) newId();
  const any = a => a[Math.random() * a.length | 0]; let nick = store.get('nick', '') || any(['Comet', 'Lumen', 'Willow', 'Saffron', 'Pebble', 'Marina', 'Juno', 'Cedar']) + ' ' + any(['Finch', 'Lark', 'Otter', 'Heron', 'Fox', 'Moth', 'Wren', 'Hare']); $('nick').value = nick;
  const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').slice(0, n) : '', isCode = c => typeof c === 'string' && /^[A-Z]{4}$/.test(c);
  const peers = () => net.room ? net.room.peers().filter(p => !p.sameTab) : [], here = p => peers().some(q => q.presence.pid === p.i && q.presence.g && net.g && q.presence.g.c === net.g.c && performance.now() - q.heard < 9000);
  const seat = () => net.g ? net.g.s.findIndex(p => p && p.i === pid) : -1;
  // Anything from outside is checked field by field before use
  function clean(x) {
    if (!x || typeof x !== 'object' || !isCode(x.c) || !SEATS[x.n]) return null; const n = x.n, s = Array.from({ length: n }, (_, i) => { const p = Array.isArray(x.s) ? x.s[i] : null; return p && typeof p === 'object' && typeof p.i === 'string' ? { i: text(p.i, 20), u: typeof p.u === 'string' ? p.u.slice(0, 120) : null, n: text(p.n, 18) || 'Someone', t: +p.t || 0 } : null; });
    const m = typeof x.m === 'string' ? x.m.split(' ').filter(Boolean) : Array.isArray(x.m) ? x.m : []; if (m.length > 1500 || !m.every(u => /^\d{1,3}-\d{1,3}$/.test(u))) return null; return { c: x.c, n, s, m, go: x.go ? 1 : 0, q: Array.from({ length: n }, (_, i) => { const v = Array.isArray(x.q) ? x.q[i] : 0; return Number.isInteger(v) && v > 0 && v < 1e4 ? v : 0; }), x: Number.isInteger(x.x) && x.x >= 0 && x.x < n ? x.x : -1, r: isCode(x.r) ? x.r : '', t: +x.t || 0, u: +x.u || 0 };
  }
  const pack = x => ({ c: x.c, n: x.n, s: x.s, m: x.m.join(' '), go: x.go, q: x.q, x: x.x, r: x.r, t: x.t });
  function merge(a, b) { // the longer list of moves wins, then the one that sorts first: the same answer on every page
    if (a.n !== b.n) return a; const am = a.m.join(' '), bm = b.m.join(' '), m = b.m.length > a.m.length || (b.m.length === a.m.length && bm < am) ? b.m : a.m; return { c: a.c, n: a.n, m, s: a.s.map((p, i) => { const q = b.s[i]; return !p ? q : !q ? p : q.i === p.i ? p : q.t < p.t || (q.t === p.t && q.i < p.i) ? q : p; }), go: a.go || b.go, q: a.q.map((v, i) => Math.max(v, b.q[i])), x: Math.max(a.x, b.x), r: a.r && b.r ? (a.r < b.r ? a.r : b.r) : a.r || b.r, t: Math.min(a.t || b.t, b.t || a.t), u: Math.max(a.u, b.u) };
  }
  function take(raw) { // a copy of the current game arrived
    const x = clean(raw); if (!x || !net.g || x.c !== net.g.c) return; const old = net.g, was = JSON.stringify(pack(old)), sat = seat(); let n = merge(old, x); if (n.m !== old.m && !replay(n.n, n.m)) n = { ...n, m: old.m }; if (n.s.every(Boolean)) n.go = 1; net.g = n; if (JSON.stringify(pack(n)) === was) return;
    let s = seat(); if (sat >= 0 && s < 0) { const f = n.s.findIndex(p => !p); if (f >= 0) { n.s[f] = sit(); if (n.s.every(Boolean)) n.go = 1; s = f; setTimeout(push); } } if (s >= 0 && s !== me) { me = s; if ($('menu').hidden) Stage.view(g.camps[me]); }
    const same = old.m.every((u, i) => u === n.m[i]), fresh = n.m.slice(old.m.length); if (!same || fresh.length > 4) reset(n.n, n.m); else if (fresh.length) { if (sel >= 0) pick(-1); fresh.forEach(advance); }
    if (!old.go && n.go) opened(); else n.s.forEach((p, i) => { if (p && !old.s[i] && i !== s) { sfx('join'); note(p.n + ' joined as ' + NAMES[g.camps[i]]); } }); if (n.r && !old.r && seat() >= 0) invited(); present(); remember(); draw(); next();
  }
  function opened() { show('box', false); sfx('join'); if (!watching()) note('You are ' + NAMES[g.camps[me]] + '. ' + (g.turn === me ? 'You go first!' : nameOf(g.turn) + ' goes first.'), 4200); }
  const present = () => { if (net.room) net.room.presence({ pid, nick, g: net.g ? pack(net.g) : null }).catch(() => { }); };
  const push = () => { present(); remember(); draw(); };

  // The match is kept on this device, so a closed page or a dropped link can be picked up again. A lock marks the tab that is playing.
  const parse = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };
  function remember() { if (mode !== 'online' || !net.g || seat() < 0) return; const v = { code: net.code, role: net.role, pid, g: pack(net.g), at: Date.now() }; store.set('online', v); try { sessionStorage.setItem('starhop.online', JSON.stringify(v)); } catch { } }
  let unlock = null; function lock() { if (!navigator.locks) return; if (unlock) unlock(); navigator.locks.request('starhop-' + pid, { ifAvailable: true }, () => new Promise(r => { unlock = r; })).catch(() => { }); }
  const inUse = async id => { try { return (await navigator.locks.query()).held.some(l => l.name === 'starhop-' + id); } catch { return false; } };
  async function kept() { for (const v of [parse(sessionStorage, 'starhop.online'), store.get('online', null)]) { if (!v || !isCode(v.code) || typeof v.pid !== 'string' || Date.now() - v.at > 864e5) continue; const x = clean(v.g), q = x && replay(x.n, x.m); if (!q || x.x >= 0 || q.over || await inUse(v.pid)) continue; return { ...v, g: x }; } return null; }

  const hash = h => { try { if (location.hash.slice(1) !== h) location.hash = h; } catch { } }, wait = ms => new Promise(r => setTimeout(r, ms));
  const reason = (e, c) => ({ none: 'No game has the code ' + c + ' right now. Check the letters, and ask your friend to keep the page open.', full: 'That room is full.', slow: 'Found the game but could not connect. Try the same Wi-Fi as your friend, or mobile data.' })[e.message] || 'Could not connect. Check the internet and try again. Some school networks block it.';
  const status = (busy, why = '') => { net.busy = busy; net.why = why; lobby(); };
  // link: a freshly opened room. Without one, the same room goes on to its next game
  function enter(x, link) { if (link) { leave(); Object.assign(net, link, { said: {} }); net.room.onPeers(hear); lock(); } mode = 'online'; net.g = x; const s = seat(); me = Math.max(0, s); show('menu', false); reset(x.n, x.m); Stage.view(g.camps[me]); hash('g-' + net.code.toLowerCase()); present(); remember(); draw(); next(); }
  function leave() { net.turn++; net.busy = net.why = ''; if (unlock) unlock(); unlock = null; if (net.room) net.room.leave(); if (net.g) { net.g = null; hash('home'); } net.room = null; net.code = net.role = net.sig = ''; }
  const sit = () => ({ i: pid, u: null, n: nick, t: Date.now() }), code = () => Array.from({ length: 4 }, () => any([...'BCDFGHJKLMNPRSTVWXZ'])).join('');
  async function host() {
    if (net.busy || !window.siteRoom) return; const turn = ++net.turn, n = opt.n; status('Opening the room…'); let c, room = null, err = Error('net');
    for (let k = 0; k < 4 && !room; k++) { c = code(); try { room = await siteRoom.join(c, 'host'); } catch (e) { err = e; if (e.message !== 'taken') break; } }
    if (turn !== net.turn) return room && room.leave(); if (!room) return status('', reason(err, c)); status(''); if (await inUse(pid)) newId();
    const s = Array(n).fill(null); s[0] = sit(); enter(clean({ c, n, s, t: Date.now() }), { room, code: c, role: 'host' }); push(); invite();
  }
  async function share() { const url = 'https://pramodsoni.in/games/star-checkers/#g-' + net.code.toLowerCase(); try { if (navigator.share) await navigator.share({ title: 'Moonwick Star Checkers', text: 'Play star checkers with me. Room code ' + net.code, url }); else { await navigator.clipboard.writeText(url); note('Link copied. Send it to your friends.'); } } catch (e) { if (e.name !== 'AbortError') note('Your code is ' + net.code, 9000); } if (net.g && !net.g.go && $('menu').hidden) invite(); }
  const invite = () => ask('Your room code', 'Send your friends the link. Or they can open pramodsoni.in/games/star-checkers, pick Play friends online and type this code. ' + (net.g.n === 2 ? 'The game begins when they join.' : 'The game begins when every seat is taken, or let the computer fill the rest.'), [['Send the link', share], ['Wait here', () => { }]], net.code);
  const open = async (c, role) => { // whoever comes back first answers for the code; the others link to them
    for (let k = 0; ; k++) try { return { room: await siteRoom.join(c, role), role }; } catch (e) { const m = e.message; if (k > 3 || (m !== 'none' && m !== 'taken')) throw e; role = m === 'none' ? 'host' : 'guest'; if (k) await wait(500 + Math.random() * 900); }
  };
  async function join(c) {
    c = String(c).toUpperCase().trim(); if (!isCode(c)) return status('', 'A room code is four letters.'); if (net.busy || !window.siteRoom) return; if (mode === 'online' && net.code === c) { show('menu', false); return draw(); }
    const turn = ++net.turn; status('Looking for the game…'); const old = await kept(), mineToo = old && old.code === c ? old : null; let room = null, role = 'guest', x = null, err;
    try {
      if (mineToo) ({ room, role } = await open(c, mineToo.role)); else room = await siteRoom.join(c, 'guest');
      if (role === 'host') x = mineToo.g; else x = await new Promise(ok => { const look = () => { const h = room.peers().find(p => p.peer === 'h'), y = h && clean(h.presence.g); if (y && replay(y.n, y.m)) ok(y); }; room.onPeers(look); look(); setTimeout(() => ok(null), 8000); }); if (x && mineToo && mineToo.g.c === x.c) x = merge(x, mineToo.g);
    } catch (e) { err = e; }
    if (turn !== net.turn) return room && room.leave(); if (!room || !x) { if (room) room.leave(); return status('', reason(err || Error('slow'), c)); } status('');
    if (mineToo) { pid = mineToo.pid; try { sessionStorage.setItem('starhop.pid', pid); } catch { } } else if (await inUse(pid)) newId();
    enter(x, { room, code: c, role }); if (seat() >= 0) return note('You are back in the game'); const f = net.g.s.findIndex(p => !p); if (f < 0 || g.over || x.x >= 0) return note('Every seat is taken, so you are watching');
    net.g.s[f] = sit(); me = f; const began = net.g.go; if (net.g.s.every(Boolean)) net.g.go = 1; thinking++; Stage.view(g.camps[me]); push(); if (net.g.go && !began) opened(); else { sfx('join'); note('You are ' + NAMES[g.camps[me]] + (began ? ', taking over from the computer' : ''), 4200); } next();
  }
  // Our link broke, or the host's device is asleep: keep trying the same room. Everyone holds the whole game, so anybody can open it again
  async function lost() {
    if (net.fixing) return; net.fixing = true; const turn = net.turn; net.room.leave(); note('Connection lost. Joining again…', 0); draw();
    for (let i = 0; i < 90; i++) {
      await wait(i ? 3000 : 500 + Math.random() * 1500); if (turn !== net.turn) break; let got; try { got = await open(net.code, 'guest'); } catch { continue; }
      if (turn !== net.turn) { got.room.leave(); break; } Object.assign(net, got, { said: {} }); net.room.onPeers(hear); net.fixing = false; note('Connected again', 1800); present(); remember(); return hear();
    }
    net.fixing = false; if (turn === net.turn) note('Could not connect again. Reload the page to try once more.', 0); else show('note', false);
  }
  const seen = () => net.g ? net.g.s.map(p => p ? p.n + here(p) : '').join() : '';
  setInterval(() => { if (!net.room || !net.g || net.fixing) return; const h = net.role === 'guest' && peers().find(p => p.peer === 'h'); if (net.room.gone || (h && performance.now() - h.heard > 14000)) return lost(); present(); const s = seen(); if (s !== net.sig) { net.sig = s; draw(); } }, 2500);
  // Everyone can build the rematch by themselves: the agreed code, and the same seats moved round by one
  function rematch() { const o = net.g; if (!o) return; if (o.r) return again(); o.r = code(); push(); note('Rematch offered'); setTimeout(() => { if (net.g && net.g.c === o.c) again(); }, 1500); }
  function again() { const o = net.g; if (!o || !o.r) return; enter(clean({ c: o.r, n: o.n, s: o.s.map((_, i) => o.s[(i + 1) % o.n]), go: 1, t: Date.now() })); push(); hear(); note('Rematch! Everyone moved round one seat.'); }
  function invited() { const r = net.g.r; ask('Rematch?', 'Another go, with everyone moved round one seat.', [['Play again', () => { if (net.g && net.g.r === r) again(); }], ['Not now', () => { }]]); }
  function lobby() {
    const ok = !!window.siteRoom; $('onMsg').textContent = !ok ? 'This browser cannot play online. The computer and one-screen games still work.' : net.busy || net.why || 'One of you hosts. The others join with the room code.'; $('host').disabled = $('jb').disabled = !ok || !!net.busy;
    if (net.busy || net.g) return void $('games').replaceChildren(); kept().then(v => { const G = $('games'); G.replaceChildren(); if (!v || net.busy || net.g) return; const o = v.g.s.filter(p => p && p.i !== v.pid).map(p => p.n), b = document.createElement('button'), a = document.createElement('span'), e = document.createElement('em'); b.type = 'button'; a.textContent = o.length ? 'Your game with ' + o.join(', ') : 'Your open room ' + v.code; e.textContent = 'Return'; b.append(a, e); b.onclick = () => join(v.code); G.append(b); });
  }
  const LINES = ['Good luck!', 'What a hop!', 'Oh no!', 'Hmm…', 'Hurry up!', 'Good game!'];
  function hear() { for (const p of peers()) { const q = p.presence, w = q.e; if (!net.g || !q.g || q.g.c !== net.g.c) continue; take(q.g); if (w && typeof w === 'object' && Number.isInteger(w.k) && LINES[w.k] && w.c === net.g.c && net.said[p.peer] !== w.t) { const first = !(p.peer in net.said) && Date.now() - w.t > 8000; net.said[p.peer] = w.t; const s = net.g.s.findIndex(k => k && k.i === q.pid); if (s >= 0 && !first) bubble(s, LINES[w.k]); } } const s = seen(); if (s !== net.sig) { net.sig = s; if ($('menu').hidden) draw(); } }
  function bubble(s, t) { const e = $('seats').children[s]; if (!e) return; const b = e.querySelector('em'); b.textContent = t; b.hidden = false; clearTimeout(b.t); b.t = setTimeout(() => { b.hidden = true; }, 3200); Stage.cheer(s); sfx('say'); }
  function byHash() { const m = /^#g-([a-z]{4})$/i.exec(location.hash); if (m && net.code !== m[1].toUpperCase() && !net.busy) { menu(); page('pOn'); join(m[1]); } }

  // ---- buttons and keys
  const press = (b, v) => $(b).setAttribute('aria-pressed', v); let kind = 'ai'; const choice = (id, k) => { const paint = () => document.querySelectorAll('.' + id + ' button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === opt[k])); document.querySelectorAll('.' + id).forEach(e => { e.onclick = x => { const b = x.target.closest('button'); if (b) { opt[k] = +b.dataset.v; saveOpt(); paint(); } }; }); paint(); }; choice('cn', 'n'); choice('cl', 'level');
  $('bSnd').onclick = () => { opt.sound = !opt.sound; press('bSnd', opt.sound); saveOpt(); sfx('pick'); }; $('bEye').onclick = () => { if (mode && $('menu').hidden) Stage.view(g.camps[mode === 'share' ? g.turn : Math.max(0, me)]); }; $('bMenu').onclick = menu; $('mBack').onclick = shut;
  $('bUndo').onclick = () => { const h = g.moves; if (!h.length) return; h.pop(); if (mode === 'ai') while (h.length && replay(g.n, h).turn !== me) h.pop(); reset(g.n, h); keep(); next(); };
  $('bSay').onclick = () => ask('Say something', '', LINES.map((l, k) => [l, () => { const s = seat(); if (s < 0) return; bubble(s, l); if (net.room) net.room.presence({ e: { k, t: Date.now(), c: net.g.c } }).catch(() => { }); }])); $('bCode').onclick = invite; $('bGo').onclick = () => { net.g.go = 1; push(); opened(); next(); }; $('bBack').onclick = () => { const s = seat(); if (net.g.q[s] & 1) { net.g.q[s]++; thinking++; push(); } };
  $('bQuit').onclick = () => ask('Leave this game?', g.n === 2 ? 'Your opponent will win.' : 'The computer will play your marbles. You can come back while the game lasts.', [['Keep playing', () => { }], ['Leave', () => { const s = seat(); if (s < 0) return; if (g.n === 2) { net.g.x = s; push(); next(); } else { net.g.q[s] |= 1; push(); next(); } }]]);
  $('mOn').onclick = () => page('pOn'); $('mWorld').onclick = () => page('pWorld'); $('mHow').onclick = () => page('pHow'); for (const [b, k, t] of [['mAi', 'ai', 'Play the computer'], ['mTwo', 'share', 'Share one screen']]) $(b).onclick = () => { kind = k; $('newT').textContent = t; show('lvBox', k === 'ai'); page('pNew'); }; $('newGo').onclick = () => start(kind, opt.n, opt.level); document.querySelectorAll('.back').forEach(b => { b.onclick = () => page('pMain'); });
  $('nick').oninput = () => { nick = text($('nick').value, 18).trim() || 'Someone'; store.set('nick', nick); }; $('nick').onchange = present; $('host').onclick = host; $('jf').onsubmit = e => { e.preventDefault(); join($('code').value); }; addEventListener('hashchange', byHash); addEventListener('resize', () => room());
  const where = i => { const s = g.b[i]; say(s < 0 ? (legal.includes(i) ? 'Empty, you can finish here' : 'Empty') : nameOf(s) + (g.dests(i).length ? ', can move' : '')); };
  $('view').onkeydown = e => { const v = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (v && mode) { e.preventDefault(); if (keys) { const a = Stage.angle(), dx = v[0] * Math.cos(a) + v[1] * Math.sin(a), dz = -v[0] * Math.sin(a) + v[1] * Math.cos(a); let b = -1, bs = .35; near[cur].forEach(n => { if (n < 0) return; const s = (pos[n][0] - pos[cur][0]) * dx + (pos[n][1] - pos[cur][1]) * dz + (n === last2 ? .01 : 0); if (s > bs) { bs = s; b = n; } }); if (b >= 0) { last2 = cur; cur = b; } } else if (g.b[cur] !== g.turn) { const f = g.b.findIndex((s, i) => s === g.turn && g.dests(i).length); if (f >= 0) cur = f; } keys = true; Stage.mark('cursor', [cur]); where(cur); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (Stage.busy) Stage.skip(); else if (mode) choose({ hole: cur, marble: cur }); } else if (e.key === 'Escape') pick(-1); }; let last2 = -1;

  function boot(d) {
    try { Stage.start($('view'), opt.world); } catch (e) { console.error(e); $('fail').textContent = 'This game needs 3D graphics (WebGL), which this browser has switched off.'; return; }
    Stage.onSound = sfx; Stage.onPick = h => { if (keys) { keys = false; Stage.mark('cursor', []); } choose(h); }; press('bSnd', opt.sound); wear(); show('load', false); const s = d && d.mode ? d : store.get('local', null);
    if (s && ['ai', 'share'].includes(s.mode) && SEATS[s.n] && Array.isArray(s.m) && s.m.length && s.m.every(u => typeof u === 'string') && replay(s.n, s.m)) { mode = s.mode; me = 0; level = [0, 1, 2].includes(s.level) ? s.level : 1; seed = +s.seed || 1; bots = Array.from({ length: s.n }, (_, i) => mode === 'ai' && i > 0); reset(s.n, s.m); if (d && d.mode) { Stage.view(0); draw(); next(); } else { menu(); next(); } } else { const demo = replay(6, []); for (let i = 0; i < 30; i++) demo.play(...think(demo, 1, 5).split('-').map(Number)); Stage.seats(demo.camps); Stage.sync(demo.b); menu(); }
    Stage.snap(); byHash();
  }
  requestAnimationFrame(() => setTimeout(() => boot({}), 20));
  
}
