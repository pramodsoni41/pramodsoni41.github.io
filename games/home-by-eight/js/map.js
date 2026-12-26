'use strict';
/* The city on paper: drawn once from the same streets and houses, then used small in the corner and large on its own page. */
var Atlas = (() => {
  const K = 3, S = City.SIZE, N = S * K, COL = { story: '#f6b90f', side: '#4fd8e8', fare: '#ffffff', shop: '#9adf6a' }; let base = null;
  const px = v => (v + S / 2) * K;
  function draw(G) {
    const c = base = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), { P, roads, LAKE, HILL } = City, W = G.W;
    g.fillStyle = '#3a372f'; g.fillRect(0, 0, N, N); g.fillStyle = '#34452a'; g.fillRect(0, 0, px(-152), N); g.fillStyle = '#4b6a34'; for (const q of W.plots) g.fillRect(px(q.x - q.w / 2), px(q.z - q.d / 2), q.w * K, q.d * K);
    g.fillStyle = '#27566a'; g.fillRect(px(-149), 0, 40 * K, N); g.fillStyle = '#48612f'; for (const [x, z, w, d] of [[24, -22, 40, 40], [-25, 76, 40, 36], [177, -23, 40, 40], [75, 175, 34, 34]]) g.fillRect(px(x - w / 2), px(z - d / 2), w * K, d * K);
    const oval = (o, k, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(px(o.x), px(o.z), o.a * k * K, o.b * k * K, 0, 0, 7); g.fill(); }; oval(HILL, 1, '#4f5a34'); oval(HILL, .6, '#63693f'); oval(LAKE, 1, '#27566a'); g.fillStyle = '#27566a'; g.fillRect(px(-81), px(-31), 14 * K, 14 * K);
    for (const [w, f] of [[3.4, '#2a2823'], [0, '#a39c8b']]) for (const o of roads) { g.strokeStyle = o.lane && !w ? '#7f7869' : f; g.lineWidth = (o.w + w) * K; g.lineCap = 'round'; g.beginPath(); g.moveTo(px(P[o.a][0]), px(P[o.a][1])); g.lineTo(px(P[o.b][0]), px(P[o.b][1])); g.stroke(); }
    g.strokeStyle = '#1b1a18'; g.lineWidth = 2 * K; g.setLineDash([2 * K, 2 * K]); for (const x of [118, 123]) { g.beginPath(); g.moveTo(px(x), 0); g.lineTo(px(x), N); g.stroke(); } g.setLineDash([]);
    g.fillStyle = '#5e584c'; for (const b of W.boxes) { if (b.h < 2.4 || b.hw * b.hd < 5) continue; g.save(); g.translate(px(b.x), px(b.z)); g.rotate(-Math.atan2(b.s, b.c)); g.fillRect(-b.hw * K, -b.hd * K, b.hw * 2 * K, b.hd * 2 * K); g.restore(); }
  }
  const dot = (g, x, y, r, c, edge = 2) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = edge; g.strokeStyle = '#14161a'; g.stroke(); };
  const me = (g, x, y, a, r) => { g.save(); g.translate(x, y); g.rotate(Math.PI - a); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .42); g.lineTo(-r * .72, r * .8); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#14161a'; g.stroke(); g.restore(); };
  const auto = (g, x, y, r) => { g.fillStyle = '#f6b90f'; g.strokeStyle = '#14161a'; g.lineWidth = 2; g.beginPath(); g.rect(x - r * .7, y - r, r * 1.4, r * 2); g.fill(); g.stroke(); };
  function path(g, G, f, w) { const q = G.goal; if (!q) return; const r = G.path; if (!r?.length) return; g.strokeStyle = '#f6b90f'; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); r.forEach((p, i) => { const [x, y] = f(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }
  function small(cv, G) {
    if (!base) draw(G); const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth * d | 0; if (!w) return; if (cv.width !== w) cv.width = cv.height = w; const g = cv.getContext('2d'), R = G.mode === 'auto' ? 74 : 52, k = w / 2 / R, { x, z } = G.me.p, f = (X, Z) => [w / 2 + (X - x) * k, w / 2 + (Z - z) * k];
    g.fillStyle = '#201f1b'; g.fillRect(0, 0, w, w); g.imageSmoothingEnabled = true; g.drawImage(base, px(x - R), px(z - R), R * 2 * K, R * 2 * K, 0, 0, w, w); path(g, G, f, 4 * d);
    const edge = (X, Z, r, c) => { let [a, b] = f(X, Z), u = a - w / 2, v = b - w / 2; const l = Math.hypot(u, v), m = w / 2 - r - 2 * d; if (l > m) { u *= m / l; v *= m / l; } dot(g, w / 2 + u, w / 2 + v, r, c, 1.5 * d); };
    for (const i of G.icons()) { const l = Math.hypot(i.x - x, i.z - z); if (i.kind === 'story' || l < R) edge(i.x, i.z, (i.kind === 'fare' ? 3.4 : 4.6) * d, COL[i.kind]); } const q = G.goal; if (q) edge(q.x, q.z, 5.6 * d, '#ff7a2a'); if (G.mode === 'foot') { const [a, b] = f(G.au.x, G.au.z); auto(g, a, b, 4.5 * d); } me(g, w / 2, w / 2, G.me.a, 8 * d);
  }
  function big(cv, G) {
    if (!base) draw(G); const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth * d | 0; if (!w) return; if (cv.width !== w) cv.width = cv.height = w; const g = cv.getContext('2d'), k = w / S, f = (X, Z) => [(X + S / 2) * k, (Z + S / 2) * k]; g.drawImage(base, 0, 0, w, w); path(g, G, f, 4 * d); const fs = Math.max(12.5, Math.min(15, cv.clientWidth / 46)) * d; g.font = `600 ${fs}px Mukta, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const used = [], text = (t, x, y, c) => { const m = g.measureText(t).width; x = Math.max(m / 2 + 4, Math.min(w - m / 2 - 4, x)); for (const o of [0, -fs * 2.3]) { const r = [x - m / 2, y + o - fs * .6, m, fs * 1.2]; if (used.some(q => r[0] < q[0] + q[2] && r[0] + r[2] > q[0] && r[1] < q[1] + q[3] && r[1] + r[3] > q[1])) continue; used.push(r); g.lineWidth = 4 * d; g.strokeStyle = 'rgba(18,18,16,.9)'; g.lineJoin = 'round'; g.strokeText(t, x, y + o); g.fillStyle = c; g.fillText(t, x, y + o); return; } };
    const ic = G.icons(); for (const i of ic) { const [x, y] = f(i.x, i.z); dot(g, x, y, (i.kind === 'fare' ? 4 : 6) * d, COL[i.kind], 2 * d); } for (const i of ic) if (i.kind === 'story' || i.kind === 'side') { const [x, y] = f(i.x, i.z); text(i.name, x, y + 14 * d, COL[i.kind]); }
    for (const [n, p] of Object.entries(G.W.places)) { const seen = G.st.found.includes(n), [x, y] = f(p.x, p.z); if (seen) text(p.name, x, y + 11 * d, '#efe7d6'); else { g.fillStyle = 'rgba(239,231,214,.6)'; g.fillText('?', x, y); } }
    if (G.mode === 'foot') { const [a, b] = f(G.au.x, G.au.z); auto(g, a, b, 6 * d); } const q = G.goal; if (q) { const [x, y] = f(q.x, q.z); dot(g, x, y, 7 * d, '#ff7a2a', 2.5 * d); } const [x, y] = f(G.me.p.x, G.me.p.z); me(g, x, y, G.me.a, 11 * d);
  }
  return { small, big, at: (cv, e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width - .5) * S, ((e.clientY - r.top) / r.height - .5) * S]; } };
})();
