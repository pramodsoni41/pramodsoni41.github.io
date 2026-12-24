'use strict';
// Tiny Tanks in 3D. Rules live in tanks.js; this file only draws, predicts your own tank and reads input.
if (G3.ok) {
  const { T: X, Kit, place, col } = G3, D = Arcade.games.tanks, { W, H, T, step, spd } = D._t, WW = W * T, WH = H * T;
  const PAINT = ['#ff4d3a', '#2f8cff', '#ffb91f', '#23b26d', '#a55cf0', '#12b9b4'];
  let S3 = null, st, V, hud, pred, lastFx = 0, feed = [], shake = 0, wall = '', cam, tanks = [], shells = [], treadI = 0, last = [];

  function tankKit(c) {
    const dk = '#23262b', k = new Kit(), hi = col(c).lerp(col('#fff'), .25), lo = col(c).multiplyScalar(.62);
    for (const s of [-1, 1]) { k.box(35, 9, 8, dk, 0, 5.5, s * 11.500, { r: 4 }); for (let i = -2; i <= 2; i++) k.cyl(3.200, 3.200, 8.600, '#5d646e', i * 6.600, 4.800, s * 11.500, { rx: Math.PI / 2, k: 'm', n: 12 }); for (let i = -4; i <= 4; i++) k.box(1.300, .9, 8.400, '#3a3f47', i * 3.300, 10, s * 11.500, { r: 0 }); k.box(29, 2, 9, c, -1, 11.400, s * 11.200, { r: .9, k: 'c' }); }
    k.box(30, 7, 17, c, 0, 9.500, 0, { r: 2, k: 'c' }).box(10, 5, 16, hi, 11, 10.500, 0, { r: 1.500, rz: -.42, k: 'c' }).box(9, 3, 14, lo, -11.500, 13, 0, { r: 1 });
    for (const z of [-4, 0, 4]) k.box(6, .8, 1.400, dk, -11.500, 14.700, z, { r: 0 }); for (const z of [-6, 6]) k.sph(1.500, '#fff6cf', 15.800, 10.500, z, { k: 'g' }).box(.8, 1.800, 2.600, '#ff5a44', -15.300, 10.500, z, { r: 0, k: 'g' });
    return k;
  }
  function turretKit(c) {
    const k = new Kit(), dk = '#2b2f36', hi = col(c).lerp(col('#fff'), .3);
    k.lathe([[0, 0], [10.500, 0], [11, 1.500], [10.200, 5], [8, 7.400], [0, 8]], c, 0, 13.200, 0, { k: 'c' }).box(9, 5, 11, c, -7, 17, 0, { r: 1.500, k: 'c' }).box(6, 5, 8, dk, 8.500, 17, 0, { r: 1.500 });
    k.cyl(2.300, 2.700, 19, '#4a505a', 18, 17, 0, { rz: -Math.PI / 2, k: 'm' }).cyl(3.500, 3.500, 5, dk, 27, 17, 0, { rz: -Math.PI / 2, k: 'm' }).cyl(3.900, 4.200, 1.800, hi, -2, 21.600, 0, { k: 'c' }).cyl(.25, .25, 13, '#cfd6de', -9, 25, 4, { k: 'm', n: 6 }).sph(.9, '#ff5a44', -9, 31.500, 4, { k: 'g' }); return k;
  }
  function cactus(k, x, z, s, r) { const g = r() < .5 ? '#3f9a6a' : '#4aa977'; k.cyl(5 * s, 5.500 * s, 34 * s, g, x, 17 * s, z, { n: 9 }).sph(5 * s, g, x, 34 * s, z); const a = r() * 6; for (const [q, h] of [[a, 18], [a + 3, 13]]) { const cx = Math.cos(q), cz = Math.sin(q); k.sph(3.400 * s, g, x + cx * 10 * s, h * s, z + cz * 10 * s).cyl(3.200 * s, 3.200 * s, 11 * s, g, x + cx * 5.500 * s, h * s, z + cz * 5.500 * s, { rz: Math.PI / 2, ry: -q, n: 8 }).cyl(3.300 * s, 3.300 * s, 12 * s, g, x + cx * 10 * s, (h + 6) * s, z + cz * 10 * s, { n: 8 }).sph(3.300 * s, '#6cc492', x + cx * 10 * s, (h + 12) * s, z + cz * 10 * s); } if (r() < .5) k.sph(2.600 * s, '#ff6fa0', x, 39 * s, z); }

  function build() {
    const scene = new X.Scene(), r = U.rng(11); scene.background = col('#f2b071'); scene.fog = new X.Fog('#f2b071', 1500, 2800); scene.environment = G3.studio('#ffe7c4', '#c98a4b', '#ffc489');
    const L = G3.lights(scene, { sun: '#ffe2b4', power: 3.4, sky: '#bfe0ff', ground: '#d08a4c', fill: .55, at: [WW / 2, 0, WH / 2], from: [-330, 560, 210], size: 560, ratio: .8 });
    const sand = G3.tex(1024, 1024, (c, w, h) => { c.fillStyle = '#eeb573'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = r() < .5 ? 'rgba(255,214,150,.22)' : 'rgba(205,130,70,.13)'; c.beginPath(); c.ellipse(r() * w, r() * h, 40 + r() * 130, 12 + r() * 40, r() * .5, 0, 7); c.fill(); } for (let i = 0; i < 5200; i++) { c.fillStyle = r() < .5 ? 'rgba(150,90,45,.2)' : 'rgba(255,238,200,.35)'; c.fillRect(r() * w, r() * h, 1.500, 1.500); } }, { repeat: [5, 5] });
    const ground = new X.Mesh(new X.PlaneGeometry(4200, 4200).rotateX(-Math.PI / 2), new X.MeshStandardMaterial({ map: sand, roughness: .95 })); ground.position.set(WW / 2, 0, WH / 2); ground.receiveShadow = true; scene.add(ground);
    const pad = new X.Mesh(G3.rbox(WW - 30, 3, WH - 30, 1), new X.MeshStandardMaterial({ color: '#ffcf94', roughness: .95 })); pad.position.set(WW / 2, -.7, WH / 2); pad.receiveShadow = true; scene.add(pad);
    const deco = new Kit(); for (let i = 0; i < 90; i++) { const a = r() * 6.300, d = 1 + r() * 1.300, x = WW / 2 + Math.cos(a) * 560 * d, z = WH / 2 + Math.sin(a) * 420 * d; if (x > -50 && x < WW + 50 && z > -50 && z < WH + 50) continue; if (r() < .42) cactus(deco, x, z, .8 + r() * .9, r); else { const s = 8 + r() * 30; deco.add(G3.memo('rock' + (i % 4), () => new X.DodecahedronGeometry(1, 0)), r() < .5 ? '#c9764a' : '#dd8d58', x, s * .25, z, { sx: s, sy: s * .6, sz: s * .8, ry: r() * 6, rx: r() * .4 }); } }
    scene.add(deco.build());
    const steel = new Kit().box(38, 27, 38, '#5b6b80', 0, 13.500, 0, { r: 3 }).box(30, 3, 30, '#8396ad', 0, 27, 0, { r: 1.200 }).box(38.600, 4, 38.600, '#3c4859', 0, 5, 0, { r: 1 }); for (const a of [-11, 11]) for (const b of [-11, 11]) steel.cyl(1.700, 1.700, 1.600, '#cdd8e4', a, 29, b, { k: 'm', n: 8 }); steel.box(18, 1, 3, '#ffcf4a', 0, 28.700, 0, { r: .3, ry: .78 });
    const steels = steel.many(W * H), brick = new X.InstancedMesh(G3.rbox(18.800, 7.800, 12.300, .9, 1), new X.MeshStandardMaterial({ roughness: .85 }), W * H * 18); brick.castShadow = brick.receiveShadow = true; brick.frustumCulled = false; for (let i = 0; i < W * H * 18; i++) brick.setColorAt(i, col(['#d9583a', '#c94b30', '#e56a48', '#cf5a42', '#b8432b'][Math.floor(r() * 5)])); scene.add(steels, brick);
    const treads = new X.InstancedMesh(new X.PlaneGeometry(3.200, 7).rotateX(-Math.PI / 2), new X.MeshBasicMaterial({ color: '#a8672f', transparent: true, opacity: .3, depthWrite: false }), 700); treads.frustumCulled = false; treads.count = 0; treads.position.y = 1.100; scene.add(treads);
    const crate = [0, 1, 2].map(i => { const c = ['#2f8cff', '#ff4d3a', '#23b26d'][i], k = new Kit().box(20, 20, 20, '#fffaf0', 0, 0, 0, { r: 4, k: 'c' }).box(21, 4, 21, c, 0, 0, 0, { r: 1, k: 'c' }), g = k.build(); const ic = new Kit(); for (const y of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { if (i === 0) ic.sph(4.500, c, Math.sin(y) * 10, 0, Math.cos(y) * 10, { k: 'g', sz: Math.abs(Math.cos(y)) > .5 ? .25 : 1, sx: Math.abs(Math.sin(y)) > .5 ? .25 : 1 }); else if (i === 1) for (const d of [-4, 0, 4]) ic.box(2, 8, 2, c, Math.sin(y) * 10.500 + Math.cos(y) * d, 0, Math.cos(y) * 10.500 + Math.sin(y) * d, { r: .3, k: 'g' }); else ic.box(3, 9, 3, c, Math.sin(y) * 10.500, 0, Math.cos(y) * 10.500, { r: .5, rz: .5 * Math.cos(y), rx: .5 * Math.sin(y), k: 'g' }); } g.add(ic.build()); return g; });
    const crates = [0, 1, 2, 3].map(() => { const g = new X.Group(); crate.forEach(c => g.add(c.clone())); const h = new X.Mesh(new X.RingGeometry(15, 19, 36).rotateX(-Math.PI / 2), new X.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .6, depthWrite: false })); g.halo = h; scene.add(g, h); return g; });
    const flash = new X.PointLight('#ffb35c', 0, 260, 0); scene.add(flash);
    cam = new X.PerspectiveCamera(32, 1, 20, 4000); return { scene, L, steels, brick, treads, crates, flash, fx: new G3.Particles(scene, 320, 90) };
  }
  function getTank(i) {
    if (tanks[i]) return tanks[i]; const c = PAINT[i], g = new X.Group(), hull = tankKit(c).build(), tur = turretKit(c).build();
    const sh = new X.Mesh(new X.SphereGeometry(25, 28, 18), new X.ShaderMaterial({ transparent: true, depthWrite: false, blending: X.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);p=position;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,v,p;uniform float t;void main(){float f=pow(1.-abs(dot(n,v)),2.2);float b=.5+.5*sin(p.y*.9-t*5.);gl_FragColor=vec4(vec3(.35,.75,1.)*(f*1.5+b*.12),1.);}' })); sh.position.y = 8;
    const ring = new X.Mesh(new X.RingGeometry(21, 24, 40).rotateX(-Math.PI / 2), new X.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8, depthWrite: false })); ring.position.y = 1.300;
    g.add(hull, tur, sh, ring); S3.scene.add(g); return tanks[i] = { g, hull, tur, sh, ring, kick: 0 };
  }
  function getShell(i) { if (shells[i]) return shells[i]; const g = new X.Group(), b = new X.Mesh(new X.SphereGeometry(4.200, 14, 10), new X.MeshBasicMaterial({ color: '#fff7dc', toneMapped: false })), tr = new X.Mesh(new X.ConeGeometry(3.800, 34, 10, 1, true).rotateZ(Math.PI / 2).translate(-17, 0, 0), new X.MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: .55, blending: X.AdditiveBlending, depthWrite: false })), h = new X.Sprite(new X.SpriteMaterial({ map: G3.dot, color: '#ffae4d', blending: X.AdditiveBlending, transparent: true, depthWrite: false })); h.scale.setScalar(26); b.castShadow = true; g.add(b, tr, h); S3.scene.add(g); return shells[i] = g; }
  function setWalls(m) {
    let a = 0, b = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = m[y * W + x], X0 = x * T + 20, Z = y * T + 20; if (k === '#') S3.steels.put(a++, place(X0, 0, Z)); else if (k === 'b') for (let l = 0; l < 3; l++) for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const q = ((x * 7 + y * 13 + l * 5 + j * 3 + i) % 5 - 2) * .012; S3.brick.setMatrixAt(b++, place(X0 - 9.700 + i * 19.400 + (l + j) % 2 * 0, 4.200 + l * 8.200, Z - 13 + j * 13, 0, q, 0)); } }
    S3.steels.done(a); S3.brick.count = b; S3.brick.instanceMatrix.needsUpdate = true;
  }

  D.mount = (el, v) => {
    V = v; S3 = S3 || build(); el.innerHTML = '<div class="arena tanks"><div class="hud"><span class="clock"></span><div class="score"></div></div><div class="feed" role="status"></div></div>'; hud = el.firstChild; st = makeStage(hud, { twin: true });
    pred = null; feed = []; wall = ''; lastFx = v.S.g.fi; last = []; S3.treads.count = 0; treadI = 0; tanks.forEach(t => { t.g.visible = false; }); shells.forEach(s => { s.visible = false; });
  };
  D.unmount = () => { st?.destroy(); st = null; };
  D.frame = (v, now, dt) => {
    V = v; const S = v.S, g = S.g, me = g.tk[v.seat], tall = st.h > st.w * 1.05, yaw = tall ? Math.PI / 2 : 0, w = st.w, h = st.h, demo = v.demo;
    cam.aspect = w / h; cam.updateProjectionMatrix(); const at = new X.Vector3(WW / 2, 0, WH / 2);
    if (demo) { const wide = w > 860, a = Math.sin(now / 9000) * .25; cam.position.set(WW / 2 + (wide ? -90 : 0) + Math.sin(a) * 640, 430, WH / 2 + Math.cos(a) * 640); cam.lookAt(WW / 2 + (wide ? -90 : 0), 0, WH / 2 + (wide ? 0 : 130)); cam.clearViewOffset(); if (!wide) { cam.position.lerp(new X.Vector3(WW / 2, 0, WH / 2), -.25); } }
    else { const pad = [tall ? 46 / h : 40 / h, .012, tall ? 64 / h : .012, .012], [, b] = G3.fit(cam, at, tall ? 1.16 : 1.02, yaw, [[0, 30, 0], [WW, 30, 0], [0, 0, WH], [WW, 0, WH], [0, 0, 0], [WW, 0, 0]], pad); if (shake > 0) { cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; } G3.centre(cam, w, h, b, pad); }
    shake = Math.max(0, shake - dt * 30); cam.updateMatrixWorld();
    let [mx, my] = S.ph === 'play' ? st.move() : [0, 0]; if (yaw) [mx, my] = [my, -mx];
    let mine = null;
    if (me && !me.dead) {
      if (!pred || pred.dead) pred = { x: me.x, y: me.y, a: me.a, t: me.t };
      if (v.host) Object.assign(pred, { x: me.x, y: me.y, a: me.a });
      else { step(pred, mx, my, dt, g.map, spd(me)); const ex = me.x - pred.x, ey = me.y - pred.y; if (Math.hypot(ex, ey) > 90) { pred.x = me.x; pred.y = me.y; } else { const k = Math.min(1, dt * (mx || my ? 2.5 : 9)); pred.x += ex * k; pred.y += ey * k; } }
      const stick = st.aim(), p = !stick && !st.touch && st.px != null ? G3.toGround(st.px, st.py, cam, w, h, 12) : null;
      if (stick) pred.t = stick.a - yaw; else if (p) pred.t = Math.atan2(p[1] - pred.y, p[0] - pred.x); else if (mx || my) pred.t = Math.atan2(my, mx);
      mine = { ...me, x: pred.x, y: pred.y, a: pred.a, t: pred.t };
    } else if (pred) pred.dead = true;
    if (v.seat >= 0) v.input({ x: +mx.toFixed(2), y: +my.toFixed(2), a: +(pred?.t || 0).toFixed(2), f: st.fire() ? 1 : 0 });
    const F = S3.fx, near = (x, y, r) => g.tk.reduce((b, o) => (Math.hypot(o.x - x, o.y - y) < r ? o.id : b), -1);
    for (const f of g.fx) if (f[0] > lastFx) {
      lastFx = f[0]; const [, k, x, y, a, b] = f;
      if (k === 's') { Sound.play('shot'); F.glow(x, 17, y, 34, '#ffb84d', .13); F.glow(x, 17, y, 14, '#ffffff', .1); F.glow(x, 18, y, 16, '#fff1dd', .5, { smoke: 1, a: .45, up: 14, grow: 1.4 }); const i = near(x, y, 34); if (tanks[i]) tanks[i].kick = 1; }
      if (k === 'b') { Sound.play('bounce'); F.glow(x, 14, y, 22, '#bfe3ff', .18); F.chunks(x, 14, y, 4, ['#fff', '#ffd27a'], 60, 1.300); }
      if (k === 'k') { Sound.play('brick'); F.chunks(x, 14, y, 22, ['#d9583a', '#b8432b', '#e56a48'], 95, 6); F.glow(x, 14, y, 46, '#e8b48f', .7, { smoke: 1, a: .55, up: 12, grow: 1 }); }
      if (k === 'h') { Sound.play('hit'); F.glow(x, 14, y, 30, '#ffdf9a', .16); F.chunks(x, 14, y, 8, ['#fff', '#ffb91f', '#59616c'], 80, 2.200); if (b === v.seat) shake = 5; }
      if (k === 'x') { Sound.play('boom'); F.glow(x, 16, y, 130, '#ff8a2e', .4); F.glow(x, 18, y, 60, '#fff3c4', .22); for (let i = 0; i < 7; i++) F.glow(x + (Math.random() - .5) * 34, 14, y + (Math.random() - .5) * 34, 34 + Math.random() * 26, i % 2 ? '#5a4a44' : '#83736a', .9 + Math.random() * .5, { smoke: 1, a: .6, up: 34, grow: 1.1 }); F.chunks(x, 14, y, 34, [PAINT[b], '#2b2f36', '#59616c', '#ffb91f'], 135, 5); S3.flash.position.set(x, 40, y); S3.flash.intensity = 6; shake = 9; feed.push({ a, b, t: now }); }
      if (k === 'p') { Sound.play('power'); F.glow(x, 14, y, 70, ['#5ab0ff', '#ff8a7a', '#6ce0a2'][a] || '#fff', .4); }
    }
    S3.flash.intensity = Math.max(0, S3.flash.intensity - dt * 18);
    const wk = g.map.join(''); if (wk !== wall) { wall = wk; setWalls(g.map); }
    const tk = v.ents('tk').map(o => (mine && o.id === v.seat ? mine : o));
    tanks.forEach((t, i) => { if (!tk[i]) t.g.visible = false; });
    for (const o of tk) {
      const t = getTank(o.id); t.g.visible = !o.dead; if (o.dead) continue; const l = last[o.id] || (last[o.id] = { x: o.x, y: o.y }), d = Math.hypot(l.x - o.x, l.y - o.y);
      t.g.position.set(o.x, .8, o.y); t.kick = Math.max(0, t.kick - dt * 7); t.hull.rotation.y = -o.a; t.tur.rotation.y = -o.t; t.tur.position.set(-Math.cos(o.t) * t.kick * 4, 0, -Math.sin(o.t) * t.kick * 4); t.hull.position.y = d > .3 ? Math.sin(now / 45) * .25 : 0; t.sh.visible = o.sh > 0; t.sh.material.uniforms.t.value = now / 1000; t.ring.visible = o.id === v.seat; t.ring.scale.setScalar(1 + Math.sin(now / 300) * .04);
      if (d > 7) { l.x = o.x; l.y = o.y; if (d < 60) for (const s of [-11.500, 11.500]) { S3.treads.setMatrixAt(treadI++ % 700, place(o.x - Math.sin(o.a) * s, 0, o.y + Math.cos(o.a) * s, 0, -o.a, 0)); } S3.treads.count = Math.min(700, treadI); S3.treads.instanceMatrix.needsUpdate = true; if (o.sp > 0) F.glow(o.x - Math.cos(o.a) * 18, 8, o.y - Math.sin(o.a) * 18, 22, '#fff0d6', .4, { smoke: 1, a: .5, up: 8 }); }
    }
    const bl = v.ents('bl'); bl.forEach((b, i) => { const s = getShell(i); s.visible = true; s.position.set(b.x, 14, b.y); s.rotation.y = -Math.atan2(b.vy, b.vx); }); for (let i = bl.length; i < shells.length; i++) shells[i].visible = false;
    S3.crates.forEach((c, i) => { const p = g.pw[i]; c.visible = c.halo.visible = !!p; if (!p) return; c.children.forEach((q, j) => { q.visible = j === p.k; }); c.position.set(p.x, 17 + Math.sin(now / 330 + p.x) * 3, p.y); c.rotation.y = now / 900; c.halo.position.set(p.x, 1.400, p.y); c.halo.material.color.set(['#5ab0ff', '#ff6a58', '#3ed68c'][p.k]); c.halo.scale.setScalar(1 + Math.sin(now / 260) * .1); });
    F.step(dt); G3.render(S3.scene, cam, hud, now);
    // Labels, health, crosshair and thumb sticks go on the flat layer above.
    const c = st.c; c.setTransform(st.d, 0, 0, st.d, 0, 0); c.clearRect(0, 0, w, h); if (demo) return; c.textAlign = 'center'; c.font = '700 13px Figtree, sans-serif';
    for (const o of tk) if (!o.dead) { const [x, y] = G3.toScreen([o.x, 44, o.y], cam, w, h); for (let i = 0; i < 3; i++) { c.fillStyle = i < o.hp ? (o.id === v.seat ? '#fff' : PAINT[o.id]) : 'rgba(60,30,10,.45)'; U.rr(c, x - 19 + i * 13, y, 12, 5, 2.500); c.fill(); } if (o.id !== v.seat && w > 700) { const n = S.seats[o.id]?.n || ''; c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = 'rgba(70,35,10,.75)'; c.strokeText(n, x, y - 6); c.fillStyle = '#fff'; c.fillText(n, x, y - 6); } }
    if (!mine && me && S.ph === 'play') { c.fillStyle = 'rgba(35,24,18,.88)'; U.rr(c, w / 2 - 100, h / 2 - 28, 200, 56, 28); c.fill(); c.fillStyle = '#fff'; c.font = '700 20px Figtree, sans-serif'; c.fillText('Back in ' + Math.ceil(me.dead), w / 2, h / 2 + 7); }
    if (!st.touch && st.px != null && me) { c.strokeStyle = 'rgba(60,30,10,.6)'; for (const q of [4.500, 2.200]) { c.lineWidth = q; c.beginPath(); c.arc(st.px, st.py, 12, 0, 7); c.stroke(); c.strokeStyle = '#fff'; } U.disc(c, st.px, st.py, 2.500, '#fff'); }
    st.drawSticks();
    hud.querySelector('.clock').textContent = U.mmss(g.tl);
    const sc = g.tk.slice().sort((a, b) => b.k - a.k).map(o => `<span${o.id === v.seat ? ' class="me"' : ''}><i style="background:${PAINT[o.id]}"></i>${U.esc(S.seats[o.id]?.n)} <b>${U.num(o.k)}</b></span>`).join(''), se = hud.querySelector('.score'); if (se._h !== sc) se.innerHTML = se._h = sc;
    feed = feed.filter(f => now - f.t < 3500); const ft = feed.slice(-3).map(f => (f.a === f.b ? `${S.seats[f.b]?.n} hit their own tank` : `${S.seats[f.a]?.n} destroyed ${S.seats[f.b]?.n}`)).join('\n'), fe = hud.querySelector('.feed'); if (fe.textContent !== ft) fe.textContent = ft;
  };
}
