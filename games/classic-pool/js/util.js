'use strict';
// Shared helpers: random numbers, grid geometry, canvas stage with keyboard/mouse/touch, sound.
const Arcade = { games: {} };

const U = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  num: (v, d = 0) => (Number.isFinite(+v) ? +v : d),
  rng(seed) {
    let a = (seed >>> 0) || 1;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.int = n => Math.floor(f() * n);
    f.pick = arr => arr[f.int(arr.length)];
    f.shuffle = arr => { const r = arr.slice(); for (let i = r.length - 1; i > 0; i--) { const j = f.int(i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };
    return f;
  },
  seed: () => 1 + Math.floor(Math.random() * 1e9),
  angDiff: (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; },
  mmss: s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },

  // Push a circle out of solid tiles.
  pushOut(p, r, solid, T) {
    for (let pass = 0; pass < 2; pass++) {
      const x0 = Math.floor((p.x - r) / T), x1 = Math.floor((p.x + r) / T), y0 = Math.floor((p.y - r) / T), y1 = Math.floor((p.y + r) / T);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (!solid(tx, ty)) continue;
        const nx = U.clamp(p.x, tx * T, tx * T + T), ny = U.clamp(p.y, ty * T, ty * T + T);
        const dx = p.x - nx, dy = p.y - ny, d = Math.hypot(dx, dy);
        if (d >= r) continue;
        if (d > 0.001) { p.x = nx + dx / d * r; p.y = ny + dy / d * r; }
        else { p.x += (p.x < tx * T + T / 2 ? -1 : 1) * r; }
      }
    }
  },
  // Is the straight line between two points free of solid tiles?
  clear(ax, ay, bx, by, solid, T) {
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 8);
    for (let i = 1; i < n; i++) if (solid(Math.floor((ax + (bx - ax) * i / n) / T), Math.floor((ay + (by - ay) * i / n) / T))) return false;
    return true;
  },
  // Breadth-first path over tiles; returns tiles after the start, or null.
  path(W, H, pass, sx, sy, gx, gy) {
    const key = (x, y) => y * W + x, prev = new Map([[key(sx, sy), -1]]), q = [[sx, sy]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      if (x === gx && y === gy) {
        const out = []; let k = key(x, y);
        while (prev.get(k) !== -1) { out.push([k % W, Math.floor(k / W)]); k = prev.get(k); }
        return out.reverse();
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(key(nx, ny))) continue;
        if (!pass(nx, ny) && !(nx === gx && ny === gy)) continue;
        prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]);
      }
    }
    return null;
  },
  rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); },
  disc(c, x, y, r, fill) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); },
  oval(c, x, y, rx, ry, fill) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); },
};

const PLAYER_COLORS = ['#d8432b', '#2a6fb0', '#e9a21b', '#3d8b4a', '#8a4a9e', '#1f9a97', '#c96a9b', '#6b5b4b'];
const BOT_NAMES = ['Biscuit', 'Gizmo', 'Pickle', 'Waffles', 'Turnip', 'Rivet', 'Noodle', 'Moss'];

const Sound = {
  on: true, demo: false, ctx: null,
  wake() { try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); } catch { /* no audio */ } },
  tone(f, t, type = 'square', v = .06, slide = 0, delay = 0) {
    const a = this.ctx; if (!this.on || this.demo || !a || a.state !== 'running') return;
    const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(f, s); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), s + t);
    g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + t);
    o.connect(g).connect(a.destination); o.start(s); o.stop(s + t);
  },
  noise(t, v = .12, freq = 900) {
    const a = this.ctx; if (!this.on || this.demo || !a || a.state !== 'running') return;
    const n = Math.floor(a.sampleRate * t), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(), g = a.createGain(), l = a.createBiquadFilter();
    l.type = 'lowpass'; l.frequency.value = freq; g.gain.value = v; s.buffer = b; s.connect(l).connect(g).connect(a.destination); s.start();
  },
  play(k) {
    ({
      move: () => this.tone(220, .07, 'triangle', .12), take: () => { this.noise(.12, .15, 700); this.tone(140, .14, 'triangle', .14); },
      good: () => { this.tone(520, .1, 'triangle', .12); this.tone(780, .18, 'triangle', .12, 0, .1); },
      bad: () => this.tone(190, .28, 'sawtooth', .06, -110), click: () => this.tone(420, .04, 'square', .04),
      win: () => [523, 659, 784, 1046].forEach((f, i) => this.tone(f, .2, 'triangle', .12, 0, i * .12)),
      shot: () => { this.noise(.09, .12, 1800); this.tone(300, .08, 'square', .04, -180); }, boom: () => this.noise(.45, .28, 500),
      bounce: () => this.tone(900, .04, 'triangle', .05), brick: () => this.noise(.14, .12, 1200), hit: () => this.tone(240, .1, 'square', .06, -100),
      power: () => this.tone(440, .22, 'triangle', .12, 500), squeak: () => { this.tone(1250, .09, 'sine', .09, 500); this.tone(1500, .12, 'sine', .08, -500, .1); },
      swing: () => this.noise(.08, .06, 2600), morph: () => this.tone(300, .16, 'sine', .12, 420),
    }[k] || (() => {}))();
  },
};

// A canvas that fills its box, plus movement, aiming and firing for keyboard, mouse and touch.
function makeStage(el, { twin = false } = {}) {
  const cv = document.createElement('canvas'); cv.className = 'stage'; el.append(cv);
  const c = cv.getContext('2d'), keys = new Set(), sticks = {};
  const st = { cv, c, w: 0, h: 0, touch: false, px: null, py: null, down: false, firedAt: -1e9, sticks };
  const size = () => {
    const r = el.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    st.w = Math.max(1, r.width); st.h = Math.max(1, r.height); st.d = d;
    cv.width = Math.round(st.w * d); cv.height = Math.round(st.h * d);
  };
  const ro = new ResizeObserver(size); ro.observe(el); size();
  const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || '');
  const kd = e => {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(Arrow|Space)/.test(e.code) && !(e.code === 'Space' && e.target.tagName === 'BUTTON')) e.preventDefault();
    if (e.code === 'Space' && !e.repeat && e.target.tagName !== 'BUTTON') st.firedAt = performance.now();
    if (!e.repeat) st.onKey?.(e.code);
    keys.add(e.code);
  };
  const ku = e => keys.delete(e.code), blur = () => { keys.clear(); st.down = false; };
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const pd = e => {
    const [x, y] = at(e); Sound.wake(); e.preventDefault(); document.activeElement?.blur?.();
    if (e.pointerType === 'touch') {
      st.touch = true; cv.setPointerCapture(e.pointerId);
      const side = !twin || x < st.w / 2 ? 'L' : 'R';
      if (!sticks[side]) sticks[side] = { id: e.pointerId, ox: x, oy: y, x, y };
    } else { st.touch = false; st.px = x; st.py = y; if (e.button === 0) { st.down = true; st.firedAt = performance.now(); } }
  };
  const pm = e => {
    const [x, y] = at(e);
    if (e.pointerType === 'touch') { for (const k in sticks) if (sticks[k].id === e.pointerId) { sticks[k].x = x; sticks[k].y = y; } }
    else { st.touch = false; st.px = x; st.py = y; }
  };
  const pu = e => { if (e.pointerType === 'touch') { for (const k in sticks) if (sticks[k].id === e.pointerId) delete sticks[k]; } else st.down = false; };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  cv.addEventListener('pointerdown', pd); addEventListener('pointermove', pm); addEventListener('pointerup', pu); addEventListener('pointercancel', pu);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const vec = s => { if (!s) return null; const dx = s.x - s.ox, dy = s.y - s.oy, d = Math.hypot(dx, dy); return d < 8 ? null : { x: dx / Math.max(d, 44), y: dy / Math.max(d, 44), a: Math.atan2(dy, dx), d }; };
  st.move = () => {
    const v = vec(sticks.L); if (v) return [v.x, v.y];
    const k = (...n) => n.some(x => keys.has(x));
    const x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), y = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
    const n = x && y ? Math.SQRT1_2 : 1; return [x * n, y * n];
  };
  st.aim = () => vec(sticks.R);
  st.fire = () => st.down || keys.has('Space') || performance.now() - st.firedAt < 130 || !!vec(sticks.R);
  st.drawSticks = () => {
    for (const k in sticks) { const s = sticks[k], d = Math.hypot(s.x - s.ox, s.y - s.oy) || 1, m = Math.min(d, 44);
      c.globalAlpha = .35; U.disc(c, s.ox, s.oy, 50, '#fff'); c.globalAlpha = .75; U.disc(c, s.ox + (s.x - s.ox) / d * m, s.oy + (s.y - s.oy) / d * m, 22, '#fff'); c.globalAlpha = 1; }
  };
  st.destroy = () => { ro.disconnect(); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); removeEventListener('pointermove', pm); removeEventListener('pointerup', pu); removeEventListener('pointercancel', pu); cv.remove(); };
  return st;
}
