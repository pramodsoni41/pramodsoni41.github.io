'use strict';
// The view every game shares: cameras, the pull-back shot, the dotted path, the helper, scores, and playing a shot back in real time.
const Table = (() => {
  if (!Desk.ok) return { mount(D, root) { root.innerHTML = '<p class="nogl">These games need 3D graphics, which this browser has turned off.</p>'; }, unmount() {}, frame() {} };
  const T = Desk.T, V3 = T.Vector3, { clamp } = U;
  let D, V, el, kit, W, A = 0, P = 0, PL = 0, turn = '', anim = null, seen = -1, drag = null, kb = false, wet = false, keys = new Set(), top = false, off = [], poses = {}, fitKey = '', adv = null, tip = null, said = '', saidAt = -1e9, lastMsg = '', msgAt = -1e9, evs = 0, pathKey = '', path = null, demoT = 0, warm = -1e9;
  const mine = () => V.S.ph === 'play' && V.S.g.sub === 'aim' && V.seat === V.S.g.t && !anim, sgn = () => (D.flip && V.flip ? -1 : 1), q$ = s => el.querySelector(s), say = t => { said = t; saidAt = performance.now(); }, pan = x => clamp(x / 160, -1, 1);
  const ground = e => { const r = el.getBoundingClientRect(), p = G3.toGround(e.clientX - r.left, e.clientY - r.top, W.cam, r.width, r.height, 0); return p && [p[0] * sgn(), p[1] * sgn()]; };
  function shoot() { const g = V.S.g; if (!mine() || P < .04) { P = 0; return; } Sound.wake(); V.act({ t: 'shot', n: g.n, m: [PL, A, P].map(U.r6) }); warm = performance.now(); tip = null; kb = false; P = 0; }
  // Games with several pieces: choose which one to flick.
  function choose(k) { if (k === undefined || k === PL) return; PL = k; P = 0; tip = adv = null; A = D.aim(V.S.g, V.seat, k); Tune.tick(); }
  function setPull(dx, dy, ex, ey) {
    const h = el.clientHeight, w = el.clientWidth; if (D.spring) { P = clamp((ey - 6) / (h * .3), 0, 1); A = -Math.PI / 2; } else { P = clamp((Math.hypot(ex, ey) - 8) / (Math.min(w, h) * .3 + 30), 0, 1); if (Math.hypot(dx, dy) > 2) A = Math.atan2(dy, dx); }
    if (tip && P > .02) { if (Math.abs(U.angDiff(A, tip.m[1])) < .17) A = tip.m[1]; if (Math.abs(P - tip.m[2]) < .055) P = tip.m[2]; }
  }

  function grip(how, e) { const r = el.getBoundingClientRect(), p = ground(e) || [0, 0]; if (V.S.ph !== 'play' || (D.turns || D.free) && !mine()) { if (how !== 'cancel') return; } if (how === 'down') kb = false; D.drag(ctx(performance.now(), 0), how, ...p, e.clientX - drag.x, e.clientY - drag.y, e.clientX - r.left, e.clientY - r.top); }
  function controls() {
    const pad = q$('.table'), on = (t, k, f, o) => { t.addEventListener(k, f, o); off.push(() => t.removeEventListener(k, f, o)); };
    on(pad, 'pointerdown', e => { if (e.button) return; Sound.wake(); e.preventDefault(); document.activeElement?.blur?.(); if (drag) return; pad.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, g: ground(e), far: false }; if (D.drag) grip('down', e); else if (D.picks && mine() && drag.g) choose(D.pick(V.S.g, V.seat, ...drag.g)); });
    on(pad, 'pointermove', e => { if (D.drag) { if (drag?.id === e.pointerId) grip('move', e); return; } if (drag?.id !== e.pointerId || D.tap) return; const ex = e.clientX - drag.x, ey = e.clientY - drag.y; if (Math.hypot(ex, ey) > 7) drag.far = true; if (!drag.far || !mine()) return; const p = ground(e); if (p && drag.g) { kb = false; setPull(drag.g[0] - p[0], drag.g[1] - p[1], ex, ey); } });
    const up = e => { if (drag?.id !== e.pointerId) return; const d = drag; if (D.drag) { grip(e.type === 'pointercancel' ? 'cancel' : 'up', e); drag = null; return; } drag = null; if (e.type === 'pointercancel') { P = 0; return; } if (D.tap) { const p = ground(e), r = el.getBoundingClientRect(); if (p && V.S.ph === 'play' && (!D.turns || mine()) && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 16) { kb = false; D.tap(ctx(performance.now(), 0), ...p, e.clientX - r.left, e.clientY - r.top); } return; } if (d.far) shoot(); }; on(pad, 'pointerup', up); on(pad, 'pointercancel', up);
    on(el, 'click', e => { const b = e.target.closest('button'); if (!b) return; Sound.wake(); if (e.detail) b.blur(); if (b.dataset.k === 'view') top = !top; else if (b.dataset.k === 'best') ask(); else if (b.dataset.k === 'next') { if (mine()) choose((PL + 1) % D.picks); } else if ('claim' in b.dataset) V.act({ t: 'claim' }); else D.press?.[b.dataset.k]?.(ctx(performance.now(), 0)); });
    const sl = q$('.slide input'); if (sl) on(sl, 'input', () => { Sound.wake(); PL = sl.value / 100 * D.place * sgn(); if (tip) tip.t = 1; });
    on(window, 'keydown', e => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '') && e.target.type !== 'range' || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('#over:not([hidden])')) return; const btn = e.target.tagName === 'BUTTON'; if (btn && /Space|Enter/.test(e.code)) return;
      if (e.code === 'KeyV' && !D.noTop) { top = !top; return; } if (D.key) { if (/Arrow|Enter|Space/.test(e.code)) kb = true; keys.add(e.code); if (V.S.ph === 'play' && (!D.turns || mine()) && D.key(ctx(performance.now(), 0), e.code)) e.preventDefault(); return; } if (e.target.type === 'range') return;
      if (e.code === 'KeyB' && !e.repeat) ask(); if (D.picks && mine() && !e.repeat && /^Key[AD]$/.test(e.code)) choose((PL + (e.code === 'KeyD' ? 1 : D.picks - 1)) % D.picks); if (/^Arrow|Space|Enter/.test(e.code)) e.preventDefault(); if (e.code === 'Escape') { P = 0; kb = false; } if (/^Arrow/.test(e.code) && mine() && !kb) { kb = true; P = tip ? tip.m[2] : .4; if (tip) A = tip.m[1]; } if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && kb) shoot(); keys.add(e.code);
    }); on(window, 'keyup', e => keys.delete(e.code)); on(window, 'blur', () => keys.clear());
  }
  function keysStep(dt) { if (!mine() || !keys.size) return; const k = c => (keys.has(c) ? 1 : 0), slow = k('ShiftLeft') || k('ShiftRight') ? .15 : 1; if (!D.spring) A += (k('ArrowRight') - k('ArrowLeft')) * dt * .7 * slow; if (kb) P = clamp(P + (k('ArrowUp') - k('ArrowDown')) * dt * .5 * slow, .05, 1); if (D.place) PL = clamp(PL + (k('KeyD') - k('KeyA')) * dt * D.place * .7 * sgn(), -D.place, D.place); }

  // The helper tries many shots out ahead of time and marks a good one.
  function ask() { if (!mine() || adv || D.spring || !D.sim) return; adv = { n: V.S.g.n, a: D.adviser(V.S.g, V.seat, 2) }; say('Looking for a good shot…'); }
  function helper(dt) {
    const g = V.S.g; if (adv && (adv.n !== g.n || !mine())) adv = null; if (tip && (tip.n !== g.n || !mine())) tip = null;
    if (adv && adv.a.step(6)) { tip = { n: g.n, m: adv.a.best, t: 0 }; adv = null; Tune.idea(); said = ''; }
    if (tip && tip.t < 1 && !drag) { tip.t += dt / .8; if (D.picks) PL = tip.m[0]; else PL += (tip.m[0] - PL) * (1 - Math.exp(-dt * 8)); if (tip.t >= 1) PL = tip.m[0]; }
  }
  // Dots along the way: play the shot ahead, note where it goes, stop soon after it touches something.
  function preview(g, m) {
    const key = [g.n, ...m.map(v => v.toFixed(4))].join(); if (key === pathKey) return path; pathKey = key; const L = D.look; if (!L) return path = null; const s = D.trial(g, V.seat, m), o = s.b[s.shot], pts = []; let len = 0, lx = o.x, ly = o.y, hits = 0, end = L.len, ghost = null, j = -1, jx = 0, jy = 0, jl = 0, n = 0; const gap = 9;
    while (!s.done && len < end && n < 90) { const e0 = s.ev.length; s.step(); const d = Math.hypot(o.x - lx, o.y - ly); if (d >= gap) { len += d; lx = o.x; ly = o.y; pts.push([o.x, o.y, 0, o.z || 0]); n++; } for (let k = e0; k < s.ev.length; k++) { const e = s.ev[k]; if (e[4] !== s.shot && e[5] !== s.shot || e[1] < 14 && e[0] !== 'h') continue; if (e[0] === 'b' && j < 0 && s.b[e[4] === s.shot ? e[5] : e[4]]) { j = e[4] === s.shot ? e[5] : e[4]; jx = s.b[j].x; jy = s.b[j].y; ghost = [o.x, o.y]; end = Math.min(end, len + L.after); } else if (++hits >= L.hits) { end = Math.min(end, len + L.after); ghost = ghost || [o.x, o.y]; } } if (j >= 0) { const q = s.b[j], d2 = Math.hypot(q.x - jx, q.y - jy); if (d2 >= gap && jl < 64) { jl += d2; jx = q.x; jy = q.y; pts.push([jx, jy, 1]); n++; } } if (!o.on) break; }
    return path = { pts, ghost };
  }
  function guides(c) {
    const { g, now, my, am } = c, G = W.guide, B = W.beads, sg = c.sg; G.begin(el, now); if (D.sim) B.count = 0; if (!my || !D.sim) return; const [ox, oy] = D.from(g, V.seat, PL), lift = D.lift ? D.lift(g, ox, oy) : 0, R = D.R, m = P >= .04 ? [PL, A, P] : tip && tip.t >= .6 ? tip.m : null, gold = tip && P < .04;
    if (D.spring || D.free) return void am; if (P < .04) G.ring(G.halo, ox * sg, lift + 1.2, oy * sg, R * 1.55 + Math.sin(now / 420) * .6, tip ? '#ffd98a' : '#ffffff', .85, .05);
    else { const l = 14 + P * 62, dx = Math.cos(A), dy = Math.sin(A); G.lay(G.aim, [(ox - dx * R) * sg, lift + 3, (oy - dy * R) * sg], [(ox - dx * (R + l)) * sg, lift + 3, (oy - dy * (R + l)) * sg], { px: 5 - P * 2, o: .95, tail: .1, c: P < .4 ? '#bfe3c8' : P < .72 ? '#ffd98a' : '#ff9a6a', hot: 1.5 }); }
    if (!m) return; const p = preview(g, m); if (!p) return; const n = p.pts.length; W.beads.material.color.setRGB(...(gold ? [2.5, 1.35, .22] : [2.6, 2.5, 2.3])); p.pts.forEach(([x, y, , z], i) => B.setMatrixAt(i, G3.place(x * sg, (D.lift ? D.lift(g, x, y) : 0) + (z || 0) + (D.rise || .7), y * sg, 0, 0, 0, 1.55 * (1 - i / n * .55)))); B.count = n; B.instanceMatrix.needsUpdate = true; if (p.ghost) G.ring(G.mouth, p.ghost[0] * sg, (D.lift ? D.lift(g, ...p.ghost) : 0) + 1.2, p.ghost[1] * sg, R * 1.02, '#ffffff', .7, .06);
  }

  // Sounds for whatever happened in the last few steps.
  function hear(e, g) {
    const [k, v, x, y, i, j] = e, X = pan(x * sgn()); if (D.hear) { if (!V.demo) D.hear(e, X); return; } if (V.demo) { if (k === 'p' && kit.flash) kit.flash[j] = 1; return; }
    if (k === 'b') D.disc ? Tune.clack(v, X) : Tune.hit(i, j, v, X); else if (k === 'p') { if (kit.flash) { kit.flash[j] = 1; Tune.pin(j, v, X, y); } else if (D.disc) Tune.peg(v, X); else Tune.peg(v * .7, X); } else if (k === 'c') { if (!D.spring) Tune.bump(v * 1.4, X); else if (v > 60) Tune.bump(v * .6, X); } else if (k === 'h') Tune.cup(X, D.spring ? D.HOLES[j].v >= 50 : true); else if (k === 'x') Tune.drop(X); void g;
  }
  function follow(now) {
    const g = V.S.g; if (g.sub === 'roll' && g.sh.n !== seen) { seen = g.sh.n; evs = 0; anim = { n: g.sh.n, t0: now + 40, sim: D.sim(g, g.sh), p: g.sh.p, x: g.sh.x, hit: false }; } if (!anim) return;
    const s = anim.sim, want = (now - anim.t0) / 1000; if (want > 0 && !anim.hit) { anim.hit = true; if (!V.demo) D.spring ? Tune.spring(anim.p, .7) : Tune.flick(anim.p, pan(anim.x * sgn())); }
    let n = 0; while (!s.done && s.t < want && n++ < 1500) s.step(); if (s.t < want - 2) while (!s.done && s.t < want) s.step(); for (; evs < s.ev.length; evs++) hear(s.ev[evs], g);
    if (!V.demo) { let v = 0, x = 0; for (const o of s.b) if (o.on && o.m) { const q = Math.hypot(o.vx, o.vy); v += q; x += q * o.x; } Tune.roll(s.done || want <= 0 ? 0 : v * (D.disc ? .8 : 1.2), v ? pan(x / v * sgn()) : 0); }
    if (s.done && want > s.t + .3 && (g.sub !== 'roll' || g.sh.n !== anim.n)) anim = null;
  }

  // ---- cameras ---------------------------------------------------------------
  function camera(c) {
    const { now, dt, demo } = c, w = el.clientWidth, h = el.clientHeight, tall = h > w * 1.05, L = D.desk, box = D.boxOf ? D.boxOf(c, kit) : L.box, low = h < 520, side = demo && w >= 760, pt = demo && !side ? Math.round(document.querySelector('#hub:not([hidden]) .panel0, #lobby:not([hidden]) .card')?.getBoundingClientRect().top || 0) : 0, fk = [w, h, box.flat().join(), demo, side, pt].join();
    if (fk !== fitKey) {
      fitKey = fk; const cam = W.tmp; cam.aspect = w / h; cam.fov = 34; const xs = box.map(p => p[0]), zs = box.map(p => p[2]), at = new V3((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2);
      const pad = side ? [96 / h, 44 / w, 56 / h, 454 / w] : demo ? [76 / h, .03, Math.max(.3, 1 - ((document.querySelector('#hub:not([hidden]) .panel0, #lobby:not([hidden]) .card')?.getBoundingClientRect().top || h * .5) - 14) / h), .03] : [(low ? 56 : w < 560 ? 118 : w < 760 ? 80 : 72) / h, 10 / w, (low ? 62 : tall ? 122 : 116) / h, 10 / w];
      const mk = p => { const [d, b] = G3.fit(cam, at, p, 0, box, pad); return { pos: new V3(0, Math.sin(p) * d, Math.cos(p) * d).add(at), at, d, p, fov: 34, off: [((b[0] + b[1]) / 2 - (pad[3] - pad[1])) / 2, -((b[2] + b[3]) / 2 - (pad[2] - pad[0])) / 2] }; }; poses = { wide: mk(tall ? L.pitchTall || L.pitch + .1 : demo ? L.pitch - .2 : L.pitch), top: mk(1.52) };
    }
    let to = top && !demo ? poses.top : poses.wide; if (!top && !demo && D.cam) to = D.cam(c, poses.wide) || to;
    if (demo) { demoT += dt; const a = c.calm ? 0 : Math.sin(demoT * .1) * .13, { d, p, at } = poses.wide; to = { ...to, pos: new V3(Math.sin(a) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(a) * Math.cos(p) * d).add(at) }; }
    if (!W.pos) { W.pos = to.pos.clone(); W.look = to.at.clone(); W.off = to.off.slice(); } const k = 1 - Math.exp(-dt * (D.cam && anim ? 2.6 : 3.4)), cam = W.cam; W.pos.lerp(to.pos, k); W.look.lerp(to.at, k); W.off = W.off.map((q, i) => q + (to.off[i] - q) * k);
    cam.position.copy(W.pos); cam.fov = 34; cam.aspect = w / h; cam.setViewOffset(w, h, W.off[0] * w, W.off[1] * h, w, h); cam.updateProjectionMatrix(); cam.lookAt(W.look); cam.updateMatrixWorld();
  }

  const still = matchMedia('(prefers-reduced-motion:reduce)');
  function ctx(now, dt) { const g = V.S.g, my = mine(); return { S: V.S, g, kit, now, dt, my, am: my ? [PL, A, P] : g.am || [0, 0, 0], aiming: !anim && g.sub === 'aim' && V.S.ph === 'play', sim: anim?.sim || null, sg: sgn(), guide: W.guide, el, keys, rain: wet, tip: tip && tip.t >= .6 ? tip.m : null, scr: p => G3.toScreen(p, W.cam, el.clientWidth, el.clientHeight), demo: V.demo, act: V.act, say, kb, calm: still.matches }; }
  return {
    mount(d, root, v) {
      D = d; V = v; const n = v.S.seats.length; root.innerHTML = `<div class="game${D.desk.yard ? ' yard' : ''}"><div class="table"></div>${v.demo ? '' : `<div class="cards">${Array.from({ length: n }, (_, i) => `<div class="pp" data-p="${i}"></div>`).join('')}<div class="mid"></div></div><div class="shout" role="status"></div><div class="dock"><p class="role" aria-live="polite"></p><div class="gauge" hidden><b></b><u></u></div><div class="keys">${(D.buttons || (D.spring || !D.sim ? [] : [['best', 'Best shot']])).map(([k, t, go]) => `<button type="button" data-k="${k}"${go ? ' class="go"' : ''}>${t}</button>`).join('')}${D.place ? '<label class="slide"><span class="sr">Place on the start line</span><input type="range" min="-100" max="100" value="0"></label>' : ''}${D.noTop ? '' : '<button type="button" data-k="view">Top view</button>'}</div></div>`}</div>`;
      el = root.firstChild; W = Desk.use(D); kit = W.sets[D.id].kit; D.reset?.(kit); W.pos = null; fitKey = ''; anim = null; drag = null; turn = ''; P = 0; PL = 0; kb = false; adv = tip = null; path = null; pathKey = ''; lastMsg = ''; said = ''; top = false; keys.clear(); const g = v.S.g; seen = g.sub === 'roll' ? g.sh.n - 1 : g.n; if (!v.demo) controls();
    },
    unmount() { off.forEach(f => f()); off = []; anim = null; Tune.roll(0, 0); Tune.frame(0, false, false); if (W) { W.guide.hide(); W.beads.count = 0; } el = null; },
    frame(d, v, now, dt, rain) {
      if (!el) return; V = v; wet = rain; const S = v.S, g = S.g; if (D.sim) follow(now); const my = mine(), key = my && (D.sim || D.turns) ? [S.no, D.sim ? g.n : '', g.t].join() : ''; if (my && key !== turn) { turn = key; if (D.sim) { PL = D.picks ? D.idle(g)[0] : 0; P = 0; kb = false; A = D.idle(g)[1]; } if (!v.demo && S.seats.length > 1) Tune.turn(); } if (!my && turn && g.sub !== 'roll' && !anim && (D.sim || g.t !== v.seat)) turn = ''; if (!my) P = 0;
      keysStep(dt); if (!v.demo) { if (D.sim) helper(dt); if (my && D.free) [PL, A, P] = D.free(ctx(now, dt)); if (my && D.sim) v.input({ n: g.n, m: [PL, A, P].map(U.r3) }); Tune.frame(now, true, rain); }
      D.ready?.(g, kit); const c = ctx(now, Math.min(dt, .05)); camera(c); guides(c); if (!D.sim) { W.guide.begin(el, now); if (v.demo || D.turns) W.beads.count = 0; } D.paint(c); Desk.draw(el, now, Math.min(dt, .05), { moved: !!D.disc || !!D.lift || D.spring || D.anim, dof: top && !v.demo ? .4 : 1, foc: D.desk.foc, rain }); if (!v.demo) hud(c, now);
    },
    get busy() { return !!anim; }, _v: () => ({ A, P, PL, tip, anim: !!anim, cam: W?.cam }),
  };

  function hud(c, now) {
    const { S, g, my } = c, P1 = D.free ? 0 : P, me = V.seat, set = (n, x) => { if (n && n._h !== x) n.innerHTML = n._h = x; }, text = (n, x) => { if (n && n.textContent !== x) n.textContent = x; }, n = S.seats.length;
    if (!anim) el.querySelectorAll('.pp').forEach((q, i) => { const p = D.pips(S, g, i); q.style.setProperty('--t', COLORS[i]); set(q, `<b>${U.esc(S.seats[i]?.n)}${n > 1 && i === V.me && S.seats[i].n !== 'You' && !S.seats[1 - i]?.here ? ' <em>(you)</em>' : ''}</b><strong>${D.num ? D.num(S, g, i) : U.num(g.sc[i])}</strong><div>${Array.from({ length: p.n }, (_, k) => `<i class="${k < p.on ? '' : 'gone'}"></i>`).join('')}<span>${U.esc(p.note)}</span></div>`); q.classList.toggle('on', n > 1 && S.ph === 'play' && g.t === i && g.sub !== 'over'); });
    text(q$('.mid'), D.mid(S, g)); const mk = g.n + (g.sub || '') + g.msg; if (!anim && mk !== lastMsg) { const old = lastMsg; lastMsg = mk; msgAt = now; if (g.msg && old && /comes off|picks? up|Not quite|slides off/.test(g.msg)) Tune.oops(); } text(q$('.shout'), !anim && now - msgAt < 4200 && P1 < .04 && !tip ? g.msg : '');
    let r = ''; if (S.ph === 'play' && !anim) { const o = S.seats[1 - me]; if (me < 0) r = 'Watching. You can join the next game.'; else if (o?.gone) r = `${U.esc(o.n)} left. <button type="button" class="go" data-claim>Finish here</button>`; else if (now - saidAt < 5200 && said) r = U.esc(said); else if (!g.sub || g.sub === 'aim') r = my || !g.sub ? (P1 >= .04 ? (tip ? 'Let go when the bar meets the mark.' : 'Let go to play.') : tip ? D.free ? 'Drop it on the gold ring.' : 'Pull straight back from the gold dots until the bar meets the mark.' : `${S.seats[1 - g.t]?.here || S.seats[g.t]?.here ? U.esc(S.seats[g.t].n) + ': ' : ''}${D.hint(S, g, g.t)}`) : `${U.esc(S.seats[g.t]?.n)} is ${D.turns ? 'thinking' : 'lining up'}…`; } set(q$('.role'), r);
    const ga = q$('.gauge'), show = my && !D.free && (P >= .04 || !!tip) && !!D.sim; ga.hidden = !show; if (show) { ga.style.setProperty('--p', P); ga.style.setProperty('--s', tip ? tip.m[2] : -1); } const keysEl = q$('.keys'); keysEl.classList.toggle('off', !!(D.sim || D.turns) && !my); const sl = q$('.slide input'); if (sl) { sl.disabled = !my; if (document.activeElement !== sl || tip) sl.value = Math.round(PL * sgn() / D.place * 100); } const bs = q$('[data-k=best]'); if (bs) { bs.disabled = !my; bs.classList.toggle('busy', !!adv); } for (const [k, t] of D.buttons || []) { const b = q$(`[data-k=${k}]`); b.disabled = !!D.off?.(k, c); text(b, D.label?.(k, c) || t); } text(q$('[data-k=view]'), top ? 'Table view' : 'Top view');
  }
})();
