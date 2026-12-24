'use strict';
// Fog Chess in 3D: turned pieces, a bevelled board and layered drifting mist. chess.js keeps the rules and the flat board.
if (G3.ok) {
  const { T: X, Kit, place, col } = G3, D = Arcade.games.chess, TL = 10, XY = i => [(i % 8 - 3.5) * TL, ((i >> 3) - 3.5) * TL];
  let flat = false; try { flat = localStorage.getItem('fogchess.flat') === '1'; } catch { /* no storage */ }
  let S3 = null, api, box, cam, men = [], drag = null, lastId = -1, cv, mask = new Float32Array(64).fill(1);

  const PROF = {
    p: [[0, 0], [3.300, 0], [3.400, .9], [2.900, 1.500], [2.500, 1.900], [2.300, 2.600], [1.500, 4], [1.150, 5.600], [1.200, 6.200], [2, 6.500], [2, 6.900], [1.200, 7.200]],
    r: [[0, 0], [3.700, 0], [3.800, 1], [3.200, 1.700], [2.800, 2.200], [2.500, 3], [2.100, 5], [2, 7.600], [2.200, 8.200], [3, 8.600], [3.100, 11], [2.100, 11], [2.100, 9.900], [0, 9.900]],
    b: [[0, 0], [3.600, 0], [3.700, 1], [3.100, 1.700], [2.700, 2.200], [2.300, 3.200], [1.500, 5.600], [1.300, 8], [1.400, 8.400], [2.300, 8.700], [2.300, 9.200], [1.500, 9.500], [2.100, 10.800], [2.050, 12], [1.200, 13.600], [.5, 14.300], [0, 14.400]],
    q: [[0, 0], [4, 0], [4.100, 1.100], [3.400, 1.900], [3, 2.500], [2.500, 3.600], [1.700, 6.800], [1.500, 10], [1.600, 10.400], [2.700, 10.800], [2.700, 11.400], [1.700, 11.800], [2.200, 13.600], [3.100, 15.600], [2.600, 15.700], [1.900, 14.900], [0, 15.200]],
    k: [[0, 0], [4.100, 0], [4.200, 1.100], [3.500, 1.900], [3.100, 2.500], [2.600, 3.600], [1.800, 7], [1.600, 11], [1.700, 11.400], [2.800, 11.800], [2.800, 12.400], [1.800, 12.800], [2.200, 14.400], [2.900, 16.300], [2.400, 16.900], [0, 17.300]],
    n: [[0, 0], [3.700, 0], [3.800, 1], [3.200, 1.700], [2.900, 2.100], [2.700, 2.700], [0, 2.700]],
  };
  function kit(p, white) {
    const c = white ? '#f6ead2' : '#4a2f3e', a = white ? '#e0b56b' : '#f0654a', k = new Kit(), t = p.toLowerCase(); k.lathe(PROF[t], c, 0, 0, 0, { k: 'c', n: 40 }); k.ring({ p: 2.750, r: 3.100, n: 3.100, b: 3, q: 3.300, k: 3.400 }[t], .2, a, 0, { p: 1.550, r: 1.750, n: 1.750, b: 1.750, q: 1.950, k: 1.950 }[t], 0, { rx: Math.PI / 2, k: 'm' });
    if (t === 'p') k.sph(1.900, c, 0, 8.500, 0, { k: 'c' });
    if (t === 'r') for (let i = 0; i < 6; i++) { const q = i / 6 * Math.PI * 2; k.box(1.200, 1.300, 1.400, c, Math.cos(q) * 2.550, 11.400, Math.sin(q) * 2.550, { r: .2, ry: -q, k: 'c' }); }
    if (t === 'b') k.sph(.62, a, 0, 14.800, 0, { k: 'm' }).box(.45, 2.600, 2.200, white ? '#b99257' : '#1c1118', 1.100, 12.400, 0, { r: 0, rz: -.5 });
    if (t === 'q') { for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2; k.sph(.5, a, Math.cos(q) * 2.850, 16, Math.sin(q) * 2.850, { k: 'm' }); } k.sph(1.100, a, 0, 15.900, 0, { k: 'm' }); }
    if (t === 'k') k.box(.8, 3.200, .8, a, 0, 18.700, 0, { r: .15, k: 'm' }).box(2.400, .8, .8, a, 0, 19, 0, { r: .15, k: 'm' });
    if (t === 'n') {
      const s = new X.Shape(); s.moveTo(-2.300, 2.500); s.quadraticCurveTo(-3.700, 6, -2.700, 9.200); s.quadraticCurveTo(-1.800, 12, .1, 12.700); s.lineTo(.7, 14); s.lineTo(1.300, 12.400); s.quadraticCurveTo(2.500, 11.700, 4.500, 9.400); s.quadraticCurveTo(5.100, 8.400, 4.200, 7.700); s.quadraticCurveTo(3.400, 7.200, 2.700, 7.900); s.quadraticCurveTo(1.600, 8.400, 1.100, 7.500); s.quadraticCurveTo(.9, 6.300, 2.400, 4.700); s.quadraticCurveTo(2.900, 3.500, 2.400, 2.500);
      k.add(G3.memo('knight', () => { const g = new X.ExtrudeGeometry(s, { depth: 1.700, bevelEnabled: true, bevelThickness: .75, bevelSize: .5, bevelOffset: -.35, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -.85); return g; }), c, 0, 0, 0, { k: 'c' });
      for (let i = 0; i < 6; i++) k.box(1.300, 1.700, .9, a, -2.950 + Math.pow(i / 5, 2) * 2.300, 4.800 + i * 1.500, 0, { r: .25, rz: .25 - i * .16, k: 'm' }); for (const z of [-1.550, 1.550]) k.sph(.36, white ? '#2a1b14' : '#ffd8a8', 1.900, 10.600, z, { k: white ? 's' : 'g' });
    }
    return k;
  }
  const geo = {};
  function piece(p) { const w = p === p.toUpperCase(); const gs = geo[p] = geo[p] || kit(p, w).geos(), g = new X.Group(); for (const k in gs) { const m = new X.Mesh(gs[k], G3.mats[k]); m.castShadow = m.receiveShadow = true; g.add(m); } g.rotation.y = p.toLowerCase() === 'n' ? (w ? .35 : Math.PI + .35) : 0; return g; }

  function build() {
    const scene = new X.Scene(), r = U.rng(3); scene.background = col('#2c5760'); scene.fog = new X.Fog('#2c5760', 170, 420); scene.environment = G3.studio('#bfe3e6', '#35565c', '#ffd7a6');
    const L = G3.lights(scene, { sun: '#ffe6c0', power: 3.2, sky: '#bfe4ea', ground: '#27464d', fill: .5, from: [-70, 120, 40], size: 70, ratio: 1 }); L.sun.shadow.bias = -.0004; L.sun.shadow.normalBias = .12; L.sun.shadow.camera.far = 400;
    const frame = new Kit().box(92, 5, 92, '#1d3d45', 0, -3.300, 0, { r: 1.800, k: 'c' }).box(86, 1, 86, '#e0b56b', 0, -1, 0, { r: .4, k: 'm' }).box(98, 4, 98, '#17333a', 0, -7, 0, { r: 1.800 }).build(); scene.add(frame);
    const tiles = new X.InstancedMesh(G3.rbox(9.850, 1.600, 9.850, .28), new X.MeshPhysicalMaterial({ roughness: .42, clearcoat: .5, clearcoatRoughness: .35 }), 64); tiles.receiveShadow = true; for (let i = 0; i < 64; i++) { const [x, z] = XY(i); tiles.setMatrixAt(i, place(x, -.8, z)); tiles.setColorAt(i, col('#fff')); } scene.add(tiles);
    const noise = G3.tex(256, 256, (c, w) => { const im = c.createImageData(w, w), g = {}; const v = (x, y, n) => { const k = n + ':' + ((x % n + n) % n) + ',' + ((y % n + n) % n); return g[k] ?? (g[k] = r()); }, sm = t => t * t * (3 - 2 * t); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let s = 0, a = .5; for (const n of [4, 8, 16, 32]) { const u = x / w * n, q = y / w * n, i = Math.floor(u), j = Math.floor(q), fx = sm(u - i), fy = sm(q - j); s += a * ((v(i, j, n) * (1 - fx) + v(i + 1, j, n) * fx) * (1 - fy) + (v(i, j + 1, n) * (1 - fx) + v(i + 1, j + 1, n) * fx) * fy); a /= 2; } const o = (y * w + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = s / .9375 * 255; im.data[o + 3] = 255; } c.putImageData(im, 0, 0); }, { data: true, repeat: [1, 1] });
    const md = new Uint8Array(64 * 4), mt = new X.DataTexture(md, 8, 8); mt.magFilter = mt.minFilter = X.LinearFilter; mt.needsUpdate = true;
    const uni = { t: { value: 0 }, n: { value: noise }, m: { value: mt } }, sheets = [];
    for (let i = 0; i < 9; i++) { const mat = new X.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uni, h: { value: i / 8 } }, vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 p;uniform float t,h;uniform sampler2D n,m;
      void main(){vec2 q=p.xz;float a=texture2D(n,q*.009+vec2(t*.011,t*.006)+h*.17).r;float b=texture2D(n,q*.021-vec2(t*.013,-t*.009)-h*.31).r;float d=a*.65+b*.35;
      vec2 w=(vec2(a,b)-.5)*5.;vec2 uv=(clamp(q+w,-39.9,39.9)/10.+4.)/8.;float k=smoothstep(.25,.8,texture2D(m,uv).r);vec2 e=smoothstep(vec2(43.),vec2(37.),abs(q));k*=e.x*e.y;
      float dens=smoothstep(.2+h*.38,.62+h*.3,d+.12)*k;float base=(1.-h);float al=dens*mix(.2,.62,base);vec3 c=mix(vec3(.36,.56,.6),vec3(.9,.97,.97),clamp(d*1.15-.12+h*.45,0.,1.));gl_FragColor=vec4(c,al);}` }); const m = new X.Mesh(new X.PlaneGeometry(88, 88).rotateX(-Math.PI / 2), mat); m.position.y = .5 + i * 1.050; m.renderOrder = 5 + i; scene.add(m); sheets.push(m); }
    const sea = []; for (let i = 0; i < 3; i++) { const m = new X.Mesh(new X.PlaneGeometry(1100, 1100).rotateX(-Math.PI / 2), new X.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...uni, h: { value: i } }, vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec3 p;uniform float t,h;uniform sampler2D n;void main(){float a=texture2D(n,p.xz*.0032+vec2(t*.003,-t*.002)*(1.+h)+h*.3).r,b=texture2D(n,p.xz*.0085-t*.004+h*.2).r;float d=smoothstep(.34,.8,a*.7+b*.35);float f=1.-smoothstep(150.,420.,length(p.xz));gl_FragColor=vec4(mix(vec3(.22,.42,.47),vec3(.74,.89,.9),d),d*.75*f);}' })); m.position.y = -14 + i * 4; m.renderOrder = 1 + i; scene.add(m); sea.push(m); }
    const dotM = new X.MeshBasicMaterial({ color: '#f0654a', transparent: true, opacity: .95, depthTest: true }), dots = Array.from({ length: 30 }, () => { const m = new X.Mesh(new X.CylinderGeometry(1.500, 1.500, .3, 24), dotM), q = new X.Mesh(new X.RingGeometry(3.900, 4.700, 40).rotateX(-Math.PI / 2), dotM); m.add(q); m.ring = q; m.renderOrder = q.renderOrder = 30; m.visible = false; scene.add(m); return m; });
    cam = new X.PerspectiveCamera(30, 1, 5, 1200); const cap = new G3.Particles(scene, 80, 20); return { scene, tiles, uni, md, mt, dots, cap, L };
  }
  const HI = { lt: col('#ecdcb9'), dk: col('#4f8b8a'), last: col('#f3c257'), sel: col('#ff9a5c'), fogL: col('#7fa0a3'), fogD: col('#3f6f74') };
  let sizeKey = '', turn = 0;

  D.flat = set => { if (set) { flat = !flat; try { localStorage.setItem('fogchess.flat', flat ? '1' : '0'); } catch { /* no storage */ } mode(); } return flat; };
  function mode() { const w = box?.closest('.chess'); if (w) w.classList.toggle('flat', flat && !w.closest('#bg')); }
  D.mount3 = (root, a) => {
    S3 = S3 || build(); api = a; box = root.querySelector('.view3'); mode(); men.forEach(m => S3.scene.remove(m.g)); men = []; mask.fill(1); drag = null; sizeKey = '';
    const at = e => { const b = box.getBoundingClientRect(), g = G3.toGround(e.clientX - b.left, e.clientY - b.top, cam, b.width, b.height, 2); if (!g) return [-1, 0, 0]; const x = Math.floor(g[0] / TL + 4), y = Math.floor(g[1] / TL + 4); return [x >= 0 && y >= 0 && x < 8 && y < 8 ? y * 8 + x : -1, g[0], g[1]]; };
    box.onpointerdown = e => { if (e.button) return; Sound.wake(); const [i] = at(e); if (i < 0) return; e.preventDefault(); drag = { i, x: e.clientX, y: e.clientY, own: api.own(i) }; if (drag.own && api.sel() !== i) { api.pick(i); drag.fresh = true; } try { box.setPointerCapture(e.pointerId); } catch { /* gone */ } };
    box.onpointermove = e => { const [i, x, z] = at(e); box.style.cursor = drag?.on ? 'grabbing' : i >= 0 && api.own(i) ? 'grab' : 'default'; if (!drag?.own) return; if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; drag.on = true; drag.gx = x; drag.gz = z; };
    box.onpointerup = e => { const d = drag; drag = null; if (!d) return; const [i] = at(e); if (d.on) { if (i >= 0 && i !== d.i) { const m = men.find(m => m.sq === d.i); if (api.move(d.i, i) && m) m.quick = true; } return; } if (!d.fresh) api.tap(d.i); };
    box.onpointercancel = () => { drag = null; };
  };
  if (window.ARCADE_Q) window.__sq = i => { const b = box.getBoundingClientRect(), [x, z] = XY(i), p = G3.toScreen([x, 0, z], cam, b.width, b.height); return [p[0] + b.left, p[1] + b.top]; }; // for tests
  D.unmount3 = () => { box = null; };
  function setMen(b) {
    const left = men.filter(m => !m.out), want = []; for (let i = 0; i < 64; i++) if (b[i] !== '.') { const k = left.findIndex(m => m.sq === i && m.p === b[i]); if (k >= 0) left.splice(k, 1); else want.push([i, b[i]]); }
    for (const [i, p] of want) { const [x, z] = XY(i); let best = -1, bd = 1e9; left.forEach((m, k) => { if (m.p !== p) return; const [a, c] = XY(m.sq), d = Math.hypot(a - x, c - z); if (d < bd) { bd = d; best = k; } }); if (best >= 0) { const m = left.splice(best, 1)[0]; m.sq = i; m.from = [m.g.position.x, m.g.position.z]; m.k = m.quick ? .8 : 0; m.quick = false; } else { const g = piece(p); g.position.set(x, 0, z); g.scale.setScalar(.01); S3.scene.add(g); men.push({ p, sq: i, g, s: 0, k: 1, from: [x, z] }); } }
    for (const m of left) { m.out = 1; const here = want.some(w => w[0] === m.sq); if (here) { const [x, z] = XY(m.sq); S3.cap.chunks(x, 4, z, 14, m.p === m.p.toUpperCase() ? ['#f6ead2', '#e0b56b'] : ['#4a2f3e', '#f0654a'], 34, 1.200); } }
  }
  let shownB = '';
  D.frame3 = (cur, now, dt, v) => {
    if (!cur || !box || (flat && !v.demo)) return; const w = box.clientWidth, h = box.clientHeight, S = S3; if (!w || !h) return;
    if (cur.id !== lastId) { lastId = cur.id; } const bs = cur.b.join(''); if (bs !== shownB || !men.length) { shownB = bs; setMen(cur.b); }
    const yaw = cur.flip ? Math.PI : 0, foc = api.focus();
    if (v.demo) { cam.aspect = w / h; cam.updateProjectionMatrix(); const a = .55 + Math.sin(now / 11000) * .4, wide = w > 860; cam.position.set(Math.sin(a) * 105, 62, Math.cos(a) * 105); cam.lookAt(0, 0, 0); if (wide) cam.setViewOffset(w, h, -w * .17, 0, w, h); else cam.setViewOffset(w, h, 0, h * .2, w, h); sizeKey = ''; }
    else { const k = [w, h, yaw].join(); if (k !== sizeKey) { sizeKey = k; cam.aspect = w / h; cam.updateProjectionMatrix(); const [, b] = G3.fit(cam, new X.Vector3(0, 0, 0), w < 600 ? .98 : .8, yaw, [[-46, -4, -46], [46, -4, -46], [-46, -4, 46], [46, -4, 46], [-38, 17, -38], [38, 17, -38], [-38, 17, 38], [38, 17, 38]], [.015, .015, .015, .015]); G3.centre(cam, w, h, b); } }
    cam.updateMatrixWorld();
    for (let i = 0; i < 64; i++) { const fog = cur.vis && !cur.vis.has(i) ? 1 : 0; mask[i] += (fog - mask[i]) * Math.min(1, dt * 3.200); S.md[i * 4] = mask[i] * 255; const d = (i % 8 + (i >> 3)) % 2, base = fog ? (d ? HI.fogD : HI.fogL) : i === cur.sel ? HI.sel : cur.last.includes(i) ? HI.last : d ? HI.dk : HI.lt; S.tiles.setColorAt(i, i === foc ? HI.sel : base); } S.mt.needsUpdate = true; S.tiles.instanceColor.needsUpdate = true;
    S.uni.t.value = now / 1000; let n = 0; for (const i of cur.can) { const m = S.dots[n++]; if (!m) break; const [x, z] = XY(i), cap = cur.b[i] !== '.'; m.visible = true; m.position.set(x, .25, z); m.ring.visible = cap; m.scale.setScalar(1); m.geometry.setDrawRange(0, cap ? 0 : Infinity); } for (; n < S.dots.length; n++) S.dots[n].visible = false;
    men = men.filter(m => { const g = m.g; if (m.out) { m.s -= dt * 5; if (m.s <= 0) { S.scene.remove(g); return false; } g.scale.setScalar(m.s); return true; }
      m.s = Math.min(1, m.s + dt * 4); g.scale.setScalar(m.s); const [x, z] = XY(m.sq); if (drag?.on && drag.i === m.sq) { g.position.x += (drag.gx - g.position.x) * .5; g.position.z += (drag.gz - g.position.z) * .5; g.position.y += (6 - g.position.y) * .3; m.k = .6; m.from = [g.position.x, g.position.z]; return true; }
      if (m.k < 1) { m.k = Math.min(1, m.k + dt * 3.200); const e = 1 - (1 - m.k) ** 3; g.position.set(m.from[0] + (x - m.from[0]) * e, Math.sin(m.k * Math.PI) * (m.p.toLowerCase() === 'n' ? 11 : 4), m.from[1] + (z - m.from[1]) * e); } else { const up = cur.sel === m.sq ? 1.600 + Math.sin(now / 260) * .4 : 0; g.position.set(x, g.position.y + (up - g.position.y) * .25, z); } return true; });
    S.cap.step(dt); G3.render(S.scene, cam, box, now);
  };
}
