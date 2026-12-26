// Every object on the table is built here from code: no downloaded models or photos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
function paint(renderer, size, body, uniforms = {}) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 8 });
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

/* ---------- Shared materials ---------- */
export const mat = {
  gold: phys({ color: '#e8b04a', metalness: 1, roughness: .2 }),
  chrome: phys({ color: '#dfe3e6', metalness: 1, roughness: .09 }),
  steel: phys({ color: '#9aa3aa', metalness: 1, roughness: .34 }),
  black: phys({ color: '#0b0b0d', roughness: .16, clearcoat: 1, clearcoatRoughness: .05 }),
  white: phys({ color: '#f6f3ec', roughness: .2, clearcoat: 1, clearcoatRoughness: .06 }),
  beak: phys({ color: '#f26a12', roughness: .34, clearcoat: .7, clearcoatRoughness: .18 }),
  felt: phys({ color: '#15151a', roughness: .85, sheen: 1, sheenRoughness: .5, sheenColor: new THREE.Color('#5a5a70') }),
  cloth: phys({ color: '#f7f4ee', roughness: .8, sheen: .6, sheenColor: new THREE.Color('#ffffff') }),
  horn: phys({ color: '#ecdfc0', roughness: .4, clearcoat: .4 }),
  red: phys({ color: '#c3202c', roughness: .25, clearcoat: 1, clearcoatRoughness: .08 })
};

/* ---------- Ducks ---------- */
let duckGeo;
function duckParts() {
  if (duckGeo) return duckGeo;
  const body = sculpt((x, y, z) => {
    const w = Math.abs(z);
    let d = ell(x + .02, y - .34, z, .52, .35, .41);
    d = smin(d, ell(x - .2, y - .42, z, .32, .3, .33), .2);
    d = smin(d, cone(x, y, z, [-.36, .42, 0], [-.66, .72, 0], .17, .035), .2);
    d = smin(d, len(x - .22, y - .93, z) - .285, .13);
    d = smin(d, ell(x + .08 + (y - .4) * .3, y - .42 - (x + .08) * -.22, w - .36, .29, .17, .1), .045);
    d = smin(d, cone(x, y, w, [-.22, .47, .39], [-.42, .58, .4], .075, .02), .07);
    return -smin(-d, y - .03, .06);
  }, [-.78, -.04, -.56], [.66, 1.3, .56], .024);
  const beak = sculpt((x, y, z) => {
    const lift = (x - .45) * .28;
    const top = ell(x - .53, y - .885 - lift, z, .17, .05, .135), low = ell(x - .51, y - .815 - lift * .4, z, .13, .035, .105);
    return Math.min(smin(top, ell(x - .47, y - .92, z, .08, .07, .08), .05), low);
  }, [.3, .72, -.2], [.76, 1.04, .2], .014);
  return duckGeo = { body, beak };
}
const hats = {
  topper() {
    const h = mesh(lathe([[0, 0], [.33, .0], [.345, .02], [.33, .035], [.2, .045], [.19, .06], [.185, .2], [.2, .38], [.205, .4], [.19, .415], [0, .415]], 0), mat.felt);
    const band = mesh(new THREE.CylinderGeometry(.196, .196, .07, 48, 1, true), mat.red, 0, .1);
    const g = group(h, band); g.position.set(.19, 1.17, 0); g.rotation.set(.12, 0, .1);
    const ring = mesh(new THREE.TorusGeometry(.082, .013, 12, 40), mat.gold, .415, 1.0, .165);
    ring.rotation.y = .85;
    const chain = mesh(taper([[.4, .92, .19], [.34, .72, .3], [.22, .62, .34]], .007, .007), mat.gold);
    return group(g, ring, chain);
  },
  crown() {
    const c = new THREE.CylinderGeometry(.215, .19, .2, 60, 4, true), p = c.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > -.02) {
      const a = Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2) * 6, t = Math.abs(a - Math.round(a)) * 2;
      p.setY(i, p.getY(i) + (1 - t) * .15 * (p.getY(i) + .02) / .12 - .02);
    }
    c.computeVertexNormals();
    const gold = mat.gold.clone(); gold.side = THREE.DoubleSide;
    const g = group(mesh(c, gold), mesh(new THREE.TorusGeometry(.195, .022, 12, 48).rotateX(Math.PI / 2), mat.gold, 0, -.095));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      g.add(mesh(new THREE.SphereGeometry(.028, 20, 14), mat.white, Math.cos(a) * .22, .235, Math.sin(a) * .22));
      g.add(mesh(new THREE.SphereGeometry(.024, 16, 12), i % 2 ? mat.red : gem, Math.cos(a) * .205, -.02, Math.sin(a) * .205));
    }
    const pearls = group();
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      pearls.add(mesh(new THREE.SphereGeometry(.034, 16, 12), mat.white, .2 + x * .27, .69 - x * .05, z * .265));
    }
    g.position.set(.19, 1.27, 0); g.rotation.z = .1;
    return group(g, pearls);
  },
  chef() {
    const puff = sculpt((x, y, z) => {
      let d = len(x, y - .3, z) - .2;
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; d = smin(d, len(x - Math.cos(a) * .17, y - .3 - (i % 2) * .03, z - Math.sin(a) * .17) - .125, .05); }
      return smin(d, Math.max(len(x, z) - .17, Math.abs(y - .12) - .1), .05);
    }, [-.36, -.04, -.36], [.36, .56, .36], .022);
    const g = group(mesh(puff, mat.cloth), mesh(new THREE.CylinderGeometry(.188, .18, .12, 48), mat.cloth, 0, .05));
    g.position.set(.18, 1.14, 0); g.rotation.z = .14;
    const m = mesh(taper([[.5, .96, -.17], [.54, .945, -.08], [.545, .965, 0], [.54, .945, .08], [.5, .96, .17]], .022, .022), mat.black);
    return group(g, m);
  },
  viking() {
    const g = group(mesh(new THREE.SphereGeometry(.29, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), mat.steel), mesh(new THREE.TorusGeometry(.288, .032, 12, 56).rotateX(Math.PI / 2), mat.gold));
    const arch = mesh(new THREE.TorusGeometry(.289, .022, 10, 40, Math.PI), mat.gold); g.add(arch);
    for (const s of [1, -1]) g.add(mesh(taper([[0, .1, s * .24], [0, .13, s * .4], [0, .25, s * .5], [0, .42, s * .47]], .08, .006), mat.horn));
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(.018, 12, 8), mat.gold, Math.cos(a) * .315, .0, Math.sin(a) * .315)); }
    g.position.set(.2, 1.02, 0); g.rotation.z = .16;
    return g;
  }
};
const gem = phys({ color: '#1657c8', roughness: .05, clearcoat: 1 });
export function makeDuck(color, hat, brow) {
  const { body, beak } = duckParts(), c = new THREE.Color(color);
  const g = group(
    mesh(body, phys({ color: c, roughness: .4, clearcoat: .75, clearcoatRoughness: .16, emissive: c, emissiveIntensity: .05 })),
    mesh(beak, mat.beak));
  for (const s of [1, -1]) {
    const e = mesh(new THREE.SphereGeometry(.07, 28, 20), mat.white, .405, 1.0, s * .148); e.scale.set(.55, 1.1, .8); e.rotation.y = -s * .75;
    const p = mesh(new THREE.SphereGeometry(.044, 24, 16), mat.black, .438, .995, s * .158); p.scale.set(.6, 1.1, .85); p.rotation.y = -s * .75;
    const b = mesh(new THREE.CapsuleGeometry(.014, .085, 6, 12), mat.black, .43, 1.092 + (s < 0 ? brow[2] || 0 : 0), s * .15);
    b.rotation.set(s * (Math.PI / 2 + brow[0] * -1), 0, 0); b.rotation.order = 'YXZ'; b.rotation.y = -s * .6;
    g.add(e, p, b);
  }
  g.add(hats[hat]());
  const inner = group(g), outer = group(inner);
  g.scale.setScalar(.62);
  outer.userData.body = inner;
  return outer;
}

/* ---------- Dice: 1 on top, opposite faces add to 7 ---------- */
export const FACE = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [1, 0, 0], 5: [-1, 0, 0], 3: [0, 0, 1], 4: [0, 0, -1] };
export function makeDie(color, pip) {
  const s = .56, g = group(mesh(new RoundedBoxGeometry(s, s, s, 6, .085), phys({ color, roughness: .18, clearcoat: 1, clearcoatRoughness: .04 })));
  const at = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
  const geos = [], q = new THREE.Quaternion();
  for (const f in FACE) {
    q.setFromUnitVectors(V(0, 1, 0), V(...FACE[f]));
    for (const [a, b] of at[f]) geos.push(new THREE.SphereGeometry(f == 1 ? .066 : .05, 20, 10).scale(1, .16, 1).translate(a * .14, s / 2, b * .14).applyQuaternion(q));
  }
  g.add(mesh(mergeGeometries(geos), phys({ color: pip, roughness: .3, clearcoat: .6 })));
  return g;
}

/* ---------- Things that sit on the special tiles ---------- */
const bubble = phys({ color: '#ffffff', roughness: .04, transparent: true, opacity: .32, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.35, depthWrite: false });
export const props = {
  soap() {
    const s = mesh(new RoundedBoxGeometry(.34, .12, .22, 6, .055), phys({ color: '#f58fb0', roughness: .3, clearcoat: .8, clearcoatRoughness: .2 }), 0, .06);
    const g = group(s); g.rotation.y = .4;
    for (const [x, y, z, r] of [[.1, .15, .05, .045], [.03, .155, -.04, .03], [.16, .06, .12, .05], [-.13, .14, .02, .025], [.21, .03, .05, .03]]) { const b = mesh(new THREE.SphereGeometry(r, 24, 16), bubble, x, y, z); b.castShadow = false; g.add(b); }
    return g;
  },
  banana() {
    const y = phys({ color: '#f7c51e', roughness: .5, clearcoat: .2 }), g = group();
    for (let i = 0; i < 4; i++) {
      const p = mesh(taper([[0, .19, 0], [.07, .17, 0], [.15, .07, 0], [.22, .02, 0], [.3, .035, 0]], .042, .016, .55), y); p.rotation.y = i * 1.57 + .5; g.add(p);
    }
    g.add(mesh(taper([[0, .17, 0], [.01, .23, 0], [.03, .29, 0]], .034, .017), y), mesh(new THREE.SphereGeometry(.018, 12, 8), phys({ color: '#3a2a14', roughness: .8 }), .031, .293));
    return g;
  },
  toaster() {
    const toast = phys({ color: '#b9743a', roughness: .85 }), g = group(
      mesh(new RoundedBoxGeometry(.4, .25, .24, 8, .07), mat.chrome, 0, .15), mesh(new RoundedBoxGeometry(.42, .05, .26, 4, .02), mat.black, 0, .035),
      mesh(new RoundedBoxGeometry(.05, .03, .09, 3, .012), mat.black, .215, .17));
    for (const z of [-.05, .05]) g.add(mesh(new RoundedBoxGeometry(.3, .012, .05, 2, .005), mat.black, 0, .275, z), mesh(new RoundedBoxGeometry(.22, .2, .032, 4, .015), toast, 0, .27 + z * .4, z));
    return g;
  },
  nap() {
    const s = new THREE.SphereGeometry(1, 48, 32), p = s.attributes.position, sg = v => Math.sign(v) * Math.abs(v) ** .45;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = sg(x), Z = sg(z), e = Math.max(Math.abs(X), Math.abs(Z));
      p.setXYZ(i, X * .21, y * .085 * (1.15 - .45 * e ** 4) + .08, Z * .15);
    }
    s.computeVertexNormals();
    const g = group(mesh(s, mat.cloth)); g.rotation.y = -.3; return g;
  },
  mail() {
    const g = group(mesh(new THREE.CylinderGeometry(.11, .11, .3, 40), mat.red, 0, .19), mesh(new THREE.SphereGeometry(.125, 40, 16, 0, 6.3, 0, 1.57).scale(1, .55, 1), mat.red, 0, .345),
      mesh(new THREE.CylinderGeometry(.128, .128, .022, 40), mat.red, 0, .34), mesh(new THREE.CylinderGeometry(.122, .125, .05, 40), mat.black, 0, .025), mesh(new RoundedBoxGeometry(.13, .02, .03, 2, .006), mat.black, 0, .285, .1));
    const e = mesh(new RoundedBoxGeometry(.11, .07, .006, 2, .002), mat.cloth, .01, .3, .125); e.rotation.set(-.4, 0, .15); g.add(e);
    return g;
  },
  bread() { const g = slice(); g.scale.setScalar(.9); g.rotation.set(-.25, -.35, 0); g.position.y = .01; return group(g); },
  swap() {
    const g = group(mesh(new THREE.TorusGeometry(.125, .02, 14, 48), mat.gold), mesh(new THREE.CylinderGeometry(.122, .122, .01, 48).rotateX(1.5708), phys({ color: '#fff', metalness: 1, roughness: .02 })), mesh(taper([[0, -.13, 0], [0, -.2, 0], [0, -.29, 0]], .017, .028), mat.gold));
    g.position.y = .3; g.rotation.set(-.2, .2, 0);
    return group(g, mesh(new THREE.CylinderGeometry(.09, .1, .025, 40), mat.gold, 0, .013));
  },
  drain() {
    const g = group(mesh(new THREE.TorusGeometry(.15, .028, 14, 48).rotateX(1.5708), mat.chrome, 0, .008), mesh(new THREE.CylinderGeometry(.145, .145, .006, 40), phys({ color: '#020203', roughness: 1 }), 0, .004));
    for (const a of [0, 1.5708]) { const b = mesh(new RoundedBoxGeometry(.29, .012, .028, 2, .005), mat.chrome, 0, .013); b.rotation.y = a + .4; g.add(b); }
    return g;
  }
};
export function slice() {
  const s = new THREE.Shape(); s.moveTo(-.13, 0); s.lineTo(.13, 0); s.lineTo(.13, .15); s.bezierCurveTo(.2, .17, .19, .29, .08, .29); s.bezierCurveTo(.03, .305, -.03, .305, -.08, .29); s.bezierCurveTo(-.19, .29, -.2, .17, -.13, .15); s.lineTo(-.13, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: .035, bevelSize: .012, bevelThickness: .012, bevelSegments: 4, curveSegments: 20 });
  const inner = new THREE.ExtrudeGeometry(s, { depth: .062, bevelEnabled: false, curveSegments: 20 }).scale(.88, .88, 1).translate(0, .018, -.0135);
  return group(mesh(g, phys({ color: '#a3602a', roughness: .75 })), mesh(inner, phys({ color: '#efd2a0', roughness: .95 })));
}

/* ---------- Bathtub ---------- */
export function makeTub(renderer) {
  const X = 1.42, tub = group();
  const out = lathe([[0, .13], [.4, .14], [.62, .28], [.74, .55], [.8, .86], [.84, .93]]).scale(X, 1, 1), enamel = phys({ color: '#0f7f86', roughness: .22, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide });
  const inn = lathe([[.0, .22], [.36, .23], [.54, .35], [.65, .6], [.71, .86], [.745, .95], [.8, .985], [.865, .97], [.885, .93], [.86, .9], [.82, .905]], 80).scale(X, 1, 1);
  const wm = mat.white.clone(); wm.side = THREE.DoubleSide;
  tub.add(mesh(out, enamel), mesh(inn, wm));
  for (const x of [1, -1]) for (const z of [1, -1]) {
    tub.add(mesh(taper([[x * .62, .34, z * .5], [x * .74, .24, z * .58], [x * .74, .1, z * .6], [x * .82, .04, z * .66]], .1, .045), mat.gold), mesh(new THREE.SphereGeometry(.07, 20, 14), mat.gold, x * .82, .055, z * .66));
  }
  const rip = paint(renderer, 512, 'void main(){vec2 p=u*9.;float a=fbm(p+fbm(p*.7)*1.6);gl_FragColor=vec4(vec3(a),1.);}');
  const water = mesh(new THREE.CircleGeometry(.695, 64).rotateX(-Math.PI / 2).scale(X, 1, 1), phys({ color: '#4cc3cf', roughness: .03, transparent: true, opacity: .8, clearcoat: 1, bumpMap: rip, bumpScale: 2.2 }), 0, .8);
  water.castShadow = false; tub.add(water);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), phys({ color: '#ffffff', roughness: .18, clearcoat: 1, iridescence: .8, iridescenceIOR: 1.3, emissive: '#dff3f5', emissiveIntensity: .12 }), 190), m = new THREE.Matrix4();
  for (let i = 0; i < 190; i++) {
    const left = i < 130, a = rnd() * 6.28, k = Math.sqrt(rnd()), cx = left ? -.62 : .74, x = cx + Math.cos(a) * k * (left ? .3 : .17), lim = .66 * Math.sqrt(Math.max(0, 1 - (x / .98) ** 2)), z = Math.max(-lim, Math.min(lim, Math.sin(a) * k * (left ? .55 : .42)));
    const r = .028 + rnd() * .06; m.makeScale(r, r, r).setPosition(x, .8 + (1 - k) * (left ? .17 : .07) * rnd() + r * .3, z); foam.setMatrixAt(i, m);
  }
  foam.castShadow = foam.receiveShadow = true; tub.add(foam);
  const tap = group(mesh(taper([[0, .0, 0], [0, .42, 0], [.06, .6, 0], [.2, .62, 0], [.27, .5, 0]], .042, .042), mat.chrome), mesh(new THREE.CylinderGeometry(.075, .085, .04, 32), mat.chrome, 0, .0), mesh(new THREE.CylinderGeometry(.052, .052, .05, 28), mat.chrome, .275, .49));
  for (const s of [1, -1]) {
    const w = group(mesh(new THREE.CylinderGeometry(.028, .035, .14, 20), mat.chrome, 0, .07), mesh(new THREE.SphereGeometry(.035, 20, 14), s > 0 ? mat.red : gem, 0, .165));
    for (const a of [0, 1.57]) { const b = mesh(new THREE.CapsuleGeometry(.018, .13, 6, 12).rotateZ(1.5708), mat.chrome, 0, .14); b.rotation.y = a + .5; w.add(b); }
    w.position.set(.02, 0, s * .19); tap.add(w);
  }
  tap.position.set(-1.2, .97, 0); tub.add(tap);
  tub.userData = { water, rip };
  return tub;
}

/* ---------- Table, board and tiles ---------- */
export function makeTable(renderer) {
  const m = woodMaterial(renderer, 2048, '#7a5231', '#d9b184', 9, 1.5, .62, { clearcoat: .25, clearcoatRoughness: .35 });
  const g = new THREE.CircleGeometry(24, 72).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 9 + .13, p.getZ(i) / 9 + .06);
  const t = mesh(g, m, 0, -.44); t.castShadow = false;
  return t;
}
export function makeBoard(renderer) {
  const m = woodMaterial(renderer, 1024, '#200d06', '#6e3a1d', 5, 99, .5, { clearcoat: .8, clearcoatRoughness: .16 });
  const g = new RoundedBoxGeometry(8.0, .44, 8.0, 6, .12), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > .5 ? u.setXY(i, p.getX(i) / 5, p.getZ(i) / 5) : Math.abs(n.getX(i)) > .5 ? u.setXY(i, p.getZ(i) / 5, p.getY(i) / 5) : u.setXY(i, p.getX(i) / 5, p.getY(i) / 5);
  const b = group(mesh(g, m, 0, -.22));
  // Brass wall between the two laps, open where the path turns inward
  const w = 2.59, h = .09, bar = (x0, z0, x1, z1) => mesh(new RoundedBoxGeometry(Math.abs(x1 - x0) + .07, h, Math.abs(z1 - z0) + .07, 3, .03), mat.gold, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
  b.add(bar(-w, w, w, w), bar(w, w, w, -w), bar(-w, -w, w, -w), bar(-w, -w, -w, 1.5));
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#8d918c'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { x.fillStyle = (i + j) % 2 ? '#f1eee6' : '#17242a'; x.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const f = mesh(new RoundedBoxGeometry(3.0, .06, 3.0, 3, .02), phys({ map: t, roughness: .22, clearcoat: .6, clearcoatRoughness: .08 }), 0, .03); b.add(f);
  return b;
}
/* All 40 tiles share one mesh and one painted sheet */
export function makeTiles(spots, faces) {
  const S = 320, C = 8, R = 5, c = document.createElement('canvas'); c.width = S * C; c.height = S * R;
  const x = c.getContext('2d'), geos = [];
  x.textAlign = 'center'; x.textBaseline = 'middle';
  faces.forEach((f, i) => {
    const ox = i % C * S, oy = Math.floor(i / C) * S;
    x.save(); x.translate(ox, oy); x.beginPath(); x.rect(0, 0, S, S); x.clip(); x.fillStyle = f.bg; x.fillRect(0, 0, S, S);
    x.fillStyle = x.strokeStyle = f.ink;
    if (f.word) {
      x.lineWidth = 5; x.globalAlpha = .55; x.beginPath(); x.roundRect(24, 24, S - 48, S - 48, 26); x.stroke(); x.globalAlpha = 1;
      let z = 66; do x.font = `${z -= 2}px Shrikhand, serif`; while (x.measureText(f.word).width > 232);
      x.fillText(f.word, S / 2, 262 - z * .06);
      x.font = '58px Shrikhand, serif'; x.textAlign = 'left'; x.fillText(f.sub, 44, 78); x.textAlign = 'center';
    } else {
      x.font = '92px Shrikhand, serif'; x.globalAlpha = .8; x.fillText(i, S / 2, S / 2 + 4);
    }
    x.restore();
    const g = new RoundedBoxGeometry(.97, .12, .97, 4, .035), n = g.attributes.normal, p = g.attributes.position, u = g.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      const top = n.getY(k) > .3, a = top ? p.getX(k) / .97 + .5 : .03, b = top ? p.getZ(k) / .97 + .5 : .03;
      u.setXY(k, (ox + 3 + a * (S - 6)) / c.width, 1 - (oy + 3 + b * (S - 6)) / c.height);
    }
    // Hand-laid: each tile leans a hair differently, so each catches the window differently
    const r = k => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1) * .011;
    g.rotateX(r(1)); g.rotateZ(r(2)); g.translate(spots[i].x, .03, spots[i].z);
    geos.push(g);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return mesh(mergeGeometries(geos), phys({ map: t, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 }));
}
export function makeClutter() {
  const glaze = phys({ color: '#e9e3d5', roughness: .3, clearcoat: 1, clearcoatRoughness: .1, side: THREE.DoubleSide });
  const mug = group(mesh(lathe([[0, 0], [.42, 0], [.5, .05], [.53, .3], [.53, .95], [.52, 1.05], [.49, 1.05], [.475, .95], [.47, .3], [.4, .1], [0, .09]], 90), glaze),
    mesh(new THREE.CircleGeometry(.478, 48).rotateX(-1.5708), phys({ color: '#3a1c0c', roughness: .08, clearcoat: 1 }), 0, .86), mesh(taper([[.5, .85, 0], [.78, .86, 0], [.86, .55, 0], [.74, .28, 0], [.5, .24, 0]], .065, .055), glaze));
  mug.position.set(5.6, -.44, -2.7); mug.rotation.y = -.6; mug.scale.setScalar(1.15);
  const plate = group(mesh(lathe([[0, .05], [.6, .05], [.75, .08], [1.0, .17], [1.03, .16], [.8, .04], [.6, 0], [0, 0]], 70), mat.white));
  for (let i = 0; i < 3; i++) { const s = slice(); s.scale.setScalar(2.7); s.rotation.set(-1.5708 + .04 * i, 0, i * .8 - .5); s.position.set(-.05, .1 + i * .15, .38 - i * .08); plate.add(s); }
  plate.position.set(-5.75, -.44, -1.9);
  return group(mug, plate);
}
export { mesh, phys, paint };
