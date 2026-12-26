// Shared modelling tools: sculpting from distance fields, tubes, painted textures, wood.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const phys = o => new THREE.MeshPhysicalMaterial(o);
const mesh = (g, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
};
const group = (...a) => { const g = new THREE.Group(); if (a.length) g.add(...a); return g; };

/* ---------- Sculpting: distance fields turned into smooth meshes ---------- */
const len = Math.hypot;
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const ell = (x, y, z, a, b, c) => {
  const k0 = len(x / a, y / b, z / c), k1 = len(x / a / a, y / b / b, z / c / c);
  return k1 ? k0 * (k0 - 1) / k1 : -Math.min(a, b, c);
};
const cone = (x, y, z, p, q, r0, r1) => {
  const bx = q[0] - p[0], by = q[1] - p[1], bz = q[2] - p[2], ax = x - p[0], ay = y - p[1], az = z - p[2];
  const t = Math.min(1, Math.max(0, (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz)));
  return len(ax - bx * t, ay - by * t, az - bz * t) - (r0 + (r1 - r0) * t);
};

function sculpt(f, lo, hi, h) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), st = [1, n[0], n[0] * n[1]];
  const val = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(val.length).fill(-1);
  const P = [], N = [], I = [];
  let i = 0;
  for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++)
    val[i++] = f(lo[0] + x * h, lo[1] + y * h, lo[2] + z * h);
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    const o = x + y * st[1] + z * st[2], s = [0, 0, 0];
    let c = 0;
    for (let k = 0; k < 8; k++) for (let a = 0; a < 3; a++) {
      if (k >> a & 1) continue;
      const p = o + (k & 1) + (k >> 1 & 1) * st[1] + (k >> 2) * st[2], v0 = val[p], v1 = val[p + st[a]];
      if (v0 < 0 === v1 < 0) continue;
      const t = v0 / (v0 - v1);
      for (let b = 0; b < 3; b++) s[b] += (k >> b & 1) + (a === b ? t : 0);
      c++;
    }
    if (!c) continue;
    const p = [x, y, z].map((v, b) => lo[b] + (v + s[b] / c) * h), e = h * .4;
    const g = [0, 1, 2].map(b => { const q = [...p], r = [...p]; q[b] += e; r[b] -= e; return f(...q) - f(...r); });
    const l = len(...g) || 1, d = f(...p);
    id[o] = P.length / 3;
    for (let b = 0; b < 3; b++) { g[b] /= l; P.push(p[b] - g[b] * Math.max(-h, Math.min(h, d)) * .8); N.push(g[b]); }
  }
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const o = x + y * st[1] + z * st[2];
    for (let a = 0; a < 3; a++) {
      const v0 = val[o] < 0;
      if (v0 === val[o + st[a]] < 0) continue;
      const b = st[(a + 1) % 3], c = st[(a + 2) % 3], q = [id[o - b - c], id[o - c], id[o], id[o - b]];
      if (!v0) q.reverse();
      I.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
  g.setIndex(I);
  return g;
}

/* A tube along points whose thickness goes from r0 to r1 */
function taper(pts, r0, r1, flat = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), S = 24, R = 12, g = new THREE.TubeGeometry(c, S, 1, R);
  const p = g.attributes.position, v = V(), m = V();
  for (let i = 0; i <= S; i++) {
    c.getPointAt(i / S, m);
    for (let j = 0; j <= R; j++) {
      const k = i * (R + 1) + j, r = r0 + (r1 - r0) * i / S;
      v.fromBufferAttribute(p, k).sub(m).multiplyScalar(r); v.y *= flat;
      p.setXYZ(k, m.x + v.x, m.y + v.y, m.z + v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
const lathe = (pts, smooth = 60, seg = 64) =>
  new THREE.LatheGeometry(smooth ? new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(smooth) : pts.map(p => new THREE.Vector2(...p)), seg);

/* ---------- Textures painted on the graphics card ---------- */
const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+17.1;a*=.5;}return s;}`;
function paint(renderer, size, body, uniforms = {}, wrap = THREE.MirroredRepeatWrapping) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, wrapS: wrap, wrapT: wrap, anisotropy: 8 });
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0,1);}', fragmentShader: `varying vec2 u;${NOISE}\n${body}` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene();
  s.add(q);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  m.dispose(); q.geometry.dispose();
  return rt.texture;
}
const WOOD = `uniform vec3 dark,light;uniform float units,plank;
vec4 wood(vec2 v){
  vec2 p=v*units;float row=floor(p.y/plank),fy=fract(p.y/plank);
  float off=h1(vec2(row,3.7))*40.,L=8.5,jx=(p.x+off)/L,id=h1(vec2(floor(jx),row+.5));
  vec2 q=vec2(p.x+off,p.y+id*31.);
  float w=fbm(vec2(q.x*.33,q.y*1.3));
  float ring=.5+.5*sin(q.y*9.+w*26.);ring=pow(ring,1.6);
  float fine=fbm(vec2(q.x*2.4,q.y*70.));
  float pore=smoothstep(.62,.9,ns(vec2(q.x*7.,q.y*120.)))*smoothstep(.3,.7,ns(q*vec2(1.2,9.)));
  float t=clamp(.2+.42*ring+.55*(fine-.3)+.35*(id-.5),0.,1.);
  vec3 c=mix(dark,light,t)*(1.-.42*pore)*(.92+.16*ns(q*.7));
  float gap=min(min(fy,1.-fy)*plank,min(fract(jx),1.-fract(jx))*L);
  float g=plank>50.?1.:smoothstep(.004,.022,gap);
  c*=mix(.22,1.,g);
  return vec4(c,(.55+.25*fine-.5*pore)*g);
}`;
function woodMaterial(renderer, size, dark, light, units, plank, rough, extra) {
  const u = () => ({ dark: { value: new THREE.Color(dark) }, light: { value: new THREE.Color(light) }, units: { value: units }, plank: { value: plank } });
  const map = paint(renderer, size, WOOD + 'void main(){gl_FragColor=vec4(wood(u).rgb,1.);}', u());
  const aux = paint(renderer, size, WOOD + 'void main(){vec4 w=wood(u);float s=fbm(u*units*.8);gl_FragColor=vec4(w.a,clamp(1.15-.5*w.a+.35*(s-.5),0.,1.),0.,1.);}', u());
  return phys({ map, bumpMap: aux, bumpScale: 1.1, roughnessMap: aux, roughness: rough, ...extra });
}

export { V, phys, mesh, group, len, smin, ell, cone, sculpt, taper, lathe, paint, woodMaterial };
