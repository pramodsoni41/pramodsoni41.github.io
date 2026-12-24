'use strict';
// Split Escape Room: two rooms, one door. Each player sees half of every puzzle.
{
  const COL = [['red', '#cf3b2a'], ['orange', '#ef8a2c'], ['blue', '#2f6db5'], ['teal', '#22938c'], ['white', '#f4efe4']], PAT = ['plain', 'striped', 'dotted'];
  const GLYPH = ['M8 32V8h24M20 8v24', 'M32 32V8H8M20 8v24', 'M8 8h24L8 32h24', 'M8 8v24h24V8', 'M8 32L20 8l12 24M13 23h14', 'M8 8l12 24L32 8M13 17h14', 'M20 8v24M8 20h24M12 12l16 16', 'M20 8v24M8 20h24M28 12L12 28', 'M20 32V20m0 0a7 7 0 1 1 .1 0M12 27h16', 'M20 8v12m0 0a7 7 0 1 1-.1 0M12 13h16', 'M10 8c24 4 24 20 0 24M10 8v24', 'M30 8C6 12 6 28 30 32M30 8v24'];
  const gl = i => `<svg viewBox="0 0 40 40" class="gl" aria-hidden="true"><path d="${GLYPH[i]}"/></svg>`;
  const SHAPES = ['<circle cx="12" cy="12" r="9"/>', '<path d="M12 2l11 20H1z"/>', '<path d="M3 3h18v18H3z"/>'], SN = ['circle', 'triangle', 'square'], shp = i => `<svg viewBox="0 0 24 24" class="shp" role="img" aria-label="${SN[i]}">${SHAPES[i]}</svg>`;
  const N = 6; let memo = {};
  function make(seed) {
    if (memo.seed === seed) return memo; const r = U.rng(seed);
    const cabs = r.shuffle(COL.flatMap((_, c) => PAT.map((_, p) => [c, p]))).slice(0, 8), gs = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]), socks = r.shuffle(gs.slice(0, 4));
    const pairs = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11]], keypad = r.shuffle(r.shuffle(pairs).slice(0, 5).flat().slice(0, 9)), mural = r.shuffle(keypad).slice(0, 4);
    const open = new Set(), seen = new Set([0]), stack = [0], lk = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
    while (stack.length) { const c = stack[stack.length - 1], x = c % N, y = Math.floor(c / N), o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !seen.has(b * N + a)); if (!o.length) { stack.pop(); continue; } const [a, b] = r.pick(o), n = b * N + a; seen.add(n); open.add(lk(c, n)); stack.push(n); }
    const start = r.int(3) * N, exit = (N - 1 - r.int(3)) * N + N - 1;
    const d = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3), order = r.shuffle([0, 1, 2]);
    const keyset = () => { const bow = r.int(4), k = []; while (k.length < 5) { const t = Array.from({ length: 4 }, () => r.int(4)), b = k.length < 3 ? bow : r.int(4), s = b + t.join(''); if (!k.some(e => e.s === s)) k.push({ b, t, s }); } const right = k[0], l = r.shuffle(k); return { l, right: l.indexOf(right) }; };
    return memo = { seed, cabs, chart: gs, order4: r.shuffle([0, 1, 2, 3]), socks, keypad, mural, open, lk, start, exit, d, order, keys: [keyset(), keyset()] };
  }
  const NAMES = ['Fuse box', 'Painted wall', 'Dark tunnel', 'Safe', 'Two locks'], FINE = 20;
  const wrong = g => { g.tl -= FINE; g.miss++; g.bad = (g.bad || 0) + 1; }, next = S => { const g = S.g; g.st++; g.good = (g.good || 0) + 1; if (g.st > 4) { g.won = 1; S.ph = 'end'; } };
  function keySvg(k, big) { const bow = ['<circle cx="18" cy="20" r="14"/><circle cx="18" cy="20" r="6" class="hole"/>', '<path d="M4 6h28v28H4z"/><path d="M12 14h12v12H12z" class="hole"/>', '<path d="M18 3l17 17-17 17L1 20z"/><circle cx="18" cy="20" r="5" class="hole"/>', '<circle cx="18" cy="11" r="8.500"/><circle cx="10" cy="24" r="8.500"/><circle cx="26" cy="24" r="8.500"/><circle cx="18" cy="20" r="4" class="hole"/>'][k.b]; return `<svg viewBox="0 0 104 42" class="key${big ? ' big' : ''}" aria-hidden="true">${bow}<path d="M31 16h70v8H31z"/>${k.t.map((h, i) => `<path d="M${50 + i * 13} 23h8v${2 + h * 5}h-8z"/>`).join('')}</svg>`; }
  const cable = ([c, p]) => `<span class="cab p${p}" style="--c:${COL[c][1]};--d:${c === 4 ? '#8a7f6b' : '#fff'}" role="img" aria-label="${PAT[p]} ${COL[c][0]} cable"></span>`;
  let V, el, sig = '', pick = -1, side = 0, seenBad = 0, seenGood = 0, mySel = -1, stage = -1;

  function panel(g, P, s) {
    const A = s === 0, end = g.st > 4;
    if (end) return '';
    if (g.st === 0) return A
      ? `<p>Plug each cable into the right socket, then pull the lever. Your partner has the wiring chart.</p><div class="fuse"><svg class="wires" viewBox="0 0 100 400" preserveAspectRatio="none" aria-hidden="true">${P.order4.map((i, row) => { const j = g.plug[i]; if (j < 0) return ''; const [c, p] = P.cabs[i], y = 50 + row * 100, e = 50 + j * 100, d = `M0 ${y}C55 ${y} 45 ${e} 100 ${e}`; return `<path d="${d}" stroke="rgba(0,0,0,.45)" stroke-width="15"/><path d="${d}" stroke="${COL[c][1]}" stroke-width="11"/>${p ? `<path d="${d}" stroke="${c === 4 ? '#8a7f6b' : '#fff'}" stroke-width="${p === 1 ? 11 : 4}" stroke-dasharray="${p === 1 ? '6 12' : '1 13'}" stroke-linecap="${p === 1 ? 'butt' : 'round'}"/>` : ''}`; }).join('')}</svg><div class="cabs">${P.order4.map(i => `<button data-cab="${i}" class="${pick === i ? 'on' : ''}">${cable(P.cabs[i])}<span class="sr">${g.plug[i] >= 0 ? 'plugged in' : 'loose'}</span></button>`).join('')}</div><div class="socks">${P.socks.map((x, j) => { const c = g.plug.indexOf(j); return `<button data-sock="${j}" class="${c >= 0 ? 'full' : pick >= 0 ? 'ask' : ''}"><i class="hole"></i>${gl(x)}<span class="sr">socket ${j + 1}${c >= 0 ? ', in use' : ''}</span></button>`; }).join('')}</div></div><button class="go" data-act="lever"${g.plug.includes(-1) ? ' disabled' : ''}>Pull the lever</button>`
      : `<p>This is the wiring chart. Your partner has the cables and sockets, and cannot see it.</p><div class="chart">${P.cabs.map((c, i) => [c, P.chart[i]]).sort((a, b) => a[1] - b[1]).map(([c, x]) => `<div>${cable(c)}<b>to</b>${gl(x)}</div>`).join('')}</div>`;
    if (g.st === 1) return A
      ? `<p>Four signs are painted on the wall, in order from left to right. Your partner has the keypad.</p><div class="mural">${P.mural.map(gl).join('')}</div>`
      : `<p>Press four signs in the right order. Your partner can see them painted on a wall.</p><div class="typed">${[0, 1, 2, 3].map(i => `<i>${g.seq[i] != null ? gl(P.keypad[g.seq[i]]) : ''}</i>`).join('')}</div><div class="keypad">${P.keypad.map((x, i) => `<button data-gl="${i}" aria-label="Sign ${i + 1}">${gl(x)}</button>`).join('')}</div>`;
    if (g.st === 2) {
      const cells = Array.from({ length: N * N }, (_, i) => { const x = i % N, y = Math.floor(i / N), w = A ? '' : ['r', 'b'].filter(k => (k === 'r' ? x < N - 1 && !P.open.has(P.lk(i, i + 1)) : y < N - 1 && !P.open.has(P.lk(i, i + N)))).map(k => 'w' + k).join(' '); return `<div class="${w}">${A && i === g.pos ? '<b class="you" aria-label="You"></b>' : ''}${A && i === P.exit ? '<b class="exit" aria-label="Exit"></b>' : ''}</div>`; }).join('');
      const grid = `<div class="maze ${A ? 'dark' : 'map'}"><span></span>${[...'ABCDEF'].map(c => `<em>${c}</em>`).join('')}${Array.from({ length: N }, (_, y) => `<em>${y + 1}</em>${''}`).map((e, y) => e + cells.split('</div>').slice(0, -1).map(d => d + '</div>').slice(y * N, y * N + N).join('')).join('')}</div>`;
      return A ? `<p>Get your lamp to the exit. The walls are invisible to you, and touching one sends you back to the start.</p>${grid}<div class="pad4"><button data-go="-6" aria-label="Up">▲</button><button data-go="-1" aria-label="Left">◀</button><button data-go="6" aria-label="Down">▼</button><button data-go="1" aria-label="Right">▶</button></div>`
        : `<p>This is the tunnel map. Ask your partner which square they are in and where the exit is, then guide them.</p>${grid}`;
    }
    if (g.st === 3) { const [a, b, c] = P.d, eq = (i, j, v) => `<div>${shp(i)}<b>+</b>${shp(j)}<b>=</b><strong>${v}</strong></div>`;
      return A ? `<p>Each shape hides one digit. The plate shows the order of the code. Your partner has the third sum, and the keypad.</p><div class="plate">${P.order.map(shp).join('')}</div><div class="sums">${eq(0, 1, a + b)}${eq(1, 2, b + c)}</div>`
        : `<p>Type the three-digit code. You have one of the sums. Your partner has the others and knows the order.</p><div class="sums">${eq(0, 2, a + c)}</div><div class="lcd">${[0, 1, 2].map(i => `<i>${g.code[i] ?? '–'}</i>`).join('')}</div><div class="keypad num">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-num="${n}">${n}</button>`).join('')}<button data-num="0" class="wide">Clear</button></div>`; }
    const mine = P.keys[s], their = P.keys[1 - s];
    return `<p>Describe this key to your partner. It opens their lock:</p><div class="pic">${keySvg(their.l[their.right], 1)}</div><p>Choose the key your partner describes, then turn both locks at the same moment.</p><div class="ring">${mine.l.map((k, i) => `<button data-key="${i}" class="${g.key[s] === i ? 'on' : ''}" aria-label="Key ${i + 1}">${keySvg(k)}</button>`).join('')}</div><button class="go turn${g.turn[s] > 0 ? ' on' : ''}" data-act="turn"${g.key[s] < 0 ? ' disabled' : ''}>${g.turn[s] > 0 ? 'Turning…' : 'Turn the key'}</button>`;
  }
  function draw() {
    const S = V.S, g = S.g, P = make(g.seed), s = V.solo ? side : V.seat === 1 ? 1 : 0; if (g.st !== stage) { stage = g.st; pick = -1; }
    if ((g.bad || 0) > seenBad) { seenBad = g.bad; Sound.play('bad'); const r = el.querySelector('.room'); r.classList.remove('shake'); void r.offsetWidth; r.classList.add('shake'); } if ((g.good || 0) > seenGood) { seenGood = g.good; Sound.play(g.won ? 'win' : 'good'); }
    const k = JSON.stringify([g.st, g.plug, g.seq, g.pos, g.code, g.key, g.turn.map(t => t > 0), g.miss, s, pick, S.ph, S.seats.map(x => x.n + x.gone)]); if (k === sig) return; sig = k;
    const act = document.activeElement, at = act && el.contains(act) ? Object.entries(act.dataset)[0] : null;
    el.querySelector('.esc').dataset.side = s; el.querySelector('.door').innerHTML = NAMES.map((n, i) => `<li class="${i < g.st ? 'done' : i === g.st ? 'now' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${i < g.st ? 'M8 11V7a4 4 0 0 1 8-1' : 'M8 11V7a4 4 0 0 1 8 0v4'}" class="sh"/><rect x="5" y="11" width="14" height="10" rx="2"/></svg><span>${n}</span></li>`).join('');
    el.querySelector('.room h2').textContent = NAMES[g.st] || 'The door is open';
    el.querySelector('.where').textContent = (V.seat < 0 ? 'Watching the ' : 'You are in the ') + (s ? 'archive' : 'workshop'); el.querySelector('.panel').innerHTML = panel(g, P, s);
    el.querySelector('.miss').textContent = g.miss ? `${g.miss} mistake${g.miss > 1 ? 's' : ''}, ${g.miss * FINE} sec lost` : 'No mistakes yet'; const sw = el.querySelector('.swap'); sw.hidden = !V.solo; sw.textContent = 'Go to the ' + (s ? 'workshop' : 'archive');
    el.querySelector('.pt').textContent = V.solo ? 'Solo: you play both rooms.' : S.seats.some((x, i) => x.gone && i !== V.seat) ? 'Your partner lost connection. Their seat is kept.' : 'Talk to your partner, or use the chat.';
    if (at) el.querySelector(`.panel [data-${at[0]}="${CSS.escape(at[1])}"]`)?.focus();
  }

  Arcade.games.escape = {
    id: 'escape', title: 'Split Escape Room', min: 2, max: 2, bots: 'solo', live: false,
    how: ['One player is locked in the workshop, the other in the archive. Each sees half of every puzzle.', 'Describe what you see. A voice call works best, and there is a chat beside the game.', 'Open five locks before the time runs out. Every mistake costs 20 seconds.'],
    opts: [{ k: 'mins', label: 'Time', v: [[12, '12 min, relaxed'], [8, '8 min'], [5, '5 min, tense']], d: 8 }],
    start: S => ({ seed: U.seed(), st: 0, tl: S.opt.mins * 60, miss: 0, plug: [-1, -1, -1, -1], seq: [], pos: -1, code: [], key: [-1, -1], turn: [0, 0], won: 0 }),
    act(S, seat, a, solo) {
      const g = S.g, P = make(g.seed), s = solo ? (a.d ? 1 : 0) : seat; if (S.ph !== 'play') return; const i = a.i | 0;
      if (g.st === 0 && s === 0) {
        if (a.t === 'plug' && P.cabs[i] && i < 4 && i >= 0 && a.j >= 0 && a.j < 4) { const j = a.j | 0, o = g.plug.indexOf(j); if (o >= 0) g.plug[o] = -1; g.plug[i] = j; }
        if (a.t === 'lever' && !g.plug.includes(-1)) { if (g.plug.every((j, c) => P.socks[j] === P.chart[c])) next(S); else { wrong(g); g.plug = [-1, -1, -1, -1]; } }
      } else if (g.st === 1 && s === 1 && a.t === 'gl' && P.keypad[i] != null) { g.seq.push(i); if (P.keypad[i] !== P.mural[g.seq.length - 1]) { wrong(g); g.seq = []; } else if (g.seq.length === 4) next(S); }
      else if (g.st === 2 && s === 0 && a.t === 'go' && [1, -1, 6, -6].includes(i)) { const n = g.pos + i, ok = n >= 0 && n < N * N && (Math.abs(i) === 6 || Math.floor(n / N) === Math.floor(g.pos / N)); if (!ok) return; if (!P.open.has(P.lk(g.pos, n))) { wrong(g); g.pos = P.start; } else { g.pos = n; if (n === P.exit) next(S); } }
      else if (g.st === 3 && s === 1 && a.t === 'num') { if (!i) g.code = []; else if (i > 0 && i < 10) { g.code.push(i); if (g.code.length === 3) { if (g.code.every((d, k) => d === P.d[P.order[k]])) next(S); else { wrong(g); g.code = []; } } } }
      else if (g.st === 4) { if (a.t === 'key' && i >= 0 && i < 5) { g.key[s] = i; g.turn[s] = 0; } if (a.t === 'turn' && g.key[s] >= 0) { g.turn[s] = solo ? 9 : 1.6; if (g.turn[0] > 0 && g.turn[1] > 0) { if (g.key.every((k, j) => k === P.keys[j].right)) next(S); else { wrong(g); g.turn = [0, 0]; g.key = [-1, -1]; } } } }
      if (g.st === 2 && g.pos < 0) g.pos = P.start;
    },
    tick(S, dt) { const g = S.g; if (S.ph !== 'play') return false; g.tl -= dt; let ch = false; for (const i of [0, 1]) if (g.turn[i] > 0 && (g.turn[i] -= dt) <= 0) { g.turn[i] = 0; ch = true; } if (g.tl <= 0) { g.tl = 0; S.ph = 'end'; ch = true; } return ch; },
    result: S => ({ title: S.g.won ? 'You escaped' : 'Out of time', good: !!S.g.won, text: S.g.won ? `${U.mmss(S.g.tl)} left on the clock, with ${S.g.miss || 'no'} mistake${S.g.miss === 1 ? '' : 's'}.` : `You opened ${S.g.st} of 5 locks.` }),
    mount(root, v) {
      V = v; el = root; sig = ''; pick = -1; side = 0; stage = -1; seenBad = v.S.g.bad || 0; seenGood = v.S.g.good || 0;
      el.innerHTML = '<div class="esc"><div class="view3"></div><ol class="door"></ol><div class="room"><header><div><small class="where"></small><h2></h2></div><span class="clock"></span></header><div class="panel"></div><footer><span class="miss"></span><span class="pt"></span><button class="swap go" hidden></button></footer></div></div>';
      this.mount3?.(el, v); if (v.demo) return;
      el.onclick = e => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, send = a => V.act({ ...a, d: side });
        if (b.classList.contains('swap')) { side = 1 - side; draw(); return; } Sound.play('click');
        if (d.cab) { pick = pick === +d.cab ? -1 : +d.cab; draw(); } else if (d.sock) { if (pick >= 0) { send({ t: 'plug', i: pick, j: +d.sock }); pick = -1; } } else if (d.gl) send({ t: 'gl', i: +d.gl }); else if (d.go) send({ t: 'go', i: +d.go }); else if (d.num) send({ t: 'num', i: +d.num }); else if (d.key) send({ t: 'key', i: +d.key }); else if (d.act) send({ t: d.act });
      };
      this._k = e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const i = { ArrowUp: -6, ArrowDown: 6, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (i && V.S.g.st === 2 && (V.solo ? side : V.seat) === 0) { e.preventDefault(); V.act({ t: 'go', i, d: side }); } }; addEventListener('keydown', this._k);
    },
    unmount() { this.unmount3?.(); removeEventListener('keydown', this._k); el.onclick = null; },
    frame(v, now, dt) { V = v; if (v.demo) { this.frame3?.(v, now, dt, 0); return; } draw(); this.frame3?.(v, now, dt, V.solo ? side : V.seat === 1 ? 1 : 0); const left = v.S.g.tl - (v.host || v.S.ph !== 'play' ? 0 : (now - v.gotAt) / 1000), c = el.querySelector('.clock'), t = U.mmss(left); if (c.textContent !== t) { c.textContent = t; c.classList.toggle('low', left < 60); } },
    _t: { make, N },
  };
}
