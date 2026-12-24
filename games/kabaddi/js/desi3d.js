'use strict';
// Shared 3D side of the playground games: jointed players, crowd, camera, prediction, buttons and labels.
const Desi3 = (() => {
  if (!G3.ok) return null; const { T: X, Kit, place, col } = G3, { TEAM, TCOL, on, move, dist } = Desi;
  const SKIN = ['#8d5a3b', '#a86f48', '#c48a5e', '#7a4a30'], HAIR = '#1c1416';
  const part = k => k.build(), unit = (a, b) => G3.memo('unit' + a, () => new X.SphereGeometry(1, a, b));
  // Spheres with only as many faces as their size can show.
  Kit.prototype.ball = function (q, c, x, y, z, o = {}) { const s = o.sx ?? 1; return this.add(q > 6 ? unit(16, 11) : q > 2.800 ? unit(10, 7) : unit(7, 5), c, x, y, z, { ...o, sx: q * s, sy: q * (o.sy ?? s), sz: q * (o.sz ?? s) }); };

  // One player, facing +x. Hips, shoulders and head are pivots, so every pose is a few angles.
  function figure(i, scene) {
    const c = TCOL[i % 2], hi = col(c).lerp(col('#ffffff'), .82), lo = col(c).multiplyScalar(.55), sk = SKIN[(i * 7 >> 1) % 4], v = (i >> 1) % 6, g = new X.Group(), b = new X.Group(), J = {};
    const torso = new Kit().lathe([[0, 0], [6.800, 0], [7.600, 2], [7.900, 9], [7, 15], [3.400, 17.600], [0, 18]], c, 0, 0, 0, { sx: .86, sz: 1.120, n: 18 }).cyl(7.500, 7.300, 2.200, hi, 0, 1.600, 0, { sx: .87, sz: 1.120, n: 18 }).box(.8, 7, 5, hi, -6.300, 9.500, 0, { r: .3 }).cyl(2.500, 2.900, 3, sk, 0, 18.500, 0, { n: 10 });
    for (const z of [-7.300, 7.300]) torso.box(9, 1.200, 1.400, hi, 0, 15.200, z * .78, { r: .4 }); J.torso = part(torso); J.torso.position.y = 17;
    const h = new Kit().ball(8.300, sk, 0, 7, 0, { sy: 1.040 }).ball(1.500, sk, 8.100, 6, 0); for (const z of [-3.100, 3.100]) h.ball(1.900, '#ffffff', 7, 8, z, { sx: .5 }).ball(1.150, '#1a1012', 7.900, 8, z, { sx: .5 }).box(.7, .7, 2.600, HAIR, 7.600, 11, z, { r: .2 }); h.box(.6, .7, 3.200, '#7c2f2b', 7.700, 3.300, 0, { r: .25 }); for (const z of [-8, 8]) h.ball(1.700, sk, 0, 6.500, z);
    h.ball(8.900, HAIR, -1.100, 8.600, 0, { sy: .92, sx: .96 }); if (v === 1) h.ball(4.200, HAIR, -6, 14.500, 0).ring(2.900, .8, hi, -4.700, 12.800, 0, { rx: 1.200, ry: .5 }); if (v === 3) for (const z of [-8, 8]) h.cyl(1.900, 1.100, 11, HAIR, -2, 1.500, z).ball(1.700, hi, -2, 5.500, z); if (v === 2) h.ball(9.600, hi, -.9, 11, 0, { sy: .68 }).ball(3.200, hi, 1.500, 18, 0).ring(8.500, 1.400, lo, -.6, 9.700, 0, { rx: Math.PI / 2 }); if (v === 4) h.ring(8.900, 1.100, hi, -.6, 9.500, 0, { rx: Math.PI / 2 }); if (v === 5) h.box(11, 2.200, 5, HAIR, 0, 16, 0, { r: 1 });
    J.head = part(h); J.head.position.set(.4, 36.500, 0);
    J.arm = [-1, 1].map(s => { const m = part(new Kit().ball(3.300, c, 0, 0, 0).cyl(3, 2.500, 6, c, 0, -3, 0, { n: 10 }).cyl(2.100, 1.800, 9, sk, 0, -9.500, 0, { n: 10 }).ball(2.500, sk, 0, -14.500, 0)); m.position.set(0, 31, s * 8.700); return m; });
    J.leg = [-1, 1].map(s => { const m = part(new Kit().cyl(4.300, 4, 8.500, lo, 0, -3.200, 0, { n: 12 }).cyl(4.150, 4.150, 1.200, hi, 0, -7.200, 0, { n: 12 }).cyl(2.500, 2.100, 9, sk, 0, -11.500, 0, { n: 10 }).box(8, 3.200, 4.800, '#f4efe8', 1.700, -15.700, 0, { r: 1.300 })); m.position.set(0, 17.500, s * 3.900); return m; });
    b.add(J.torso, J.head, ...J.arm, ...J.leg); const ring = new X.Mesh(new X.RingGeometry(15, 18.500, 36).rotateX(-Math.PI / 2), new X.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .95, depthWrite: false })); ring.position.y = 1.600;
    const tip = new X.Mesh(new X.ConeGeometry(5, 8, 4).rotateX(Math.PI), new X.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); g.add(b, ring, tip); scene.add(g); return { g, b, J, ring, tip, ph: i, sq: 0, ly: 0, cheer: 0, up: 0 };
  }
  // Blend towards the pose for a state; `o` may ask for jump height, a raised arm or lifted hands.
  function pose(f, e, dt, now, o = {}) {
    const J = f.J, k = Math.min(1, dt * 14), run = Math.min(1.15, e.m * .75), to = (m, z, x = 0) => { m.rotation.z += (z - m.rotation.z) * k; m.rotation.x += (x - m.rotation.x) * k; }; f.ph += dt * (4 + e.m * 6.5) * (e.m > .15 ? 1 : 0); f.cheer = Math.max(0, f.cheer - dt); const s = Math.sin(f.ph), idle = Math.sin(now / 520 + e.id);
    const sit = e.s === 1 ? 1 : 0, lie = e.s === 4 ? 1 : 0; f.sq += (sit - f.sq) * k; f.ly += (lie - f.ly) * Math.min(1, dt * 9); f.b.position.y = -f.sq * 10.500 + (o.jump || 0) + Math.abs(s) * run * 2.200 + (f.cheer > 0 ? Math.abs(Math.sin(now / 95 + e.id)) * 8 : 0) - f.ly * 2 + f.ly * 6; f.b.rotation.z = -f.ly * 1.480 - (e.d > 0 && !o.jump ? .5 : 0) - run * .13 - (e.s === 3 ? .42 : 0) + (e.s === 8 ? Math.sin(now / 70) * .16 : 0);
    J.torso.scale.y = 1 + idle * .012; J.head.rotation.y = e.m < .15 ? Math.sin(now / 900 + e.id * 2) * .3 : 0;
    if (sit) { to(J.leg[0], 1.450, -.25); to(J.leg[1], 1.450, .25); to(J.arm[0], .9, .1); to(J.arm[1], .9, -.1); return; }
    if (o.jump) { to(J.leg[0], 1.300); to(J.leg[1], .7); to(J.arm[0], 2.400, .5); to(J.arm[1], 2.400, -.5); return; }
    to(J.leg[0], s * run); to(J.leg[1], -s * run); if (f.cheer > 0) { to(J.arm[0], 2.900, .35); to(J.arm[1], 2.900, -.35); } else if (o.lift) { to(J.arm[0], 2.900, -.2); to(J.arm[1], 2.900, .2); } else if (e.s === 3 || e.d > 0 || o.reach) { to(J.arm[0], 1.550, -.25); to(J.arm[1], 1.550, .25); } else if (o.wide) { to(J.arm[0], .5 + s * .2, .95); to(J.arm[1], .5 - s * .2, -.95); } else { to(J.arm[0], -s * run * 1.100, .12); to(J.arm[1], o.hold ? 2.200 : s * run * 1.100, -.12); }
  }

  function crowd(scene, seats, tint) {
    const body = new Kit().lathe([[7, 0], [8, 6], [6.300, 15], [1.500, 18.500]], '#ffffff', 0, 0, 0, { n: 7 }).geos().s, ball = unit(7, 5), cap = G3.memo('cap', () => new X.SphereGeometry(1, 7, 3, 0, 6.2832, 0, 1.75)), head = new Kit().add(ball, '#ffffff', 0, 24, 0, { sx: 6.500 }).geos().s, hair = new Kit().add(cap, '#ffffff', 0, 25, 0, { sx: 7.200, sy: 7, sz: 7.200 }).geos().s, n = seats.length, r = U.rng(4);
    const mk = (g, f) => { const m = new X.InstancedMesh(g, G3.mats.s, n); m.frustumCulled = false; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setColorAt(i, col(f(i))); scene.add(m); return m; }, a = mk(body, i => (seats[i][4] ? seats[i][4] : r.pick(tint))), b = mk(head, () => r.pick(SKIN)), c = mk(hair, i => (i % 6 === 0 ? r.pick(tint) : HAIR)); let hype = 0, tick = 0;
    const set = (i, y) => { const [x, h, z, ry] = seats[i], p = place(x, h + y, z, 0, ry, 0); a.setMatrixAt(i, p); b.setMatrixAt(i, p); c.setMatrixAt(i, place(x - Math.sin(ry) * 1.5, h + y, z - Math.cos(ry) * 1.5, 0, ry, 0)); }; for (let i = 0; i < n; i++) set(i, 0);
    return { cheer: (q = 1) => { hype = Math.max(hype, q); }, step(now, dt) { hype = Math.max(0, hype - dt * .45); if (++tick % 2) return; for (let i = 0; i < n; i++) set(i, Math.max(0, Math.sin(now / (hype > .05 ? 105 : 520) + i * 1.7)) * (1.2 + hype * 11)); a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = c.instanceMatrix.needsUpdate = true; } };
  }
  function tree(k, x, z, s, leaf = ['#4f9a45', '#62b04f', '#3f8640']) { k.cyl(5 * s, 9 * s, 62 * s, '#7a5238', x, 31 * s, z, { n: 9 }).cyl(2.500 * s, 4 * s, 34 * s, '#7a5238', x + 9 * s, 62 * s, z, { n: 7, rz: -.6 }); for (const [a, b, c, q, j] of [[0, 92, 0, 30, 0], [24, 80, 8, 22, 1], [-24, 82, -6, 23, 2], [6, 78, 22, 21, 1], [-5, 84, -22, 22, 0], [5, 112, 3, 20, 1]]) k.add(G3.memo('leaf', () => new X.IcosahedronGeometry(1, 1)), leaf[j], x + a * s, b * s, z + c * s, { sx: q * s, sy: q * .82 * s, sz: q * s, ry: a }); return k; }
  // Paper flags on a sagging string.
  function bunting(k, x0, y0, z0, x1, y1, z1, n, cols) { for (let i = 0; i < n; i++) { const t = (i + .5) / n, y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 16; k.add(G3.memo('flag', () => { const g = new X.ConeGeometry(5.500, 11, 3); g.scale(1, 1, .12); g.rotateX(Math.PI); return g; }), cols[i % cols.length], x0 + (x1 - x0) * t, y - 6, z0 + (z1 - z0) * t, { ry: -Math.atan2(z1 - z0, x1 - x0) }); } }
  const flatLine = (scene, w, d, x, z, c = '#ffffff', o = .95, y = 1.200) => { const m = new X.Mesh(new X.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new X.MeshStandardMaterial({ color: c, roughness: .9, transparent: o < 1, opacity: o, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };

  function attach(id, V3) {
    const D = Arcade.games[id], d = D._d; let W3, st, hud, figs = [], pred, lastFx, shake = 0, presses = 0, seen = -1e9, zoom = null;
    D.mount = (el, v) => {
      if (!W3) { W3 = V3.build(); W3.fx = new G3.Particles(W3.scene, 180, 60); W3.cam = new X.PerspectiveCamera(30, 1, 120, 6000); }
      el.innerHTML = '<div class="arena desi"><div class="hud"><span class="clock"></span><div class="score"></div></div><div class="shout" role="status"></div><div class="role"></div><div class="pad"><button class="go act" data-k="act"></button></div></div>'; hud = el.firstChild; st = makeStage(hud); pred = null; lastFx = v.S.g.fi; presses = 0; seen = st.firedAt; figs.forEach(f => { f.g.visible = false; f.cheer = 0; });
      const pad = hud.querySelector('.pad'), hit = () => { Sound.wake(); st.firedAt = performance.now(); }; pad.addEventListener('pointerdown', e => { if (e.target.closest('button')) { e.preventDefault(); hit(); } }); pad.addEventListener('click', e => { if (e.target.closest('button') && e.detail === 0) hit(); });
    };
    D.unmount = () => { st?.destroy(); st = null; };
    D.frame = (v, now, dt) => {
      const S = v.S, g = S.g, w = st.w, h = st.h, demo = v.demo, tall = h > w * 1.05, yaw = tall ? Math.PI / 2 : 0, cam = W3.cam, F = W3.fx, WW = d.W, WH = d.H, at = new X.Vector3(WW / 2, 0, WH / 2), mid = v.seat >= 0 ? g.ct[v.seat] ?? -1 : -1, me = g.pl[mid], mt = v.seat >= 0 ? v.seat % 2 : -1; d.thaw?.(g);
      cam.aspect = w / h; cam.updateProjectionMatrix();
      if (demo) { const wide = w > 860, a = Math.sin(now / 10000) * .3, r = Math.max(WW, WH) * (wide ? .98 : 1.150); cam.position.set(at.x + Math.sin(a) * r, r * .52, at.z + Math.cos(a) * r); cam.lookAt(at.x, 0, at.z); if (wide) cam.setViewOffset(w, h, -w * .17, 0, w, h); else cam.setViewOffset(w, h, 0, h * .22, w, h); }
      else { const pad = [54 / h, .01, tall ? 74 / h : 14 / h, .01], [, b] = G3.fit(cam, at, tall ? 1.050 : .84, yaw, V3.bounds, pad); if (shake > 0) { cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; } G3.centre(cam, w, h, b, pad); } shake = Math.max(0, shake - dt * 24); cam.updateMatrixWorld(); const far = cam.position.distanceTo(at); W3.scene.fog.near = far + 350; W3.scene.fog.far = far + 2300;
      let [mx, my] = S.ph === 'play' ? st.move() : [0, 0]; if (yaw) [mx, my] = [my, -mx]; const pl = v.ents('pl').map(e => ({ ...e }));
      if (me && d.live(g) && on(me) && ![3, 4].includes(me.s) && g.sub !== 'aim' && !v.host) {
        if (!pred || pred.id !== me.id || Math.hypot(pred.x - me.x, pred.y - me.y) > 95) pred = { ...me, vx: 0, vy: 0 }; Object.assign(pred, { s: me.s, d: me.d, k: me.k }); move(d, g, pred, mx, my, dt); const k = Math.min(1, dt * (mx || my ? 2.5 : 9)); pred.x += (me.x - pred.x) * k; pred.y += (me.y - pred.y) * k; Object.assign(pl[mid], { x: pred.x, y: pred.y, a: pred.a, m: pred.m });
      } else pred = null;
      if (st.firedAt !== seen) { seen = st.firedAt; presses++; } if (v.seat >= 0) { const n = { x: +mx.toFixed(2), y: +my.toFixed(2), n: presses }; if (V3.aims && me && !st.touch && st.px != null) { const p = G3.toGround(st.px, st.py, cam, w, h, 20); if (p) n.a = +Math.atan2(p[1] - pl[mid].y, p[0] - pl[mid].x).toFixed(2); } v.input(n); }
      const team = (t, s = 1.8) => figs.forEach((f, i) => { if (i % 2 === t && f.g.visible) f.cheer = s; }), api = { F, S, g, W3, figs, pl, now, dt, v, me, team, shake: q => { shake = Math.max(shake, q); }, nm: i => S.seats[i]?.n || '' };
      for (const f of g.fx) if (f[0] > lastFx) { lastFx = f[0]; if (f[1] === 'l') { F.glow(f[2], 6, f[3], 26, V3.dust, .45, { smoke: 1, a: .55, up: 8, grow: 1.4 }); Sound.play('swing'); } if (f[1] === 'g') { Sound.tone(1900, .3, 'square', .03); Sound.tone(2050, .3, 'square', .03, 0, .06); } if (f[1] === 'e') Sound.tone(1900, .8, 'square', .03); V3.event(api, f[1], f[2], f[3], f[4], f[5]); }
      figs.forEach((f, i) => { if (!pl[i]) f.g.visible = false; });
      for (const e of pl) { const f = figs[e.id] || (figs[e.id] = figure(e.id, W3.scene)); f.g.visible = true; f.g.position.set(e.x, 0, e.y); f.b.scale.setScalar(tall ? 1.450 : 1.180); f.b.rotation.y = 0; f.g.rotation.y = -e.a; pose(f, e, dt, now, V3.pose?.(api, e) || {}); const own = e.id === mid && !demo; f.ring.visible = !demo && on(e) && (own || e.id === g.star || !!V3.mark?.(api, e)); f.ring.material.color.set(own ? '#ffffff' : V3.mark?.(api, e) || TCOL[e.id % 2]); f.ring.scale.setScalar(own ? 1.120 + Math.sin(now / 220) * .06 : 1); f.tip.visible = own; f.tip.scale.setScalar(tall ? 1.700 : 1.250); f.tip.position.y = (tall ? 94 : 78) + Math.sin(now / 200) * 3 + (f.b.position.y > 4 ? f.b.position.y : 0); if (e.m > 1.7 && Math.random() < dt * 5) F.glow(e.x, 4, e.y, 14, V3.dust, .5, { smoke: 1, a: .4, up: 8, grow: 1.3 }); }
      V3.draw(api); W3.crowd?.step(now, dt); F.step(dt); G3.render(W3.scene, cam, hud, now);
      const c = st.c; c.setTransform(st.d, 0, 0, st.d, 0, 0); c.clearRect(0, 0, w, h); if (demo) return; const scr = (x, y, z) => G3.toScreen([x, y, z], cam, w, h); c.textAlign = 'center'; c.lineJoin = 'round'; c.font = '700 13px Figtree, sans-serif';
      for (const e of pl) if (on(e) && e.id !== mid) { const h = g.ct.indexOf(e.id), human = h >= 0 && !S.seats[h]?.bot; if (!human && w < 900) continue; const n = human ? S.seats[h].n : S.seats[e.id]?.bot ? S.seats[e.id].n : 'Bot', [x, y] = scr(e.x, (e.s === 1 ? 60 : 74) * (tall ? 1.200 : 1), e.y); c.lineWidth = 3.500; c.strokeStyle = 'rgba(25,14,10,.8)'; c.strokeText(n, x, y); c.fillStyle = human ? '#fff' : '#f3e6d8'; c.fillText(n, x, y); }
      V3.over?.(api, c, scr, w, h); st.drawSticks();
      const T = V3.hud(api), put = (q, x) => { const n = hud.querySelector(q); if (n._h !== x) n.innerHTML = n._h = x; }, text = (q, x) => { const n = hud.querySelector(q); if (n.textContent !== x) n.textContent = x; }; text('.clock', T.clock); put('.score', [0, 1].map(t => `<span${t === mt ? ' class="me"' : ''}><i style="background:${TCOL[t]}"></i>${TEAM[t]} <b>${U.num(g.sc[t])}</b></span>`).join('') + (T.extra ? `<span>${U.esc(T.extra)}</span>` : ''));
      text('.role', v.seat < 0 ? 'Watching. You can join the next match.' : T.role); text('.shout', S.ph === 'play' ? g.msg : ''); const b = hud.querySelector('.act'), l = S.ph === 'play' && me ? T.act : ''; if (b.textContent !== l) b.textContent = l; b.hidden = !l; b.classList.toggle('hot', !!T.hot);
    };
  }
  return { attach, crowd, tree, bunting, flatLine, SKIN };
})();
// Without WebGL the same rules run on a plain flat view.
if (!G3.ok) for (const id in Arcade.games) if (Arcade.games[id]._d) {
  const D = Arcade.games[id], d = D._d; let st, hud, n = 0, seen;
  D.mount = el => { el.innerHTML = '<div class="arena desi"><div class="hud"><span class="clock"></span><div class="score"></div></div><div class="shout"></div></div>'; hud = el.firstChild; st = makeStage(hud); seen = st.firedAt; }; D.unmount = () => { st?.destroy(); st = null; };
  D.frame = v => {
    const g = v.S.g, c = st.c, k = Math.min(st.w / (d.W + 40), (st.h - 60) / (d.H + 120)), me = g.ct[v.seat]; if (st.firedAt !== seen) { seen = st.firedAt; n++; } const [x, y] = st.move(); if (v.seat >= 0) v.input({ x: +x.toFixed(2), y: +y.toFixed(2), n });
    c.setTransform(st.d, 0, 0, st.d, 0, 0); c.fillStyle = '#c98a52'; c.fillRect(0, 0, st.w, st.h); c.translate((st.w - d.W * k) / 2, 110 * k + 20); c.scale(k, k); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(0, 0, d.W, d.H); c.beginPath(); if (d.M) { c.moveTo(d.M, 0); c.lineTo(d.M, d.H); } if (d.L) { c.moveTo(0, d.L); c.lineTo(d.W, d.L); } if (d.CX) c.arc(d.CX, d.CY, 36, 0, 7); c.stroke();
    for (const s of g.st || []) if (s[2] < 0) U.disc(c, s[0], s[1], 8, '#5a4a40'); for (const e of v.ents('pl')) { U.disc(c, e.x, e.y, 13, Desi.TCOL[e.id % 2]); if (e.id === me || e.id === g.star) { c.beginPath(); c.arc(e.x, e.y, 17, 0, 7); c.stroke(); } } for (const b of g.bl || []) U.disc(c, b.x, b.y, 7, '#ffe14d'); hud.querySelector('.clock').textContent = g.sc.join(' : '); hud.querySelector('.shout').textContent = g.msg;
  };
}
