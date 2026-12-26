'use strict';
// Shared helpers: numbers, text, seeded random, and the audio context.
const Arcade = { games: {} };
const U = {
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  num: (v, d = 0) => (Number.isFinite(+v) ? +v : d),
  r3: v => Math.round(v * 1000) / 1000,
  r6: v => Math.round(v * 1e6) / 1e6,
  rng(seed) {
    let a = (seed >>> 0) || 1;
    const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.shuffle = arr => { const r = arr.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
    return f;
  },
  seed: () => 1 + Math.floor(Math.random() * 1e9),
  gauss: () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15,
  angDiff: (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; },
  plural: (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`,
};
const COLORS = ['#f07a86', '#3fbfae'], BOT_NAMES = ['Luna', 'Ember', 'Moth', 'Willow', 'Rook', 'Clover', 'Finch', 'Ivy'];
const Sound = {
  on: true, demo: false, ctx: null,
  wake() { try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); } catch { /* no audio here */ } },
};
