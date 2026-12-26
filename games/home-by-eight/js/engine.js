'use strict';
/* Shared engine: maths, procedural textures, materials, post-processing,
   camera, particles, input and sound. Every game builds on this. */
var E = (() => {
  const T = THREE;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
  const angDiff = (a, b) => { const t = Math.PI * 2; return (((b - a + Math.PI) % t) + t) % t - Math.PI; };
  const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
  const rng = s => () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  /* ---------- noise ---------- */
  const P = new Uint8Array(512);
  { const r = rng(11), a = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
  const GX = [], GY = [];
  for (let i = 0; i < 16; i++) { GX.push(Math.cos(i * Math.PI / 8)); GY.push(Math.sin(i * Math.PI / 8)); }
  // gradient noise, about -1..1; `per` makes it tile
  function noise(x, y, per) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    let x0 = xi, x1 = xi + 1, y0 = yi, y1 = yi + 1;
    if (per) { x0 = ((x0 % per) + per) % per; x1 = ((x1 % per) + per) % per; y0 = ((y0 % per) + per) % per; y1 = ((y1 % per) + per) % per; }
    x0 &= 255; x1 &= 255; y0 &= 255; y1 &= 255;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const g = (h, a, b) => GX[h & 15] * a + GY[h & 15] * b;
    return 1.45 * lerp(lerp(g(P[P[x0] + y0], xf, yf), g(P[P[x1] + y0], xf - 1, yf), u),
      lerp(g(P[P[x0] + y1], xf, yf - 1), g(P[P[x1] + y1], xf - 1, yf - 1), u), v);
  }
  function fbm(x, y, oct = 4, per = 0) {
    let s = 0, a = .5, n = 0;
    for (let i = 0; i < oct; i++) { s += a * noise(x, y, per); n += a; x = x * 2 + (per ? 0 : 17.3); y = y * 2 + (per ? 0 : 9.1); per *= 2; a *= .5; }
    return s / n;
  }

  const tex = {};
  function makeTextures() {
    const N = 512, d = new Uint8Array(N * N * 4), r = rng(5);
    const C = 16, cx = [], cy = [];
    for (let i = 0; i < C * C; i++) { cx.push(r()); cy.push(r()); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = (y * N + x) * 4;
      d[i] = clamp(.5 + .62 * fbm(u * 5, v * 5, 5, 5)) * 255;                       // R: broad fbm
      d[i + 1] = clamp(.5 + .7 * fbm(u * 48, v * 48, 3, 48)) * 255;                 // G: fine grain
      const gx = u * C, gy = v * C, ix = gx | 0, iy = gy | 0; let m = 9, m2 = 9;    // B: cell borders
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
        const jx = (ix + a + C) % C, jy = (iy + b + C) % C, k = jy * C + jx;
        const q = Math.hypot(ix + a + cx[k] - gx, iy + b + cy[k] - gy);
        if (q < m) { m2 = m; m = q; } else if (q < m2) m2 = q;
      }
      d[i + 2] = clamp(m * .95) * 255;
      d[i + 3] = clamp(1 - Math.min(1, (m2 - m) * 6)) * 255;                        // A: thin cracks
    }
    const mk = (data, n) => {
      const t = new T.DataTexture(data, n, n, T.RGBAFormat);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
    };
    tex.noise = mk(d, N);
    // two water normal fields packed as RG and BA
    const M = 256, w = new Uint8Array(M * M * 4), h1 = new Float32Array(M * M), h2 = new Float32Array(M * M);
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const u = x / M, v = y / M;
      h1[y * M + x] = 1 - Math.abs(fbm(u * 6, v * 6, 3, 6)) * 1.4;
      h2[y * M + x] = fbm(u * 9 + 3, v * 9, 4, 9);
    }
    const at = (h, x, y) => h[((y + M) % M) * M + (x + M) % M];
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const i = (y * M + x) * 4, k = 900;
      w[i] = clamp(128 + k * (at(h1, x + 1, y) - at(h1, x - 1, y)), 0, 255);
      w[i + 1] = clamp(128 + k * (at(h1, x, y + 1) - at(h1, x, y - 1)), 0, 255);
      w[i + 2] = clamp(128 + k * (at(h2, x + 1, y) - at(h2, x - 1, y)), 0, 255);
      w[i + 3] = clamp(128 + k * (at(h2, x, y + 1) - at(h2, x, y - 1)), 0, 255);
    }
    tex.water = mk(w, M);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    tex.glow = new T.CanvasTexture(cv);
  }

  /* ---------- shared uniforms and GLSL ---------- */
  const u = {
    uT: { value: 0 }, uPl: { value: new T.Vector3() }, tN: { value: null }, tW: { value: null },
    uSea: { value: -999 }, uWet: { value: -999 }, uHold: { value: new T.Vector4(0, 0, 8, 0) },
    uScat: { value: new T.Color(.01, .1, .13) }, uCloud: { value: 0 }
  };
  const glsl = `
    uniform float uT,uSea,uWet,uCloud; uniform vec3 uPl,uScat; uniform vec4 uHold; uniform sampler2D tN,tW;
    float seaAt(vec2 p){float r=length(p-uHold.xy);return uSea-uHold.w*(1.-smoothstep(uHold.z*.5,uHold.z,r));}
    float cloudAt(vec2 p){return uCloud*smoothstep(.5,.7,texture2D(tN,p*.0045+uT*vec2(.0028,.0016)).r);}
    vec3 underSea(vec3 c,vec3 w){
      float sd=seaAt(w.xz)-w.y; if(sd<=0.)return c;
      float a=texture2D(tN,w.xz*.055+uT*vec2(.011,.007)).b,b=texture2D(tN,w.xz*.068-uT*vec2(.009,.012)+.37).b;
      float ca=pow(min(a,b)*1.75,3.2)*smoothstep(0.,.6,sd)*exp(-sd*.28);
      vec3 q=exp(-sd*1.35*vec3(.5,.125,.1));
      return c*q*(.78+ca*1.9)+uScat*(1.-q);
    }`;

  /* Physically based material with triplanar grain, bump, and optional
     sea absorption, snow cover, wind sway and see-through near the player. */
  function mat(o = {}) {
    const m = new T.MeshStandardMaterial({
      color: o.color ?? 0xffffff, vertexColors: !!o.vc, roughness: o.rough ?? .85, metalness: o.metal ?? 0,
      side: o.side ?? T.FrontSide, emissive: o.emissive ?? 0, emissiveIntensity: o.glow ?? 1
    });
    if (o.env !== undefined) m.envMapIntensity = o.env;
    for (const k of ['sea', 'snow', 'cut', 'swim', 'leaf']) if (o[k]) m.defines[k.toUpperCase()] = '';
    const f = n => Number(n).toFixed(4), S = f(o.scale ?? .6), V = f(o.vary ?? .3), B = f(o.bump ?? .03), W = f(o.sway ?? 0);
    // o.fn / o.code / o.uni add a ground material's own colouring; o.vfn / o.vcode reshape vertices
    // (org is the instance's place in the world, vX is handed on to o.code)
    m.customProgramCacheKey = () => [S, V, B, W, o.key || ''].join();
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, o.uni);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          varying vec3 vO,vON,vW,vWN; varying vec4 vX; uniform float uT; ${o.vfn || ''}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n ${o.vn || ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          mat4 iMx=mat4(1.);
          #ifdef USE_INSTANCING
            iMx=instanceMatrix;
          #endif
          vO=position*${S}+iMx[3].xyz*.37; vON=normal; vX=vec4(0.);
          ${o.vcode ? `vec3 org=(modelMatrix*vec4(iMx[3].xyz,1.)).xyz; ${o.vcode}` : ''}
          #ifdef SWIM
            transformed.x+=sin(position.z*1.7+uT*7.)*.16*smoothstep(1.2,-2.,position.z);
          #endif
          vec4 wq=modelMatrix*iMx*vec4(transformed,1.);
          float sw=${W}*max(position.y,0.);
          vec2 swv=vec2(sin(uT*1.3+wq.x*.35+wq.z*.2),cos(uT*1.05+wq.z*.4))*sw+vec2(sin(uT*3.1+position.x*2.+wq.x),cos(uT*2.7+position.z*2.+wq.z))*sw*.35;
          transformed.xz+=swv;
          vW=wq.xyz; vW.xz+=swv; vWN=normalize(mat3(modelMatrix)*mat3(iMx)*normal);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n varying vec3 vO,vON,vW,vWN; varying vec4 vX; ${glsl} ${o.fn || ''}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          #ifdef CUT
            vec3 cab=uPl-cameraPosition; float ct=clamp(dot(vW-cameraPosition,cab)/dot(cab,cab),0.,1.);
            float cd=length(vW-cameraPosition-cab*ct);
            float dth=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(ct<.985&&vW.y>uPl.y+1.3&&smoothstep(1.4,2.7,cd)<dth*.92+.04)discard;
          #endif`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 aw=pow(abs(vON),vec3(3.)); aw/=aw.x+aw.y+aw.z+1e-4;
          vec4 dn=texture2D(tN,vO.zy)*aw.x+texture2D(tN,vO.xz)*aw.y+texture2D(tN,vO.xy)*aw.z;
          float dh=dn.r*.62+dn.g*.38;
          diffuseColor.rgb*=1.+(dh-.5)*${V}*2.4;
          float snc=0.,rgh=-1.; vec3 bmp=vec3(0.);
          ${o.code || ''}
          #ifdef SNOW
            snc=smoothstep(.5,.72,normalize(vWN).y+(dn.r-.5)*.9);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.87,.95),snc);
          #endif
          #ifdef SEA
            float wt=1.-smoothstep(uWet-.1,uWet+.35,vW.y); diffuseColor.rgb*=1.-.45*wt;
          #endif`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor=rgh>=0.?rgh:clamp(roughnessFactor+(dn.g-.5)*.35,.04,1.);
          #ifdef SEA
            roughnessFactor=mix(roughnessFactor,.42,wt*.8);
          #endif`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          #ifdef LEAF
            normal=normalize(vNormal);
          #endif`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
            vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1);
            normal=normalize(abs(det)*normal-sign(det)*(dFdx(dh)*r1+dFdy(dh)*r2)*${B}*(1.-snc*.7));
            normal=normalize(normal+(viewMatrix*vec4(bmp,0.)).xyz); }`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          gl_FragColor.rgb*=1.-.42*cloudAt(vW.xz);
          #ifdef SEA
            gl_FragColor.rgb=underSea(gl_FragColor.rgb,vW);
          #endif`);
    };
    return m;
  }

  /* ---------- geometry helpers ---------- */
  // collects coloured pieces and merges them into one mesh-ready geometry
  class Builder {
    constructor() { this.parts = []; }
    add(g, p = [0, 0, 0], r = [0, 0, 0], s = 1, c = 0xffffff) {
      const m = new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)),
        Array.isArray(s) ? new T.Vector3(...s) : new T.Vector3(s, s, s));
      this.parts.push([g, m, new T.Color(c)]); return this;
    }
    box(w, h, d, p, r, c) { return this.add(new T.BoxGeometry(w, h, d), p, r, 1, c); }
    cyl(a, b, h, n, p, r, c) { return this.add(new T.CylinderGeometry(a, b, h, n), p, r, 1, c); }
    sph(r0, p, s, c, r) { return this.add(new T.SphereGeometry(r0, 18, 14), p, r, s, c); }
    build() {
      let n = 0; const gs = this.parts.map(([g, m, c]) => {
        const q = g.index ? g.toNonIndexed() : g.clone(); q.applyMatrix4(m); n += q.attributes.position.count; return [q, c, g.attributes.color ? 1 : 0];
      });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
      for (const [q, c, own] of gs) {
        pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3);
        for (let i = 0; i < q.attributes.position.count; i++) {
          const k = (o + i) * 3, a = own && q.attributes.color.array;
          col[k] = c.r * (a ? a[i * 3] : 1); col[k + 1] = c.g * (a ? a[i * 3 + 1] : 1); col[k + 2] = c.b * (a ? a[i * 3 + 2] : 1);
        }
        o += q.attributes.position.count;
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      return g;
    }
    mesh(material) { return cast(new T.Mesh(this.build(), material)); }
  }
  const cast = (m, c = true, r = true) => { m.castShadow = c; m.receiveShadow = r; return m; };

  function rockGeo(seed, flat = .75, rough = .35, seg = 22) { // small or distant stones can ask for fewer segments
    const g = new T.SphereGeometry(1, seg, Math.round(seg * .72)), p = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const a = fbm(v.x * 1.1 + seed, v.y * 1.1 + v.z * 1.3 + seed * 2, 3), b = noise(v.z * 2.3 - seed, v.x * 2.1 + v.y * 2);
      const k = 1 + a * rough * 1.5 + Math.round(b * 2.5) * .06;
      p.setXYZ(i, v.x * k, v.y * k * flat, v.z * k);
    }
    g.computeVertexNormals(); return g;
  }
  function scatter(geo, material, list, shadow = true) {
    const m = new T.InstancedMesh(geo, material, Math.max(1, list.length)), o = new T.Object3D(); m.count = list.length;
    list.forEach((e, i) => {
      o.position.set(e.x, e.y ?? 0, e.z); o.rotation.set(e.rx ?? 0, e.ry ?? 0, e.rz ?? 0);
      const s = e.s ?? 1; o.scale.set(e.sx ?? s, e.sy ?? s, e.sz ?? s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      if (e.c !== undefined) m.setColorAt(i, new T.Color(e.c));
    });
    m.frustumCulled = false; return cast(m, shadow);
  }

  /* thousands of trees, but only the ones near the camera are drawn */
  function forest(geo, material, list) {
    const m = scatter(geo, material, list), all = m.instanceMatrix.array.slice(), at = new T.Vector2(1e9, 0);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.onNear = () => {
      if (Math.hypot(at.x - rig.p.x, at.y - rig.p.z) < 4) return; at.set(rig.p.x, rig.p.z); const R = rig.span * .62 + 15; let n = 0;
      list.forEach((e, i) => { if (Math.hypot(e.x - at.x, e.z - at.y) < R) m.instanceMatrix.array.set(all.subarray(i * 16, i * 16 + 16), 16 * n++); });
      m.count = n; m.instanceMatrix.needsUpdate = true;
    };
    return m;
  }

  /* height field with a mesh, a texture and bilinear lookup */
  class Field {
    constructor(size, n, fn) {
      this.size = size; this.n = n; const w = this.w = n + 1; this.d = new Float32Array(w * w);
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) this.d[j * w + i] = fn((i / n - .5) * size, (j / n - .5) * size);
    }
    at(x, z) {
      const n = this.n, w = this.w, d = this.d, a = clamp((x / this.size + .5) * n, 0, n - .001), b = clamp((z / this.size + .5) * n, 0, n - .001);
      const i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * w + i;
      return lerp(lerp(d[k], d[k + 1], u), lerp(d[k + w], d[k + w + 1], u), v);
    }
    slope(x, z) { const e = .6; return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e); }
    mesh(material) {
      const { w, n, size, d } = this, g = new T.BufferGeometry(), p = new Float32Array(w * w * 3), q = new Float32Array(w * w * 3), ix = new Uint32Array(n * n * 6), s = size / n;
      let k = 0;
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
        const o = (j * w + i) * 3; p[o] = (i / n - .5) * size; p[o + 1] = d[j * w + i]; p[o + 2] = (j / n - .5) * size;
        const l = d[j * w + Math.max(0, i - 1)], r = d[j * w + Math.min(n, i + 1)], a = d[Math.max(0, j - 1) * w + i], b = d[Math.min(n, j + 1) * w + i];
        const nx = l - r, nz = a - b, ny = 2 * s, len = Math.hypot(nx, ny, nz); q[o] = nx / len; q[o + 1] = ny / len; q[o + 2] = nz / len;
        if (i < n && j < n) { const e = j * w + i; ix[k++] = e; ix[k++] = e + w; ix[k++] = e + 1; ix[k++] = e + 1; ix[k++] = e + w; ix[k++] = e + w + 1; }
      }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3)); g.setIndex(new T.BufferAttribute(ix, 1));
      return cast(new T.Mesh(g, material));
    }
    tex() {
      const h = new Uint16Array(this.d.length); for (let i = 0; i < h.length; i++) h[i] = T.DataUtils.toHalfFloat(this.d[i]);
      const t = new T.DataTexture(h, this.w, this.w, T.RedFormat, T.HalfFloatType); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
    }
  }

  /* circles in a hash grid, for bumping into things */
  class Colliders {
    constructor() { this.m = new Map(); }
    key(x, z) { return Math.floor(x / 4) * 4096 + Math.floor(z / 4); }
    add(x, z, r) { const c = [x, z, r]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = this.key(x + a * 4, z + b * 4); (this.m.get(k) || this.m.set(k, []).get(k)).push(c); } }
    push(p, r) {
      const l = this.m.get(this.key(p.x, p.z)); let hit = false; if (!l) return hit;
      for (const c of l) { const dx = p.x - c[0], dz = p.z - c[1], q = c[2] + r, d = Math.hypot(dx, dz); if (d < q && d > 1e-4) { p.x = c[0] + dx / d * q; p.z = c[1] + dz / d * q; hit = true; } }
      return hit;
    }
  }

  /* ---------- particles ---------- */
  class Particles {
    constructor(scene, max, additive, sea) {
      this.max = max; this.i = 0; this.l = Array.from({ length: max }, () => ({ t: 0 }));
      const g = this.g = new T.BufferGeometry();
      this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max);
      g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('col', new T.BufferAttribute(this.c, 4)); g.setAttribute('size', new T.BufferAttribute(this.s, 1));
      const m = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending,
        uniforms: { uPx: view.px, tN: u.tN },
        vertexShader: `attribute vec4 col;attribute float size;varying vec4 c;varying float s;uniform float uPx;
          void main(){c=col;s=position.x*3.+position.z;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*uPx/-m.z;}`,
        fragmentShader: `varying vec4 c;varying float s;uniform sampler2D tN;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;
          float a=smoothstep(1.,.15,r)*(.55+.9*texture2D(tN,q*.16+s*.01).r);gl_FragColor=vec4(c.rgb,c.a*clamp(a,0.,1.)*step(r,1.));}`
      });
      this.pts = new T.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 6; scene.add(this.pts);
    }
    emit(o) { const q = this.l[this.i = (this.i + 1) % this.max]; Object.assign(q, { vx: 0, vy: 0, vz: 0, g: 0, drag: 0, a: 1, s0: .3, s1: .6, r: 1, gr: 1, b: 1, t: 1 }, o); q.T = q.t; }
    update(dt) {
      for (let i = 0; i < this.max; i++) {
        const q = this.l[i]; if (q.t <= 0) { this.s[i] = 0; continue; }
        q.t -= dt; const k = 1 - Math.max(0, q.t) / q.T, f = Math.exp(-q.drag * dt);
        q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        this.p[i * 3] = q.x; this.p[i * 3 + 1] = q.y; this.p[i * 3 + 2] = q.z;
        this.c[i * 4] = q.r; this.c[i * 4 + 1] = q.gr; this.c[i * 4 + 2] = q.b; this.c[i * 4 + 3] = q.a * Math.sin(Math.min(1, k * 1.1 + .12) * Math.PI);
        this.s[i] = lerp(q.s0, q.s1, k);
      }
      for (const k of ['position', 'col', 'size']) this.g.attributes[k].needsUpdate = true;
    }
  }
  // drifting specks that wrap around the camera target: snowfall, dust, spray
  function drift(n, box, vel, size, color, alpha, wob = .4) {
    const g = new T.BufferGeometry(), p = new Float32Array(n * 3), k = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * box[0]; p[i * 3 + 1] = Math.random() * box[1]; p[i * 3 + 2] = Math.random() * box[2]; k[i] = Math.random(); }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('k', new T.BufferAttribute(k, 1));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uT: u.uT, uC: { value: new T.Vector3() }, uB: { value: new T.Vector3(...box) }, uV: { value: new T.Vector3(...vel) }, uS: { value: size }, uK: { value: new T.Color(color) }, uA: { value: alpha }, uPx: view.px, uW: { value: wob } },
      vertexShader: `attribute float k;uniform float uT,uS,uPx,uW;uniform vec3 uC,uB,uV;varying float a;
        void main(){vec3 q=position+uV*uT*(.7+k*.6)+vec3(sin(uT*.9+k*40.),0.,cos(uT*.7+k*70.))*uW;
        q=mod(q-uC,uB)-uB*vec3(.5,0.,.5)+uC;a=smoothstep(0.,.12*uB.y,q.y-uC.y)*(.4+.6*k);
        vec4 m=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;gl_PointSize=uS*(.5+k)*uPx/-m.z;}`,
      fragmentShader: `uniform vec3 uK;uniform float uA;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uK,uA*a*smoothstep(1.,.2,r));}`
    });
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 8; return pts;
  }
  function glow(color, size, alpha = 1) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex.glow, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: alpha }));
    s.scale.setScalar(size); s.renderOrder = 7; return s;
  }
  // a pulsing ring on the ground that says "something is here"
  function beacon(color, r = 1.5) {
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: u.uT, c: { value: new T.Color(color) } },
      vertexShader: `varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 q;uniform float uT;uniform vec3 c;void main(){float r=length(q),t=fract(uT*.45);
        float a=smoothstep(.09,0.,abs(r-t))*(1.-t)+smoothstep(.035,0.,abs(r-.62))*.35;gl_FragColor=vec4(c*1.6,a*step(r,1.));}`
    });
    const q = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), m); q.rotation.x = -Math.PI / 2; q.renderOrder = 5; return q;
  }
  function flame(w = 1, h = 1.5, hot = 0xffa040) {
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: u.uT, tN: u.tN, c: { value: new T.Color(hot) }, k: { value: 1 } },
      vertexShader: `varying vec2 q;varying float s;uniform float k;void main(){q=uv;vec4 o=modelMatrix*vec4(0.,0.,0.,1.);s=o.x+o.z;
        vec4 m=viewMatrix*o;m.xy+=vec2(position.x*${w.toFixed(2)},position.y*${h.toFixed(2)}*(.4+.6*k));gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 q;varying float s;uniform float uT,k;uniform vec3 c;uniform sampler2D tN;void main(){
        vec2 p=vec2(q.x-.5,q.y);float n=texture2D(tN,vec2(q.x*.22+s,q.y*.16-uT*.42)).r,n2=texture2D(tN,vec2(q.x*.5-s,q.y*.3-uT*.75)).r;
        p.x+=(n-.5)*.5*q.y;float w=mix(.36,.03,pow(q.y,.8));
        float b=smoothstep(w,w*.15,abs(p.x))*smoothstep(1.,.35,q.y+(n2-.3)*.7)*smoothstep(0.,.1,q.y);
        vec3 col=mix(c*vec3(1.,.32,.1),mix(c,vec3(1.,.93,.7),b*b),b)*b*4.2;gl_FragColor=vec4(col*k,1.);}`
    });
    const g = new T.PlaneGeometry(1, 1); g.translate(0, .5, 0);
    const q = new T.Mesh(g, m); q.renderOrder = 7; q.frustumCulled = false; return q;
  }

  // many flames in one draw call; set(list) takes [x, y, z, size, strength]
  function flames(max, hot = 0xffa040) {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); q.translate(0, .5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new T.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(T.DynamicDrawUsage); b.setUsage(T.DynamicDrawUsage); g.setAttribute('at', a); g.setAttribute('k', b); g.instanceCount = 0;
    const m = new T.Mesh(g, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: u.uT, tN: u.tN, c: { value: new T.Color(hot) } },
      vertexShader: `attribute vec4 at;attribute float k;varying vec2 q;varying float s,j;void main(){q=uv;s=at.x*.37+at.z*.71;j=k;vec4 m=viewMatrix*vec4(at.xyz,1.);m.z+=.8;m.xy+=(position.xy-vec2(0.,.12))*vec2(2.1,1.7*(.45+.55*k))*at.w;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 q;varying float s,j;uniform float uT;uniform vec3 c;uniform sampler2D tN;void main(){
        vec2 p=vec2(q.x-.5,q.y);float n=texture2D(tN,vec2(q.x*.2+s,q.y*.15-uT*.4)).r,n2=texture2D(tN,vec2(q.x*.5-s,q.y*.3-uT*.7)).r;
        p.x+=(n-.5)*1.1*q.y+(n2-.5)*.22;float w=mix(.46,.05,pow(q.y,.62)),b=smoothstep(w,w*.05,abs(p.x))*smoothstep(1.,.2,q.y+(n2-.35)*1.1)*smoothstep(0.,.22,q.y);
        gl_FragColor=vec4(mix(c*vec3(1.,.26,.05),mix(c,vec3(1.,.82,.45),b*b),b)*b*2.1*j,1.);}`
    }));
    m.frustumCulled = false; m.renderOrder = 7;
    m.set = l => { const n = Math.min(max, l.length); for (let i = 0; i < n; i++) { a.array.set(l[i].slice(0, 4), i * 4); b.array[i] = l[i][4]; } g.instanceCount = n; a.needsUpdate = b.needsUpdate = true; }; return m;
  }
  // free a world's memory; shared noise textures stay
  function discard(scene) {
    scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) m?.dispose?.(); if (o.isLight) o.dispose?.(); if (o.isInstancedMesh) o.dispose(); }); scene.environment?.owner?.dispose();
  }

  /* ---------- renderer, camera, post ---------- */
  const view = { px: { value: 800 }, w: 1, h: 1, q: 1 };
  const grade = { exposure: 1, bloom: .1, dof: .8, vig: .5, sat: 1.05, lift: new T.Color(0, 0, 0), gain: new T.Color(1, 1, 1), fade: 0, pulse: new T.Vector4(0, 0, 0, 0) };
  let R, cam, quad, qScene, qCam, rts = {}, mats = {};
  const rig = { p: new T.Vector3(), t: new T.Vector3(), dist: 24, zoom: 1, pitch: 1.2, yaw: 0, shake: 0, off: 0, wide: 1, minW: 15 };

  function init(canvas) {
    R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.autoClear = true;
    cam = new T.PerspectiveCamera(38, 1, 2, 170);
    makeTextures(); u.tN.value = tex.noise; u.tW.value = tex.water;
    qScene = new T.Scene(); qCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; qScene.add(quad);
    const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const S = (uniforms, fs) => new T.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: 'varying vec2 v;' + fs, depthTest: false, depthWrite: false });
    mats.down = S({ t: { value: null }, e: { value: new T.Vector2() } }, `uniform sampler2D t;uniform vec2 e;void main(){
      vec3 c=min(texture2D(t,v+e*vec2(-.5,-.5)).rgb,24.)+min(texture2D(t,v+e*vec2(.5,-.5)).rgb,24.)+min(texture2D(t,v+e*vec2(-.5,.5)).rgb,24.)+min(texture2D(t,v+e*vec2(.5,.5)).rgb,24.);gl_FragColor=vec4(c*.25,1.);}`);
    mats.blur = S({ t: { value: null }, e: { value: new T.Vector2() } }, `uniform sampler2D t;uniform vec2 e;void main(){
      vec3 c=texture2D(t,v).rgb*.2270270270;c+=(texture2D(t,v+e*1.3846153846).rgb+texture2D(t,v-e*1.3846153846).rgb)*.3162162162;
      c+=(texture2D(t,v+e*3.2307692308).rgb+texture2D(t,v-e*3.2307692308).rgb)*.0702702703;gl_FragColor=vec4(c,1.);}`);
    mats.out = S({ t: { value: null }, a: { value: null }, b: { value: null }, uT: u.uT, g: { value: new T.Vector4() }, h: { value: new T.Vector4() }, lift: { value: grade.lift }, gain: { value: grade.gain }, pulse: { value: grade.pulse } }, `
      uniform sampler2D t,a,b;uniform float uT;uniform vec4 g,h,pulse;uniform vec3 lift,gain;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){
        vec3 c=texture2D(t,v).rgb,s=texture2D(a,v).rgb,l=texture2D(b,v).rgb; vec2 q=v-.5;
        c=mix(c,s,smoothstep(.3,.56,abs(q.y+.03))*g.z);
        c=mix(c,s*.45+l*.55,g.y)+max(l-1.1,0.)*g.y*1.2;
        c*=g.x*gain; c*=1.-g.w*smoothstep(.25,.95,length(q*vec2(1.,.92))*1.25);
        c=aces(c); float y=dot(c,vec3(.25,.65,.1)); c=mix(vec3(y),c,h.x);
        c=c+lift*(1.-c)*(1.-c); c=pow(max(c,0.),vec3(1./2.2));
        c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;
        c=mix(c,pulse.rgb,pulse.a*smoothstep(.2,.75,length(q)));
        gl_FragColor=vec4(c*(1.-h.y),1.);
      }`);
    addEventListener('resize', resize); resize();
  }
  function resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = Math.min(devicePixelRatio || 1, 1.6) * view.q;
    view.w = w; view.h = h; R.setPixelRatio(pr); R.setSize(w, h, false);
    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    for (const k in rts) rts[k].dispose();
    const mk = (d, o) => new T.WebGLRenderTarget(Math.max(2, W / d | 0), Math.max(2, H / d | 0), { type: T.HalfFloatType, depthBuffer: false, ...o });
    rts = { s: mk(1, { depthBuffer: true, samples: pr > 1.6 ? 2 : 4 }), a: mk(3), a2: mk(3), b: mk(14), b2: mk(14) };
    cam.aspect = w / h; cam.updateProjectionMatrix();
    view.px.value = H / (2 * Math.tan(cam.fov * Math.PI / 360));
  }
  function pass(m, to) { quad.material = m; R.setRenderTarget(to); R.render(qScene, qCam); }
  function render(scene) {
    R.setRenderTarget(rts.s); R.render(scene, cam);
    const d = (from, to) => { mats.down.uniforms.t.value = from.texture; mats.down.uniforms.e.value.set(1 / to.width, 1 / to.height); pass(mats.down, to); };
    const bl = (x, y, k) => { for (const [f, t, a, b] of [[x, y, k, 0], [y, x, 0, k]]) { mats.blur.uniforms.t.value = f.texture; mats.blur.uniforms.e.value.set(a / x.width, b / x.height); pass(mats.blur, t); } };
    d(rts.s, rts.a); bl(rts.a, rts.a2, 1); d(rts.a, rts.b); bl(rts.b, rts.b2, 1); bl(rts.b, rts.b2, 1.8);
    const o = mats.out.uniforms; o.t.value = rts.s.texture; o.a.value = rts.a.texture; o.b.value = rts.b.texture;
    o.g.value.set(grade.exposure, grade.bloom, grade.dof, grade.vig); o.h.value.set(grade.sat, grade.fade, 0, 0);
    pass(mats.out, null);
  }
  function moveCam(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-5 * dt); rig.p.lerp(rig.t, k);
    const asp = view.w / view.h, f = 2 * Math.tan(cam.fov * Math.PI / 360), d = Math.max(rig.dist, rig.minW / (f * asp)) * rig.zoom;
    rig.shake = Math.max(0, rig.shake - dt * 1.8);
    const s = rig.shake * rig.shake * (still ? 0 : .6), t = u.uT.value;
    const c = Math.cos(rig.pitch), y = Math.sin(rig.pitch);
    cam.position.set(rig.p.x + Math.sin(rig.yaw) * c * d + Math.sin(t * 61) * s, rig.p.y + y * d, rig.p.z + Math.cos(rig.yaw) * c * d + Math.cos(t * 53) * s);
    cam.lookAt(rig.p.x + Math.sin(t * 61) * s, rig.p.y, rig.p.z + Math.cos(t * 53) * s);
    // slide the picture sideways or up so menus do not cover the subject
    if (rig.off || rig.offY) cam.setViewOffset(view.w, view.h, -(rig.off || 0) * view.w, -(rig.offY || 0) * view.h, view.w, view.h); else if (cam.view) cam.clearViewOffset();
    rig.span = Math.max(d * f * asp, d * f * 1.1) * rig.wide;
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // sun with a shadow box that follows the camera target
  function sun(scene, color, power, dir, res = 2048) {
    const l = new T.DirectionalLight(color, power); l.castShadow = true; l.shadow.mapSize.set(res, res); l.shadow.bias = -.0006; l.shadow.normalBias = .05;
    l.dir = new T.Vector3(...dir).normalize(); scene.add(l, l.target);
    l.follow = () => {
      const s = rig.span * .62 + 5, c = l.shadow.camera; if (Math.abs(c.right - s) > .5) { c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 130; c.updateProjectionMatrix(); }
      const q = s * 2 / res * 8; l.target.position.set(Math.round(rig.p.x / q) * q, rig.p.y, Math.round(rig.p.z / q) * q);
      l.position.copy(l.target.position).addScaledVector(l.dir, 60); l.target.updateMatrixWorld();
    };
    return l;
  }
  // image-based ambient light from a simple painted sky
  function sky(top, mid, low, power = 1) {
    const s = new T.Scene(), g = new T.SphereGeometry(10, 24, 16);
    s.add(new T.Mesh(g, new T.ShaderMaterial({
      side: T.BackSide, uniforms: { a: { value: new T.Color(top) }, b: { value: new T.Color(mid) }, c: { value: new T.Color(low) }, k: { value: power } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;uniform float k;void main(){gl_FragColor=vec4((p.y>0.?mix(b,a,pow(p.y,.6)):mix(b,c,pow(-p.y,.4)))*k,1.);}'
    })));
    const pm = new T.PMREMGenerator(R), rt = pm.fromScene(s, .02); pm.dispose(); rt.texture.owner = rt; return rt.texture;
  }

  /* ---------- input ---------- */
  const keys = new Set(), input = { x: 0, z: 0, power: false, btn: false, stick: null, mouse: null };
  function initInput(canvas, knob) {
    const used = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'];
    addEventListener('keydown', e => { if (used.includes(e.code)) { if (E.playing) e.preventDefault(); keys.add(e.code); } });
    addEventListener('keyup', e => keys.delete(e.code));
    addEventListener('blur', () => { keys.clear(); input.stick = input.mouse = null; input.btn = false; knob.hidden = true; });
    canvas.addEventListener('pointerdown', e => {
      if (!E.playing) return; try { canvas.setPointerCapture(e.pointerId); } catch { }
      if (e.pointerType === 'mouse') { if (e.button === 2) input.btn = true; else input.mouse = { x: e.clientX, y: e.clientY }; }
      else if (!input.stick) { input.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; knob.hidden = false; knob.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; knob.firstElementChild.style.transform = ''; }
    });
    canvas.addEventListener('pointermove', e => {
      if (input.mouse && e.pointerType === 'mouse') { input.mouse.x = e.clientX; input.mouse.y = e.clientY; }
      const s = input.stick; if (s && s.id === e.pointerId) {
        let dx = e.clientX - s.x, dy = e.clientY - s.y; const d = Math.hypot(dx, dy), m = 52; if (d > m) { dx *= m / d; dy *= m / d; }
        s.dx = dx / m; s.dy = dy / m; knob.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
      }
    });
    const up = e => { if (e.pointerType === 'mouse') { if (e.button === 2) input.btn = false; else input.mouse = null; } if (input.stick?.id === e.pointerId) { input.stick = null; knob.hidden = true; } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }
  const pv = new T.Vector3();
  function readInput() {
    const k = c => keys.has(c) ? 1 : 0;
    let x = k('ArrowRight') + k('KeyD') - k('ArrowLeft') - k('KeyA'), z = k('ArrowDown') + k('KeyS') - k('ArrowUp') - k('KeyW');
    if (input.stick) { x = input.stick.dx; z = input.stick.dy; }
    else if (input.mouse) {
      pv.copy(u.uPl.value).project(cam); const dx = input.mouse.x - (pv.x + 1) / 2 * view.w, dy = input.mouse.y - (1 - pv.y) / 2 * view.h, d = Math.hypot(dx, dy);
      if (d > 14) { const m = clamp(d / 90, .35, 1); x = dx / d * m; z = dy / d * m; }
    }
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    input.x = x; input.z = z; input.power = !!(k('Space') || k('ShiftLeft') || input.btn);
  }

  /* ---------- sound, all synthesised ---------- */
  const A = { on: true, ctx: null };
  function audioStart() {
    if (A.ctx) { A.ctx.resume?.().catch(() => { }); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { A.ctx = new C(); } catch { return; }
    const c = A.ctx; A.out = c.createGain(); A.out.gain.value = A.on ? .8 : 0;
    const cp = c.createDynamicsCompressor(); A.out.connect(cp).connect(c.destination);
    const b = A.nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const del = c.createDelay(1), fb = c.createGain(), wet = c.createGain(), lp = c.createBiquadFilter(); del.delayTime.value = .31; fb.gain.value = .46; wet.gain.value = .35; lp.type = 'lowpass'; lp.frequency.value = 1800;
    A.echo = c.createGain(); A.echo.connect(del); del.connect(lp).connect(fb).connect(del); lp.connect(wet).connect(A.out);
  }
  function mute(m) { A.on = !m; if (A.ctx) A.out.gain.setTargetAtTime(m ? 0 : .8, A.ctx.currentTime, .05); }
  function tone(f0, f1, len, vol = .2, type = 'sine', echo = 0, delay = 0) {
    if (!A.ctx) return; const c = A.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, len / 4)); g.gain.exponentialRampToValueAtTime(.0005, t + len);
    o.connect(g).connect(A.out); if (echo) g.connect(A.echo); o.start(t); o.stop(t + len + .05);
  }
  function hiss(freq, q, len, vol = .2, type = 'bandpass', echo = 0, f1 = freq) {
    if (!A.ctx) return; const c = A.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = A.nb; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.03, len / 3)); g.gain.exponentialRampToValueAtTime(.0005, t + len);
    s.connect(f).connect(g).connect(A.out); if (echo) g.connect(A.echo); s.start(t, Math.random() * 2); s.stop(t + len + .05);
  }
  // a continuous bed: filtered noise layers plus a slow chord
  function bed(layers, chord) {
    A.stopBed?.(); if (!A.ctx) return null; const c = A.ctx, out = c.createGain(), nodes = [], h = {}; out.gain.value = 0; out.gain.setTargetAtTime(1, c.currentTime, 1.2); out.connect(A.out);
    for (const [name, type, freq, q, vol] of layers) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = A.nb; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
      s.connect(f).connect(g).connect(out); s.start(0, Math.random() * 2); nodes.push(s); h[name] = { f: f.frequency, g: g.gain, set(v, fr) { g.gain.setTargetAtTime(v, c.currentTime, .15); if (fr) f.frequency.setTargetAtTime(fr, c.currentTime, .15); } };
    }
    const pg = c.createGain(), lp = c.createBiquadFilter(); pg.gain.value = .05; lp.type = 'lowpass'; lp.frequency.value = 520; pg.connect(lp).connect(out);
    chord.forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.value = .5; l.frequency.value = .05 + i * .023; lg.gain.value = .45; l.connect(lg).connect(g.gain); o.connect(g).connect(pg); o.start(); l.start(); nodes.push(o, l); });
    A.stopBed = () => { out.gain.setTargetAtTime(0, c.currentTime, .4); const n = nodes.splice(0); setTimeout(() => n.forEach(x => { try { x.stop(); } catch { } }), 2500); A.stopBed = null; };
    return h;
  }

  return {
    T, clamp, lerp, smooth, damp, dampAng, angDiff, rng, noise, fbm, tex, u, glsl, mat, Builder, cast, rockGeo, scatter, forest, Field, Colliders, Particles, drift, glow, beacon, flame, flames, discard,
    view, grade, rig, still, init, resize, render, moveCam, sun, sky, input, initInput, readInput, A, audioStart, mute, tone, hiss, bed,
    get R() { return R; }, get cam() { return cam; }, playing: false
  };
})();
