'use strict';
// 3D toolkit on three.js: one renderer per page, cheap merged models, particles, glows and an automatic quality setting.
const G3 = (() => {
  const T = window.THREE; if (!T) return { ok: false };
  let r;
  try { r = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return { ok: false }; }
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .62; r.domElement.className = 'gl';
  const col = c => new T.Color(c), M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S1 = new T.Vector3();
  const place = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S1.set(sx, sy, sz));

  // Soft light for reflections, made from a few glowing panels.
  function studio(sky = '#dfe9f2', floor = '#8a7f78', warm = '#ffd9a8') {
    const s = new T.Scene(), box = (c, w, h, d, x, y, z, k = 1) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    s.background = col(sky).multiplyScalar(.55); box(floor, 40, .1, 40, 0, -6, 0, .4); box('#ffffff', 9, .1, 9, 0, 9, 0, 4); box(warm, .1, 7, 9, -11, 3, 2, 3.5); box(sky, 8, 5, .1, 3, 4, -11, 2); box('#ffffff', .1, 4, 3, 11, 5, -3, 4);
    const g = new T.PMREMGenerator(r), t = g.fromScene(s, .035).texture; g.dispose(); return t;
  }
  const geoCache = new Map(), memo = (k, f) => { if (!geoCache.has(k)) geoCache.set(k, f()); return geoCache.get(k); };
  const rbox = (w, h, d, q = 1.5, seg = 2) => memo(['r', w, h, d, q, seg].join(), () => {
    q = Math.min(q, w / 2 - .01, h / 2 - .01, d / 2 - .01); const x = w / 2 - q, y = h / 2 - q, s = new T.Shape(), c = q * .6;
    s.moveTo(-x, -y - q + c * 0); s.lineTo(x, -y - q); s.quadraticCurveTo(x + q, -y - q, x + q, -y); s.lineTo(x + q, y); s.quadraticCurveTo(x + q, y + q, x, y + q); s.lineTo(-x, y + q); s.quadraticCurveTo(-x - q, y + q, -x - q, y); s.lineTo(-x - q, -y); s.quadraticCurveTo(-x - q, -y - q, -x, -y - q);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.01, d - q * 2), bevelEnabled: true, bevelThickness: q, bevelSize: q, bevelOffset: -q, bevelSegments: seg, curveSegments: seg + 1 }); g.translate(0, 0, -(d - q * 2) / 2); return g;
  });
  const mats = { s: new T.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), m: new T.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .75 }), c: new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .7, clearcoatRoughness: .25 }), g: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) };

  // Collects primitives, then merges them by material so a detailed model costs only a few draw calls.
  class Kit {
    constructor() { this.p = {}; }
    add(geo, color, x = 0, y = 0, z = 0, o = {}) { const k = o.k || 's'; (this.p[k] = this.p[k] || []).push([geo, col(color), place(x, y, z, o.rx, o.ry, o.rz, o.sx ?? 1, o.sy ?? o.sx ?? 1, o.sz ?? o.sx ?? 1)]); return this; }
    box(w, h, d, c, x, y, z, o = {}) { return this.add(o.r === 0 ? memo(['b', w, h, d].join(), () => new T.BoxGeometry(w, h, d)) : rbox(w, h, d, o.r ?? 1.5, o.seg), c, x, y, z, o); }
    cyl(a, b, h, c, x, y, z, o = {}) { return this.add(memo(['c', a, b, h, o.n || 20].join(), () => new T.CylinderGeometry(a, b, h, o.n || 20)), c, x, y, z, o); }
    sph(q, c, x, y, z, o = {}) { return this.add(memo('s' + q, () => new T.SphereGeometry(q, 20, 14)), c, x, y, z, o); }
    ring(q, t, c, x, y, z, o = {}) { return this.add(memo(['t', q, t].join(), () => new T.TorusGeometry(q, t, 10, 28)), c, x, y, z, o); }
    lathe(pts, c, x, y, z, o = {}) { return this.add(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), o.n || 28), c, x, y, z, o); }
    geos() {
      const out = {};
      for (const k in this.p) {
        const list = this.p[k].map(([g, c, m]) => { const n = g.index ? g.toNonIndexed() : g.clone(); n.applyMatrix4(m); return [n, c]; }), tot = list.reduce((a, [g]) => a + g.attributes.position.count, 0);
        const pos = new Float32Array(tot * 3), nor = new Float32Array(tot * 3), cs = new Float32Array(tot * 3); let i = 0;
        for (const [g, c] of list) { pos.set(g.attributes.position.array, i * 3); nor.set(g.attributes.normal.array, i * 3); for (let j = 0; j < g.attributes.position.count; j++) cs.set([c.r, c.g, c.b], (i + j) * 3); i += g.attributes.position.count; }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(cs, 3)); g.computeBoundingSphere(); out[k] = g;
      }
      return out;
    }
    build(over = {}) { const g = new T.Group(), gs = this.geos(); for (const k in gs) { const m = new T.Mesh(gs[k], over[k] || mats[k]); m.castShadow = k !== 'g'; m.receiveShadow = k !== 'g'; g.add(m); } return g; }
    many(n, over = {}) { const gs = this.geos(), g = new T.Group(); g.parts = []; for (const k in gs) { const m = new T.InstancedMesh(gs[k], over[k] || mats[k], n); m.castShadow = k !== 'g'; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; g.add(m); g.parts.push(m); } g.put = (i, mx) => g.parts.forEach(m => m.setMatrixAt(i, mx)); g.done = c => g.parts.forEach(m => { m.count = c; m.instanceMatrix.needsUpdate = true; }); return g; }
  }

  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const softShadow = (scene, n) => { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: dot, color: 0, transparent: true, opacity: .4, depthWrite: false }), n); m.frustumCulled = false; scene.add(m); return m; };

  // Chunks that fly and bounce, plus glows and smoke that fade.
  class Particles {
    constructor(scene, n = 260, m = 70) {
      this.bits = []; this.n = n; this.im = new T.InstancedMesh(rbox(1, 1, 1, .12, 1), new T.MeshStandardMaterial({ roughness: .7 }), n); this.im.castShadow = true; this.im.frustumCulled = false; this.im.count = 0; for (let i = 0; i < n; i++) this.im.setColorAt(i, col('#fff')); scene.add(this.im);
      this.sp = Array.from({ length: m }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, depthTest: false })); s.visible = false; scene.add(s); return s; }); this.i = 0;
    }
    chunks(x, y, z, n, cols, v, size = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, h = Math.random(); this.bits.push({ x, y, z, vx: Math.cos(a) * v * (.3 + h), vy: v * (.5 + Math.random()), vz: Math.sin(a) * v * (.3 + h), r: Math.random() * 6, s: size * (.5 + Math.random()), l: 1, c: col(cols[i % cols.length]) }); } if (this.bits.length > this.n) this.bits.splice(0, this.bits.length - this.n); }
    glow(x, y, z, size, color, life = .3, o = {}) { const s = this.sp[this.i = (this.i + 1) % this.sp.length]; s.visible = true; s.position.set(x, y, z); s.material.color.set(color); s.material.blending = o.smoke ? T.NormalBlending : T.AdditiveBlending; s.u = { l: 1, life, size, grow: o.grow ?? .6, a: o.a ?? 1, up: o.up || 0 }; s.material.opacity = s.u.a; s.scale.setScalar(size); }
    step(dt) {
      this.bits = this.bits.filter(b => (b.l -= dt * .9) > 0); this.bits.forEach((b, i) => { b.vy -= 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.s / 2 && b.vy < 0) { b.y = b.s / 2; b.vy *= -.35; b.vx *= .6; b.vz *= .6; } b.r += dt * 7 * Math.min(1, Math.abs(b.vx) / 40); this.im.setMatrixAt(i, place(b.x, b.y, b.z, b.r, b.r * .7, 0, b.s * Math.min(1, b.l * 3))); this.im.setColorAt(i, b.c); }); this.im.count = this.bits.length; this.im.instanceMatrix.needsUpdate = true; if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true;
      for (const s of this.sp) if (s.visible) { const u = s.u; u.l -= dt / u.life; if (u.l <= 0) { s.visible = false; continue; } s.position.y += u.up * dt; s.scale.setScalar(u.size * (1 + (1 - u.l) * u.grow)); s.material.opacity = u.a * u.l; }
    }
  }

  // Smallest camera distance at which every corner stays on screen.
  function fit(cam, at, pitch, yaw, pts, pad = [.04, .04, .04, .04]) {
    const v = new T.Vector3(), dir = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); let lo = 10, hi = 6000;
    const box = d => { cam.position.copy(at).addScaledVector(dir, d); cam.lookAt(at); cam.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { v.set(...p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return [x0, x1, y0, y1]; };
    cam.clearViewOffset(); const W = 2 - 2 * (pad[1] + pad[3]), H = 2 - 2 * (pad[0] + pad[2]); for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, b = box(m); (b[1] - b[0] <= W && b[3] - b[2] <= H && b[1] < 4 && b[0] > -4) ? hi = m : lo = m; } return [hi, box(hi)];
  }
  // Slide the picture so the fitted box sits in the middle of the free area.
  function centre(cam, w, h, b, pad = [.04, .04, .04, .04]) { const cx = (b[0] + b[1]) / 2 - (pad[3] - pad[1]), cy = (b[2] + b[3]) / 2 - (pad[2] - pad[0]); cam.setViewOffset(w, h, cx * w / 2, -cy * h / 2, w, h); }

  // Quality follows the frame rate: sharpness goes first, then shadows.
  const Q3 = { level: 0, ema: 16, n: 0, last: 0 }; const DPR = [2, 1.5, 1, .75];
  let size = '', box = null;
  function render(scene, cam, el, now = performance.now()) {
    if (r.domElement.parentNode !== el) { el.prepend(r.domElement); size = ''; }
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight), d = Math.min(window.devicePixelRatio || 1, DPR[Q3.level]) * (window.ARCADE_Q || 1), k = [w, h, d].join();
    if (k !== size) { size = k; r.setPixelRatio(d); r.setSize(w, h, false); }
    const t = now - Q3.last; Q3.last = now; if (t > 0 && t < 250 && !window.ARCADE_Q) { Q3.ema += (t - Q3.ema) * .05; if (++Q3.n > 90 && Q3.ema > 26 && Q3.level < 3) { Q3.level++; Q3.n = 0; Q3.ema = 18; if (Q3.level === 3) r.shadowMap.autoUpdate = false; } }
    r.render(scene, cam);
  }
  function lights(scene, o = {}) {
    const sun = new T.DirectionalLight(o.sun || '#fff1da', o.power ?? 3), hemi = new T.HemisphereLight(o.sky || '#dcecff', o.ground || '#b98b5e', o.fill ?? 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .6; sun.shadow.radius = 5;
    const c = sun.shadow.camera, s = o.size || 500; Object.assign(c, { left: -s, right: s, top: s * (o.ratio || .7), bottom: -s * (o.ratio || .7), near: 10, far: 2400 }); sun.position.set(...(o.from || [-300, 620, 260])).add(new T.Vector3(...(o.at || [0, 0, 0]))); sun.target.position.set(...(o.at || [0, 0, 0])); scene.add(sun, sun.target, hemi); return { sun, hemi };
  }
  function toScreen(v, cam, w, h) { P.set(v[0], v[1], v[2]).project(cam); return [(P.x + 1) / 2 * w, (1 - P.y) / 2 * h]; }
  const ray = new T.Raycaster(), V2 = new T.Vector2(), hit = new T.Vector3(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function toGround(px, py, cam, w, h, y = 0) { ray.setFromCamera(V2.set(px / w * 2 - 1, 1 - py / h * 2), cam); plane.constant = -y; return ray.ray.intersectPlane(plane, hit) ? [hit.x, hit.z] : null; }
  const tex = (w, h, f, o = {}) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (!o.data) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...o.repeat); } return t; };
  return { ok: true, T, r, Kit, Particles, studio, rbox, mats, place, col, dot, fit, centre, render, lights, toScreen, toGround, tex, softShadow, memo };
})();
