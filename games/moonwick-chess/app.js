// Turns, menus, sound, the computer opponent and online play.
{
  const { Chess, think, replay, name, at, LET } = ChessCore, $ = i => document.getElementById(i), show = (i, v = true) => { $(i).hidden = !v; };
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('moonwick.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('moonwick.' + k, JSON.stringify(v)); } catch { } } };
  const SIDE = [], WB = ['w', 'b'], CH = Cast.CHESS;
  const opt = Object.assign({ sound: true, film: true, level: 1, side: 0, theme: 'garden', brutal: true }, store.get('opt', {}));

  // ---- sound, all synthesised
  let ac, noise; const A = () => { if (!opt.sound) return null; try { ac = ac || new (window.AudioContext || webkitAudioContext)(); if (ac.state === 'suspended') ac.resume().catch(() => { }); } catch { return null; } return ac; };
  function tone(f, to, d, type = 'sine', v = .2, at = 0) { const c = A(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02); }
  function hiss(f, to, d, v = .2, at = 0, q = 1, type = 'bandpass') { const c = A(); if (!c) return; if (!noise) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const x = noise.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(c.destination); s.start(t); s.stop(t + d); }
  const chime = (fs, gap, v = .12, type = 'triangle') => fs.forEach((f, i) => tone(f, f, .5, type, v, i * gap));
  const SFX = { step: () => tone(300 + Math.random() * 80, 150, .07, 'sine', .14), stomp: () => { tone(110, 45, .16, 'sine', .4); hiss(300, 90, .1, .12); }, flutter: () => hiss(900, 400, .1, .05), whoosh: () => hiss(500, 2200, .2, .22), hit: (p = 1) => { tone(170, 38, .28, 'sine', .55 * Math.min(1.3, p)); hiss(1800, 200, .16, .45, 0, .6); tone(720, 180, .07, 'square', .1); }, smash: () => { hiss(3800, 900, .3, .32, 0, .5, 'highpass'); for (let i = 0; i < 9; i++) tone(1500 + Math.random() * 2600, 900, .09, 'triangle', .08, .03 + Math.random() * .4); }, charge: () => { tone(220, 880, .75, 'sawtooth', .045); tone(330, 1320, .75, 'sine', .08); }, fire: () => { hiss(400, 1600, .35, .35); tone(260, 90, .3, 'sawtooth', .08); }, cough: () => { hiss(700, 300, .09, .2, .1); hiss(600, 260, .12, .2, .27); }, kettle: () => tone(900, 2100, .65, 'sine', .07), fly: () => tone(320, 1700, .85, 'sine', .11), ting: () => chime([2093, 3136], .04, .09, 'sine'), duel: () => chime([392, 466], .09, .09), cheer: () => chime([659, 880], .08, .09), win: () => chime([523, 659, 784, 1047, 784, 1047, 1319], .13, .14), draw: () => chime([523, 494, 440], .22, .1), check: () => chime([784, 622], .11, .13), join: () => chime([523, 784, 1047], .09, .1), pick: () => tone(620, 740, .06, 'sine', .08),
    slap: () => { hiss(2600, 700, .06, .4, 0, .7); tone(420, 160, .06, 'sine', .2); }, snip: () => { hiss(4200, 2600, .05, .3); tone(1500, 900, .05, 'square', .05); }, drill: () => { tone(180, 760, .6, 'sawtooth', .06); hiss(700, 2600, .6, .16); }, hum: () => { tone(110, 190, .7, 'sawtooth', .06); tone(165, 285, .7, 'sine', .1); }, zap: () => { hiss(5200, 1400, .26, .35, 0, .5, 'highpass'); for (let i = 0; i < 6; i++) tone(500 + Math.random() * 1600, 120, .05, 'square', .07, i * .04); }, rev: () => { tone(90, 420, .6, 'sawtooth', .09); hiss(300, 1300, .6, .14); }, roll: () => { tone(120, 70, .35, 'sawtooth', .08); hiss(260, 160, .35, .3); }, inflate: () => { tone(260, 520, .16, 'sine', .14); hiss(1500, 3000, .15, .12); }, boing: () => { tone(170, 520, .12, 'triangle', .25); tone(520, 240, .25, 'triangle', .14, .1); }, raspberry: () => { for (let i = 0; i < 16; i++) tone(210 - i * 5, 90, .05, 'sawtooth', .08, i * .055); }, splash: () => { hiss(900, 260, .4, .35, 0, .6); for (let i = 0; i < 8; i++) tone(500 + Math.random() * 900, 1500, .08, 'sine', .08, .04 + Math.random() * .4); },
    pop: () => tone(700, 1500, .05, 'sine', .12), tick: () => tone(1900, 900, .04, 'triangle', .1), frost: () => { hiss(2600, 5200, .95, .22, 0, .6, 'highpass'); chime([1568, 1976, 2349, 2794], .16, .035, 'sine'); }, ice: () => { hiss(6000, 2800, .22, .35, 0, .5, 'highpass'); for (let i = 0; i < 10; i++) tone(2400 + Math.random() * 3000, 1800, .12, 'sine', .06, Math.random() * .4); }, splat: () => { hiss(500, 120, .25, .5, 0, .6); tone(130, 50, .25, 'sine', .4); }, crunch: () => { for (let i = 0; i < 7; i++) hiss(1200 + Math.random() * 1500, 500, .06, .3, i * .035); tone(200, 80, .14, 'sine', .2); }, whistle: () => tone(1900, 500, .42, 'sine', .1),
    crush: () => { tone(140, 30, .4, 'sine', .65); hiss(1400, 120, .3, .5, 0, .5); for (let i = 0; i < 12; i++) hiss(1500 + Math.random() * 2600, 700, .04, .22, .02 + Math.random() * .3); }, chomp: () => { hiss(1600, 300, .07, .5, 0, .6); tone(260, 60, .12, 'square', .16); }, roar: () => { for (let i = 0; i < 9; i++) tone(150 - i * 7 + Math.random() * 22, 62, .16, 'sawtooth', .12, i * .06); hiss(700, 220, .65, .4, 0, .5); }, screech: () => { tone(900, 2300, .14, 'sawtooth', .07); tone(2300, 1000, .3, 'sawtooth', .07, .13); hiss(3000, 1800, .35, .14); }, scream: () => { tone(620, 1500, .22, 'sawtooth', .05); for (let i = 0; i < 12; i++) tone(1500 + (i % 2) * 130, 1420, .1, 'triangle', .1, .2 + i * .085); hiss(2600, 1700, 1.2, .1); }, bone: () => { hiss(2400, 1100, .05, .45, 0, .8); tone(820, 520, .07, 'triangle', .24); tone(1260, 860, .05, 'triangle', .15, .03); }, rattle: () => { for (let i = 0; i < 15; i++) tone(600 + Math.random() * 1100, 500, .05, 'triangle', .13, Math.random() * .55); hiss(2200, 700, .2, .3); }, drag: () => { hiss(240, 130, .45, .5, 0, .7); tone(65, 48, .45, 'sawtooth', .09); },
    ratchet: () => { hiss(3000, 1800, .04, .25); tone(900, 700, .04, 'square', .06); }, jet: () => { hiss(280, 1500, .8, .35, 0, .5); tone(70, 160, .7, 'sawtooth', .08); }, boom: () => { tone(120, 28, .7, 'sine', .6); hiss(900, 90, .7, .45, 0, .5); }, beam: () => { tone(330, 660, .95, 'sawtooth', .045); tone(332, 990, .95, 'sine', .08); }, gulp: () => tone(420, 110, .22, 'sine', .3), burp: () => { for (let i = 0; i < 7; i++) tone(130 + Math.sin(i) * 25, 85, .06, 'sawtooth', .13, i * .045); }, clank: () => { tone(620, 600, .28, 'square', .06); tone(1370, 1330, .32, 'triangle', .11); hiss(2600, 1200, .05, .3); }, slash: () => hiss(6500, 1800, .1, .3, 0, .8), click: () => { tone(1100, 700, .04, 'square', .14); }, alarm: () => { for (let i = 0; i < 3; i++) { tone(880, 880, .11, 'square', .05, i * .25); tone(660, 660, .11, 'square', .05, i * .25 + .12); } }, clatter: () => { hiss(3000, 900, .2, .3, 0, .5); for (let i = 0; i < 10; i++) tone(700 + Math.random() * 2000, 650, .12, 'triangle', .08, .02 + Math.random() * .5); } };
  const sfx = (n, p) => SFX[n] && SFX[n](p);

  // ---- the match on screen
  let g = new Chess(), mode = null, me = 0, sel = null, legal = [], jobs = [], run = 0, over = null, level = opt.level, cur = 4, usingKeys = false, thinking = 0, promoting = false;
  const mine = () => mode === 'two' ? g.turn : me, watching = () => mode === 'online' && seat() === null;
  const canMove = () => mode && !over && !promoting && !jobs.length && !Stage.busy && !watching() && g.turn === mine() && (mode !== 'online' || full());
  const say = t => { $('live').textContent = t; };
  let noteT; function note(t, ms = 3200) { $('note').textContent = t; show('note', !!t); clearTimeout(noteT); if (t && ms) noteT = setTimeout(() => show('note', false), ms); }

  function pick(s) { sel = s; legal = s === null ? [] : g.moves().filter(m => m.f === s); Stage.mark('pick', s === null ? [] : [s]); Stage.mark('move', legal.filter(m => !m.c).map(m => m.t)); Stage.mark('take', legal.filter(m => m.c).map(m => m.t)); if (s !== null) sfx('pick'); }
  function choose(s) {
    if (s === null || !canMove()) return pick(null); const hit = legal.filter(m => m.t === s);
    if (sel !== null && hit.length) { const from = sel; pick(null); if (hit.length > 1) { promoting = true; return ask('A new form!', 'Your ' + Cast.NAMES[1].toLowerCase() + ' made it across. What should it become?', [5, 4, 3, 2].map(p => [Cast.NAMES[p], () => { promoting = false; commit(name(from) + name(s) + LET[p]); }])); } return commit(g.uci(hit[0])); }
    const q = g.b[s]; pick(q && q >> 3 === g.turn && s !== sel ? s : null);
  }
  Stage.onPick = p => { usingKeys = false; Stage.mark('cursor', []); if (p.square !== null && legal.some(m => m.t === p.square) && !(p.piece !== null && legal.some(m => m.t === p.piece))) return choose(p.square); choose(p.piece !== null ? p.piece : p.square); };
  Stage.canPick = p => canMove() && [p.piece, p.square].some(s => s !== null && ((g.b[s] && g.b[s] >> 3 === g.turn) || legal.some(m => m.t === s)));

  function commit(u) { if (!advance(u)) return; if (mode === 'online') { net.g.m = net.g.m.concat(u); push(); } else keep(); }
  // Apply a legal move to the rules at once, and queue its animation
  function advance(u) {
    const m = g.play(u); if (!m) return null; const san = g.sans[g.sans.length - 1]; Stage.mark('check', []); jobs.push({ m, san, mover: 1 - g.turn, check: /[+#]/.test(san) ? g.k[g.turn] : null }); over = over || g.result(); work(); return m;
  }
  async function work() {
    if (run || showing) return; const id = run = Date.now() + Math.random();
    while (jobs.length) { const j = jobs[0]; draw(); try { await Stage.play(j.m); } catch (e) { console.error(e); Stage.sync(g.b); } if (run !== id) return; jobs.shift(); say(SIDE[j.mover] + ' ' + CH[j.m.p & 7] + ' to ' + name(j.m.t) + (j.m.c ? ', takes ' + CH[j.m.c & 7] : '')); if (j.check !== null && !jobs.length) { Stage.mark('check', [j.check]); sfx('check'); if (!over) note('Check!', 1300); } }
    run = 0; draw(); if (over) finish(); else if (mode === 'ai' && g.turn !== me) reply();
  }
  function reset(moves = []) { run = 0; jobs = []; over = null; promoting = false; thinking++; g = replay(moves) || new Chess(); over = g.result(); Stage.sync(g.b); pick(null); const l = g.log[g.log.length - 1]; if (l) Stage.mark('last', [l.m.f, l.m.t]); Stage.mark('check', g.check() ? [g.k[g.turn]] : []); show('box', false); draw(); }
  const history = () => g.log.map(l => g.uci(l.m));

  // ---- computer opponent, thinking in a worker so the picture never stutters
  let brain; try { brain = new Worker('core.js'); brain.onerror = e => { e.preventDefault(); brain = null; if (mode === 'ai' && !over && g.turn !== me) reply(); }; } catch { brain = null; }
  function reply() { const id = ++thinking, done = u => { if (id === thinking && mode === 'ai' && !over) { advance(u); keep(); } }, h = history(); if (brain) { brain.onmessage = e => { if (e.data.id === id) done(e.data.move); }; brain.postMessage({ id, moves: h, level }); } else setTimeout(() => { if (id === thinking) done(think(replay(h), level)); }, 60); }
  const keep = () => { if (mode !== 'online') store.set('local', over || !mode ? null : { mode, me, level, m: history() }); };

  function finish() {
    keep(); if (mode === 'online' && net.g && over.told) return; over.told = true; Stage.finale(over.win); draw(); const id = g;
    setTimeout(() => { if (g !== id || !over) return; const w = over.win, won = w === me, solo = mode === 'two' || watching(); ask(w < 0 ? 'A draw' : solo ? SIDE[w] + ' wins!' : won ? 'You win!' : 'You lost this one', over.why + '. ' + (w < 0 ? 'Both courts shake hands.' : solo ? 'The crowd goes wild.' : won ? 'Your court is dancing already.' : 'Your regent will be fine after a nap.'), [mode === 'online' ? (watching() ? null : ['Rematch', rematch]) : ['Play again', () => start(mode, me, level)], ['Look at the board', () => { }], ['Menu', menu]].filter(Boolean)); }, 2600);
  }
  function start(md, side, lv) { leave(); mode = md; me = side; level = lv; show('menu', false); reset(); Stage.side(md === 'two' ? 0 : me); keep(); if (md === 'ai' && me) reply(); note(md === 'two' ? SIDE[0] + ' goes first' : me ? 'The computer goes first' : 'You go first. Tap a piece.'); }

  // ---- what is drawn around the board
  function draw() {
    const on = !!mode; for (const i of ['top', 'bot', 'bar']) show(i, on); if (!on) { show('log', false); return; }
    const low = Stage.flipped ? 1 : 0, turn = jobs.length ? jobs[0].mover : g.turn;
    for (const [i, c] of [['bot', low], ['top', 1 - low]]) {
      const e = $(i); e.className = 'plate ' + WB[c] + (!over && turn === c && (mode !== 'online' || full()) ? ' on' : ''); let n = SIDE[c], s = '';
      if (mode === 'ai') { n = c === me ? 'You' : 'Computer'; s = SIDE[c] + (c !== me ? ', ' + ['gentle', 'clever', 'fierce'][level] : ''); if (c !== me && turn === c && !over && !jobs.length) s = 'Thinking…'; }
      else if (mode === 'two') s = turn === c && !over ? 'To move' : 'Player ' + (c + 1);
      else { const p = net.g.s[WB[c]]; n = p ? p.n + (seat() === c ? ' (you)' : '') : 'Waiting for a friend…'; s = !p ? 'Room code ' + net.code : SIDE[c] + (seat() === c ? '' : here(p) ? ', here now' : ', away'); }
      e.querySelector('b').textContent = n; e.querySelector('small').textContent = s;
    }
    const h = history(), vis = g.sans.length - Math.max(0, jobs.length - 1), M = $('moves'); M.textContent = ''; for (let i = 0; i < vis; i++) { if (i % 2 === 0) { const s = document.createElement('span'); s.textContent = i / 2 + 1 + '.'; M.append(s); } const b = document.createElement('b'); b.textContent = g.sans[i]; M.append(b); } M.scrollTop = 1e6;
    const play = mode === 'online' && !watching() && !over; show('bUndo', mode !== 'online'); $('bUndo').disabled = !h.length; show('bSay', mode === 'online' && !watching()); show('bDraw', play && full()); show('bQuit', (play && full()) || (mode === 'ai' && !over));
    if (mode === 'online') $('bDraw').textContent = offered(1 - me) ? 'Accept draw' : 'Offer draw';
    const open = $('bMoves').getAttribute('aria-pressed') === 'true'; show('log', open); Stage.inset = open && innerWidth > 899 ? 228 : 0;
  }
  function ask(title, text, buttons, code) { $('boxT').textContent = title; $('boxP').textContent = text; $('boxC').textContent = code || ''; show('boxC', !!code); const B = $('boxB'); B.textContent = ''; buttons.forEach(([t, f], i) => { const b = document.createElement('button'); b.textContent = t; if (!i) b.className = 'go'; b.onclick = () => { show('box', false); $('view').focus({ preventScroll: true }); f(); }; B.append(b); }); show('box'); B.firstChild.focus({ preventScroll: true }); }
  function page(p) { for (const i of ['pMain', 'pAi', 'pOn', 'pTheme']) show(i, i === p); if (p === 'pOn') lobby(); if (p === 'pTheme') themes(); }
  function menu() { show('mBack', !!mode); page('pMain'); show('menu'); show('log', false); }

  // ---- themes: a look, a cast and a way of fighting. Only this screen changes, so each player online keeps their own
  let showing = false;
  function wear(id) { Stage.dress(id); opt.theme = Cast.now.id; SIDE.splice(0, 2, ...Cast.SIDES.map(s => s.name)); const r = document.documentElement.style, u = Cast.now.ui; ['--deep', '--deeper', '--coral', '--gold'].forEach((k, i) => r.setProperty(k, u[i])); r.setProperty('--claude-background', u[0]); ['w', 'b'].forEach((k, i) => { r.setProperty('--' + k + 'a', Cast.SIDES[i].sec); r.setProperty('--' + k + 'b', Cast.SIDES[i].main); }); document.body.style.background = Cast.now.sky[2]; $('line').textContent = Cast.now.line; $('mTheme').querySelector('b').textContent = Cast.now.name; $('sd').querySelectorAll('button').forEach((b, i) => { b.textContent = SIDE[i] + (i ? '' : ' (first)'); }); }
  // Put the current game back on the board after the stage has been used for something else
  function restore() { run = 0; const had = jobs.length > 0; jobs = []; Stage.sync(g.b); pick(null); const l = g.log[g.log.length - 1]; if (l) Stage.mark('last', [l.m.f, l.m.t]); Stage.mark('check', g.check() ? [g.k[g.turn]] : []); draw(); if (over && !over.told) finish(); else if (had && mode === 'ai' && !over && g.turn !== me) reply(); }
  function hits() { Stage.brutal = opt.brutal; $('bBrutal').setAttribute('aria-pressed', opt.brutal); $('bBrutal').querySelector('small').textContent = opt.brutal ? 'On: cracks and finishing moves' : 'Off: a gentler scuffle'; }
  function change(id) { if (showing || id === Cast.now.id) return; wear(id); saveOpt(); restore(); sfx('cheer'); themes(); }
  function themes() {
    const G = $('tg'); if (G.children.length < 2) for (const t of Object.values(Cast.themes)) { const b = document.createElement('button'), n = document.createElement('span'); b.dataset.id = t.id; n.textContent = t.name; b.append(Stage.portrait(t.id, 320, 200), n); b.onclick = () => change(t.id); G.insertBefore(b, $('bBrutal')); }
    G.querySelectorAll('[data-id]').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === Cast.now.id)); const A = $('ta'); A.textContent = ''; for (const y of [1, 2, 3, 4, 5, 6]) { const b = document.createElement('button'), s = document.createElement('small'); b.textContent = Cast.NAMES[y]; s.textContent = CH[y]; b.append(s); b.onclick = () => demo(y); A.append(b); }
  }
  async function demo(y) { if (showing || run) return note('Wait for this move to finish'); showing = true; show('menu', false); for (const i of ['top', 'bot', 'bar', 'log']) show(i, false); note(Cast.NAMES[y], 2200); sfx('duel'); try { await Stage.show(y, demo.side = demo.side ? 0 : 1); } catch (e) { console.error(e); } showing = false; restore(); show('menu'); if (jobs.length) work(); }

  // ---- online play. A game is an ever-growing list of moves plus two seats. Every player publishes the copy they hold,
  // live to whoever is here and to the shared store; any two copies merge the same way, so nobody can fall out of step.
  const net = { room: null, g: null, code: '', role: '', turn: 0, busy: '', why: '', said: {}, sig: '' };
  let pid; try { pid = sessionStorage.getItem('moonwick.pid'); } catch { } const newId = () => { pid = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('moonwick.pid', pid); } catch { } }; if (!pid) newId();
  const FIRST = ['Bramble', 'Clover', 'Juniper', 'Pepper', 'Tansy', 'Fennel', 'Marigold', 'Sorrel'], LAST = ['Puddle', 'Thistle', 'Button', 'Finch', 'Nettle', 'Acorn', 'Bumble', 'Moss'], any = a => a[Math.random() * a.length | 0];
  let nick = store.get('nick', '') || any(FIRST) + ' ' + any(LAST); $('nick').value = nick;
  const text = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '').slice(0, n) : '';
  const isCode = c => typeof c === 'string' && /^[A-Z]{4}$/.test(c), full = () => !!(net.g && net.g.s.w && net.g.s.b);
  const seat = () => { const s = net.g && net.g.s; if (!s) return null; for (const c of [0, 1]) if (s[WB[c]] && s[WB[c]].i === pid) return c; return null; };
  const peers = () => net.room ? net.room.peers().filter(p => !p.sameTab) : [];
  const here = p => peers().some(q => q.presence.pid === p.i && performance.now() - q.heard < 9000);
  // Anything from outside is checked field by field before use
  function clean(x) {
    if (!x || typeof x !== 'object' || !isCode(x.c)) return null; const s = {}; for (const c of WB) { const p = x.s && x.s[c]; s[c] = p && typeof p === 'object' && typeof p.i === 'string' ? { i: text(p.i, 20), u: typeof p.u === 'string' ? p.u.slice(0, 120) : null, n: text(p.n, 18) || 'Someone', t: +p.t || 0 } : null; }
    const m = typeof x.m === 'string' ? x.m.split(' ').filter(Boolean) : Array.isArray(x.m) ? x.m : []; if (m.length > 700 || !m.every(u => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u))) return null;
    return { c: x.c, s, m, x: ['w', 'b', 'd'].includes(x.x) ? x.x : '', o: { w: x.o && Number.isInteger(x.o.w) ? x.o.w : -1, b: x.o && Number.isInteger(x.o.b) ? x.o.b : -1 }, r: isCode(x.r) ? x.r : '', t: +x.t || 0, u: +x.u || 0 };
  }
  const pack = x => ({ c: x.c, s: x.s, m: x.m.join(' '), x: x.x, o: x.o, r: x.r, t: x.t }), starts = (a, b) => b.every((u, i) => a[i] === u);
  function merge(a, b) {
    const s = {}, begun = a.m.length > 1 && a.s.w && a.s.b; for (const c of WB) { const p = a.s[c], q = b.s[c]; s[c] = begun ? p : !p ? q : !q ? p : q.i === p.i ? p : q.t < p.t || (q.t === p.t && q.i < p.i) ? q : p; }
    const r = a.r && b.r ? (a.r < b.r ? a.r : b.r) : a.r || b.r; return { c: a.c, s, m: b.m.length > a.m.length && starts(b.m, a.m) ? b.m : a.m, x: a.x || b.x, o: { w: Math.max(a.o.w, b.o.w), b: Math.max(a.o.b, b.o.b) }, r, t: Math.min(a.t || b.t, b.t || a.t), u: Math.max(a.u, b.u) };
  }
  const offered = c => net.g && net.g.o[WB[c]] >= 0 && net.g.m.length - net.g.o[WB[c]] <= 1;
  function take(raw) { // a copy of the current game arrived
    const x = clean(raw); if (!x || !net.g || x.c !== net.g.c) return; const old = net.g, was = JSON.stringify(pack(old)), had = full(), offer = offered(1 - me); let n = merge(old, x);
    if (n.m.length > old.m.length && !replay(n.m)) n = { ...n, m: old.m }; net.g = n; if (JSON.stringify(pack(n)) === was) return; const s = seat(); if (s !== null) me = s;
    const fresh = n.m.slice(old.m.length); if (fresh.length > 2) { reset(n.m); if (over) finish(); } else fresh.forEach(advance);
    if (!had && full()) { show('box', false); sfx('join'); note(seat() === null ? 'The game is on' : 'You are ' + SIDE[me] + '. ' + (me ? SIDE[0] + ' goes first.' : 'You go first!')); Stage.side(me); }
    else if (seat() !== null && !offer && offered(1 - me) && !n.x) note('Your opponent offers a draw', 6000);
    ending(); if (n.r && !old.r) seat() !== null ? invited() : setTimeout(again, 1700); present(); remember(); draw();
  }
  function ending() { const x = net.g && net.g.x; if (!x || over) return; over = x === 'd' ? { win: -1, why: 'Agreed draw' } : { win: x === 'w' ? 1 : 0, why: (x === 'w' ? SIDE[0] : SIDE[1]) + ' resigned' }; pick(null); if (!run) finish(); }
  const present = () => { if (net.room) net.room.presence({ pid, nick, g: net.g ? pack(net.g) : null }).catch(() => { }); };
  const push = () => { present(); remember(); draw(); };

  // The match is kept on this device, so a closed page or a dropped link can be picked up again. A lock marks the tab that is playing.
  const parse = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } };
  function remember() { if (mode !== 'online' || !net.g || seat() === null) return; const v = { code: net.code, role: net.role, pid, g: pack(net.g), at: Date.now() }; store.set('online', v); try { sessionStorage.setItem('moonwick.online', JSON.stringify(v)); } catch { } }
  let unlock = null; function lock() { if (!navigator.locks) return; if (unlock) unlock(); navigator.locks.request('moonwick-' + pid, { ifAvailable: true }, () => new Promise(r => { unlock = r; })).catch(() => { }); }
  const inUse = async id => { try { return (await navigator.locks.query()).held.some(l => l.name === 'moonwick-' + id); } catch { return false; } };
  async function kept() { for (const v of [parse(sessionStorage, 'moonwick.online'), store.get('online', null)]) { if (!v || !isCode(v.code) || typeof v.pid !== 'string' || Date.now() - v.at > 864e5) continue; const x = clean(v.g), q = x && replay(x.m); if (!q || x.x || q.result() || await inUse(v.pid)) continue; return { ...v, g: x }; } return null; }

  const history_hash = h => { if (location.hash.slice(1) !== h) location.hash = h; }, wait = ms => new Promise(r => setTimeout(r, ms));
  const reason = (e, c) => ({ none: 'No game has the code ' + c + ' right now. Check the letters, and ask your friend to keep the page open.', full: 'That room is full.', slow: 'Found the game but could not connect. Try the same Wi-Fi as your friend, or mobile data.' })[e.message] || 'Could not connect. Check the internet and try again. Some school networks block it.';
  const status = (busy, why = '') => { net.busy = busy; net.why = why; lobby(); };
  // link: a freshly opened room. Without one, the same room goes on to its next game
  function enter(x, link) { if (link) { leave(); Object.assign(net, link); net.room.onPeers(hear); lock(); } mode = 'online'; net.g = x; const s = seat(); me = s === null ? 0 : s; show('menu', false); reset(x.m); Stage.side(me); $('bMoves').setAttribute('aria-pressed', 'false'); try { history_hash('g-' + net.code.toLowerCase()); } catch { } ending(); present(); remember(); draw(); if (over) finish(); }
  function leave() { net.turn++; net.busy = net.why = ''; if (unlock) unlock(); unlock = null; if (net.room) net.room.leave(); if (net.g) { net.g = null; try { history_hash('home'); } catch { } } net.room = null; net.code = net.role = net.sig = ''; }
  const sit = () => ({ i: pid, u: null, n: nick, t: Date.now() }), code = () => Array.from({ length: 4 }, () => any([...'BCDFGHJKLMNPRSTVWXZ'])).join('');
  async function host() {
    if (net.busy || !window.siteRoom) return; const turn = ++net.turn; status('Opening the room…'); let c, room = null, err = Error('net');
    for (let k = 0; k < 4 && !room; k++) { c = code(); try { room = await siteRoom.join(c, 'host'); } catch (e) { err = e; if (e.message !== 'taken') break; } }
    if (turn !== net.turn) return room && room.leave(); if (!room) return status('', reason(err, c)); status(''); if (await inUse(pid)) newId();
    enter(clean({ c, s: { [Math.random() < .5 ? 'w' : 'b']: sit() }, t: Date.now() }), { room, code: c, role: 'host' }); push(); invite();
  }
  const link = () => 'https://pramodsoni.in/games/moonwick-chess/#g-' + net.code.toLowerCase();
  async function share() { const url = link(); try { if (navigator.share) await navigator.share({ title: 'Moonwick Chess', text: 'Play chess with me. Room code ' + net.code, url }); else { await navigator.clipboard.writeText(url); note('Link copied. Send it to your friend.'); } } catch (e) { if (e.name !== 'AbortError') note('Your code is ' + net.code, 9000); } if (net.g && !full() && !over && $('menu').hidden) invite(); }
  const invite = () => ask('Your room code', 'Send your friend the link. Or they can open pramodsoni.in/games/moonwick-chess, pick Play a friend online and type this code. The game begins when they join.', [['Send the link', share], ['Wait here', () => { }]], net.code);
  async function join(c) {
    c = String(c).toUpperCase().trim(); if (!isCode(c)) return status('', 'A room code is four letters.'); if (net.busy || !window.siteRoom) return; if (mode === 'online' && net.code === c) { show('menu', false); return draw(); }
    const turn = ++net.turn; status('Looking for the game…'); const old = await kept(), mineToo = old && old.code === c ? old : null; let room = null, x = null, err;
    if (mineToo && mineToo.role === 'host') { // this device was the host: open the same room again
      for (let k = 0; k < 6 && !room && turn === net.turn; k++) { try { room = await siteRoom.join(c, 'host'); } catch (e) { err = e; if (e.message !== 'taken') break; await wait(1500); } } x = mineToo.g;
    } else try {
      room = await siteRoom.join(c, 'guest');
      x = await new Promise(ok => { const look = () => { const h = room.peers().find(p => p.peer === 'h'), y = h && clean(h.presence.g); if (y && replay(y.m)) ok(y); }; room.onPeers(look); look(); setTimeout(() => ok(null), 8000); }); if (x && mineToo && mineToo.g.c === x.c) x = merge(x, mineToo.g);
    } catch (e) { err = e; }
    if (turn !== net.turn) return room && room.leave(); if (!room || !x) { if (room) room.leave(); return status('', reason(err || Error('slow'), c)); } status('');
    if (mineToo) { pid = mineToo.pid; try { sessionStorage.setItem('moonwick.pid', pid); } catch { } } else if (await inUse(pid)) newId();
    enter(x, { room, code: c, role: mineToo ? mineToo.role : 'guest' }); if (seat() !== null) return note('You are back in the game');
    const f = WB.find(k => !net.g.s[k]); if (f) { net.g.s[f] = sit(); me = WB.indexOf(f); Stage.side(me); push(); sfx('join'); note('You are ' + SIDE[me] + '. ' + (me ? SIDE[0] + ' goes first.' : 'You go first!')); } else note('Both seats are taken, so you are watching');
  }
  // Our own link broke, or the host's device is asleep: keep trying the same room. Moves made meanwhile are not lost
  async function lost() {
    if (net.fixing) return; net.fixing = true; const turn = net.turn; net.room.leave(); note('Connection lost. Joining again…', 0); draw();
    for (let i = 0; i < 90; i++) {
      await wait(i ? 3000 : 700); if (turn !== net.turn) break; let room; try { room = await siteRoom.join(net.code, net.role); } catch (e) { if (turn === net.turn) note(e.message === 'none' ? 'Your friend’s device is away. Waiting for it…' : 'Connection lost. Joining again…', 0); continue; }
      if (turn !== net.turn) { room.leave(); break; } net.room = room; room.onPeers(hear); net.fixing = false; note('Connected again', 1800); present(); return hear();
    }
    net.fixing = false; if (turn === net.turn) note('Could not connect again. Reload the page to try once more.', 0); else show('note', false);
  }
  setInterval(() => { if (!net.room || !net.g || net.fixing) return; const h = net.role === 'guest' && peers().find(p => p.peer === 'h'); if (net.room.gone || (h && performance.now() - h.heard > 14000)) return lost(); present(); const s = seen(); if (s !== net.sig) { net.sig = s; draw(); } }, 2500);
  const seen = () => net.g ? WB.map(k => net.g.s[k] ? net.g.s[k].n + here(net.g.s[k]) : '').join() : '';
  // Both players can build the rematch themselves: the agreed code, and the same two seats swapped
  function rematch() { const o = net.g; if (o.r) return again(); o.r = code(); push(); note('Rematch offered'); setTimeout(() => { if (net.g === o || (net.g && net.g.c === o.c)) again(); }, 1500); }
  function again() { const o = net.g; if (!o || !o.r) return; enter(clean({ c: o.r, s: { w: o.s.b, b: o.s.w }, t: Date.now() })); push(); note('Rematch! You swapped sides.'); }
  function invited() { const r = net.g.r; ask('Rematch?', 'Your opponent wants another go, with sides swapped.', [['Play again', () => { if (net.g && net.g.r === r) again(); }], ['Not now', () => { }]]); }

  function lobby() {
    const ok = !!window.siteRoom; $('onMsg').textContent = !ok ? 'This browser cannot play online. The computer and one-screen games still work.' : net.busy || net.why || 'One of you hosts. The other joins with the room code.'; $('host').disabled = !ok || !!net.busy; $('jf').querySelector('button').disabled = !ok || !!net.busy;
    if (net.busy || net.g) return void $('games').replaceChildren(); kept().then(v => { const G = $('games'); G.replaceChildren(); if (!v || net.busy || net.g) return; const o = v.g.s[v.g.s.w && v.g.s.w.i === v.pid ? 'b' : 'w'], b = document.createElement('button'), a = document.createElement('span'), e = document.createElement('em'); b.type = 'button'; a.textContent = o ? 'Your game with ' + o.n : 'Your open room ' + v.code; e.textContent = 'Return'; b.append(a, e); b.onclick = () => join(v.code); G.append(b); });
  }
  let heard = 0; function hear() { for (const p of peers()) { const q = p.presence; if (net.g && q.g && q.g.c === net.g.c) { take(q.g); const w = q.e; if (w && typeof w === 'object' && Number.isInteger(w.k) && LINES[w.k] && w.t !== p.lastE && (net.said || {})[p.peer] !== w.t) { net.said = { ...net.said, [p.peer]: w.t }; const c = net.g && WB.findIndex(k => net.g.s[k] && net.g.s[k].i === q.pid); if (c >= 0 && w.c === net.g.c && Date.now() - heard > 300) { heard = Date.now(); bubble(c, LINES[w.k]); } } } } const s = seen(); if (s !== net.sig) { net.sig = s; draw(); } }
  const LINES = ['Good luck!', 'Well struck!', 'Ouch!', 'Hmm…', 'Oh no!', 'Good game!'];
  function bubble(c, t) { const e = $((Stage.flipped ? 1 : 0) === c ? 'bot' : 'top').querySelector('.say'); e.textContent = t; e.hidden = false; clearTimeout(e.t); e.t = setTimeout(() => { e.hidden = true; }, 3200); Stage.cheer(c); sfx('ting'); }
  function byHash() { const m = /^#g-([a-z]{4})$/i.exec(location.hash); if (m && net.code !== m[1].toUpperCase() && !net.busy) { menu(); page('pOn'); join(m[1]); } }

  // ---- buttons and keys
  const press = (b, v) => $(b).setAttribute('aria-pressed', v), saveOpt = () => store.set('opt', opt);
  $('bSnd').onclick = () => { opt.sound = !opt.sound; press('bSnd', opt.sound); saveOpt(); sfx('pick'); }; $('bCam').onclick = () => { opt.film = Stage.closeUps = !opt.film; press('bCam', opt.film); saveOpt(); note(opt.film ? 'Battle close-ups on' : 'Battle close-ups off', 1500); }; $('bFlip').onclick = () => { Stage.side(Stage.flipped ? 0 : 1); draw(); };
  $('bMenu').onclick = menu; $('mBack').onclick = () => { show('menu', false); draw(); }; $('bMoves').onclick = () => { press('bMoves', $('bMoves').getAttribute('aria-pressed') !== 'true'); draw(); };
  $('bUndo').onclick = () => { const h = history(); if (!h.length) return; h.pop(); if (mode === 'ai' && h.length % 2 !== me && h.length) h.pop(); reset(h); keep(); if (mode === 'ai' && g.turn !== me) reply(); };
  $('bSay').onclick = () => ask('Say something', '', LINES.map((l, k) => [l, () => { const s = seat(); if (s === null) return; bubble(s, l); if (net.room) net.room.presence({ e: { k, t: Date.now(), c: net.g.c } }).catch(() => { }); }]));
  $('bDraw').onclick = () => { if (offered(1 - me)) { net.g.x = 'd'; push(); ending(); } else { net.g.o[WB[me]] = net.g.m.length; push(); note('Draw offered'); } };
  $('bQuit').onclick = () => ask('Resign this game?', 'Your regent will bow out.', [['Keep playing', () => { }], ['Resign', () => { if (mode === 'online') { net.g.x = WB[me]; push(); ending(); } else { over = { win: 1 - me, why: 'You resigned' }; thinking++; pick(null); if (!run) finish(); } }]]);
  $('bBrutal').onclick = () => { opt.brutal = !opt.brutal; saveOpt(); hits(); sfx(opt.brutal ? 'crush' : 'pick'); }; $('mTheme').onclick = () => page('pTheme'); $('mOn').onclick = () => page('pOn'); $('mAi').onclick = () => page('pAi'); $('mTwo').onclick = () => start('two', 0, level); document.querySelectorAll('.back').forEach(b => { b.onclick = () => page('pMain'); });
  const pickRow = (id, k) => { const paint = () => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === opt[k])); $(id).onclick = e => { const b = e.target.closest('button'); if (b) { opt[k] = +b.dataset.v; saveOpt(); paint(); } }; paint(); }; pickRow('lv', 'level'); pickRow('sd', 'side');
  $('aiGo').onclick = () => start('ai', opt.side, opt.level); $('nick').oninput = () => { nick = text($('nick').value, 18).trim() || 'Someone'; store.set('nick', nick); }; $('nick').onchange = present; $('host').onclick = host; $('jf').onsubmit = e => { e.preventDefault(); join($('code').value); }; addEventListener('hashchange', byHash);
  $('view').onfocus = () => { if ($('view').matches(':focus-visible') && mode && $('menu').hidden && $('box').hidden && usingKeys) Stage.mark('cursor', [cur]); };
  $('view').onkeydown = e => { const d = { ArrowUp: 16, ArrowDown: -16, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); const n = cur + (usingKeys ? Stage.flipped ? -d : d : 0); if (!(n & 136)) cur = n; usingKeys = true; Stage.mark('cursor', [cur]); const q = g.b[cur]; say(name(cur) + (q ? ' ' + SIDE[q >> 3] + ' ' + CH[q & 7] : ' empty')); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (Stage.busy) Stage.skip(); else choose(cur); } else if (e.key === 'Escape') pick(null); };

  function boot(d) {
    try { Cast.use(opt.theme); Stage.start($('view')); } catch (e) { console.error(e); $('fail').textContent = 'This game needs 3D graphics (WebGL), which this browser has switched off.'; return; }
    wear(opt.theme); hits(); Stage.onSound = sfx; Stage.closeUps = opt.film; press('bCam', opt.film); press('bSnd', opt.sound); show('load', false); reset(); const s = d && d.mode ? d : store.get('local', null);
    if (s && (s.mode === 'ai' || s.mode === 'two') && Array.isArray(s.m) && s.m.length && replay(s.m)) { mode = s.mode; me = s.me ? 1 : 0; level = [0, 1, 2].includes(s.level) ? s.level : 1; reset(s.m); Stage.side(mode === 'two' ? 0 : me); if (mode === 'ai' && g.turn !== me && !over) reply(); if (!d || !d.mode) menu(); } else menu();
    byHash();
  }
  boot({});
  
}
