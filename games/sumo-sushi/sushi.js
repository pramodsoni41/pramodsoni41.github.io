// The wrestlers, the ring and everything on the table, all built from code.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, phys, mesh, group, len, smin, ell, sculpt, taper, lathe, paint, woodMaterial } from './kit.js';

const smax = (a, b, k) => -smin(-a, -b, k);
const rbox = (x, y, z, a, b, c, r) => { const X = Math.abs(x) - a + r, Y = Math.abs(y) - b + r, Z = Math.abs(z) - c + r; return len(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r; };
const M = {
  rice: phys({ color: '#fffaf0', roughness: .34, clearcoat: .5, clearcoatRoughness: .25, emissive: '#fff3dc', emissiveIntensity: .13 }),
  nori: phys({ color: '#10170f', roughness: .55, clearcoat: .35, clearcoatRoughness: .45 }),
  hair: phys({ color: '#0a0908', roughness: .3, clearcoat: .8, clearcoatRoughness: .2 }),
  ink: phys({ color: '#0b0a0c', roughness: .15, clearcoat: 1 }),
  eye: phys({ color: '#fdfbf5', roughness: .15, clearcoat: 1 }),
  blush: phys({ color: '#f2877a', roughness: .6 }),
  white: phys({ color: '#f3efe6', roughness: .22, clearcoat: 1, clearcoatRoughness: .08, side: THREE.DoubleSide }),
  lacquer: phys({ color: '#0d0808', roughness: .2, clearcoat: 1, clearcoatRoughness: .04 }),
  red: phys({ color: '#b3180f', roughness: .22, clearcoat: 1, clearcoatRoughness: .05 }),
  wasabi: phys({ color: '#7fb53a', roughness: .62, clearcoat: .15 }),
  soy: phys({ color: '#1c0803', roughness: .03, clearcoat: 1 })
};
export const TEAM = ['#d3202a', '#1f6fd6'];
const belts = TEAM.map(c => phys({ color: c, roughness: .55, sheen: 1, sheenRoughness: .35, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#fff'), .5) }));

/* ---------- Fish and egg patterns ---------- */
function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; return t;
}
const salmonSkin = () => picture(512, 256, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4712f'); g.addColorStop(.5, '#fb8a44'); g.addColorStop(1, '#ee6427'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.lineCap = 'round'; x.filter = 'blur(1.4px)';
  for (let i = -3; i < 13; i++) for (const [lw, a] of [[13, .25], [6, .75]]) { x.lineWidth = lw; x.strokeStyle = `rgba(255,222,190,${a})`; x.beginPath(); x.moveTo(i * 46, -10); x.quadraticCurveTo(i * 46 + 74, h / 2, i * 46 + 8, h + 10); x.stroke(); }
});
const eggSkin = () => picture(256, 256, (x, w, h) => {
  x.fillStyle = '#f6c437'; x.fillRect(0, 0, w, h); x.filter = 'blur(2px)';
  for (let i = 0; i < 9; i++) { x.strokeStyle = `rgba(178,104,20,${.25 + i % 3 * .12})`; x.lineWidth = 3; x.beginPath(); for (let k = 0; k <= w; k += 8) x.lineTo(k, i * 30 + 8 + Math.sin(k * .03 + i) * 4); x.stroke(); }
});
const planar = (g, sx, sz, vertical) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) * sx + .5, (vertical ? p.getY(i) : p.getZ(i)) * sz + .5); return g; };

/* ---------- Rice: a solid core covered in several hundred separate grains ---------- */
const grain = new THREE.CapsuleGeometry(.03, .07, 2, 6);
function grains(f, cy, n) {
  const list = [], up = V(0, 1, 0), N = V(), T = V(), q = new THREE.Quaternion(), s = V(), P = V();
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963, d = [Math.cos(a) * r, y, Math.sin(a) * r]; let t = 0;
    for (let k = 0; k < 40; k++) t -= f(d[0] * t, cy + d[1] * t, d[2] * t) * .8;
    P.set(d[0] * t, cy + d[1] * t, d[2] * t); const e = .01;
    N.set(f(P.x + e, P.y, P.z) - f(P.x - e, P.y, P.z), f(P.x, P.y + e, P.z) - f(P.x, P.y - e, P.z), f(P.x, P.y, P.z + e) - f(P.x, P.y, P.z - e)).normalize();
    const h = k => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    T.set(h(1) - .5, h(2) - .5, h(3) - .5).cross(N).normalize().addScaledVector(N, (h(4) - .5) * .5).normalize();
    q.setFromUnitVectors(up, T); s.setScalar(.85 + h(5) * .35);
    list.push(new THREE.Matrix4().compose(P.addScaledVector(N, -.012 + h(6) * .012), q, s));
  }
  return list;
}
const front = (f, x, y) => { let z = .9; for (let i = 0; i < 40; i++) z -= Math.max(0, f(x, y, z)) * .9; return z; };

/* ---------- The four kinds of wrestler ---------- */
export const KINDS = [
  { name: 'Salmon', trait: 'All-rounder', r: .5, m: 1 },
  { name: 'Egg', trait: 'Sturdy', r: .5, m: 1.25 },
  { name: 'Maki', trait: 'Light, fast', r: .43, m: .72 },
  { name: 'Onigiri', trait: 'Heavy, slow', r: .5, m: 1.65 }
];
const nigiri = (x, y, z) => rbox(x, y - .27, z, .53, .25, .35, .2);
const roll = (x, y, z) => { const a = len(x, z) - .4 + .05, b = Math.abs(y - .33) - .33 + .05; return len(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - .05; };
const tri = (x, y, z) => { const s = .866, Y = y - .4; let d = smax(-Y - .37, s * Math.abs(x) + .5 * Y - .33, .28); return smax(d, Math.abs(z) - .25, .16); };
let parts;
function forge() {
  if (parts) return parts;
  const belt = (f, y, h) => { const z = front(f, 0, y); return sculpt((a, b, c) => {
    const band = smax(Math.abs(f(a, b, c) - .025) - .032, Math.abs(b - y) - h, .02);
    const flap = rbox(a, b - y + .06, c - z - .05, .1, .1, .03, .025), knot = ell(a, b - y, c + z + .04, .12, .08, .07);
    return Math.min(smin(band, knot, .03), flap);
  }, [-.66, y - .22, -.56], [.66, y + .16, .56], .02); };
  const make = (f, cy, n, y, h) => ({ f, core: sculpt((a, b, c) => f(a, b, c) + .025, [-.6, -.05, -.45], [.6, .95, .45], .035), rice: grains(f, cy, n), belt: belt(f, y, h) });
  const A = make(nigiri, .27, 470, .15, .075), C = make(roll, .33, 10, .15, .07), D = make(tri, .36, 470, .16, .075);
  const sal = planar(sculpt((x, y, z) => {
    const s = Math.abs(rbox(x, y - .28, z, .57, .26, .35, .2) - .055) - .042;
    return smax(s, .37 - .22 * Math.max(0, Math.abs(x) - .3) * 2 - y + .02 * Math.sin(x * 9), .05);
  }, [-.72, .12, -.5], [.72, .68, .5], .021), .8, 1.1);
  const eggF = (x, y, z) => rbox(x, y - .6 + x * x * .12, z, .6, .095, .36, .06);
  const egg = planar(sculpt(eggF, [-.66, .4, -.42], [.66, .74, .42], .022), .8, 3.2, true);
  const wrap = sculpt((x, y, z) => smax(Math.abs(smin(nigiri(x, y, z), eggF(x, y, z), .06) - .014) - .02, Math.abs(x + .3) - .075, .012), [-.42, -.04, -.46], [-.18, .78, .46], .018);
  const nori = sculpt((x, y, z) => smax(Math.abs(roll(x, y, z) - .012) - .024, Math.abs(y - .33) - .325, .014), [-.5, -.04, -.5], [.5, .7, .5], .021);
  // Rice on the cut face of the maki
  const top = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 150; i++) { const r = .15 + .225 * Math.sqrt((i + .5) / 150), a = i * 2.399963; e.set(1.5708 + Math.sin(i * 7) * .3, i * 1.7, 0, 'YXZ'); q.setFromEuler(e); top.push(new THREE.Matrix4().compose(V(Math.cos(a) * r, .635 + Math.sin(i * 3.3) * .012, Math.sin(a) * r), q, V(1, 1, 1))); }
  C.rice = top;
  return parts = { A, C, D, sal, egg, wrap, nori, salM: phys({ map: salmonSkin(), roughness: .26, clearcoat: 1, clearcoatRoughness: .12 }), eggM: phys({ map: eggSkin(), roughness: .42, clearcoat: .5, clearcoatRoughness: .25 }) };
}
export function makeSushi(kind, team) {
  const P = forge(), S = [P.A, P.A, P.C, P.D][kind], g = group(mesh(S.core, M.rice), mesh(S.belt, belts[team]));
  const rice = new THREE.InstancedMesh(grain, M.rice, S.rice.length); S.rice.forEach((m, i) => rice.setMatrixAt(i, m)); rice.castShadow = rice.receiveShadow = true; g.add(rice);
  if (kind === 0) g.add(mesh(P.sal, P.salM));
  if (kind === 1) g.add(mesh(P.egg, P.eggM), mesh(P.wrap, M.nori));
  if (kind === 2) {
    g.add(mesh(P.nori, M.nori));
    const bits = [['#f3702f', -.05, .04, .3], ['#8fc04a', .07, .05, 1], ['#f6c437', .0, -.075, .1], ['#e9486a', -.09, -.05, .8]];
    for (const [c, x, z, a] of bits) { const b = mesh(new RoundedBoxGeometry(.13, .2, .11, 3, .025), phys({ color: c, roughness: .3, clearcoat: .7 }), x, .57, z); b.rotation.y = a; g.add(b); }
  }
  // Face
  const ey = [.37, .37, .42, .47][kind], ex = [.12, .12, .115, .105][kind], face = group(), dark = kind === 2;
  for (const s of [1, -1]) {
    const z = front(S.f, s * ex, ey) + (dark ? .03 : .012);
    const w = mesh(new THREE.SphereGeometry(.066, 24, 16), M.eye, s * ex, ey, z), p = mesh(new THREE.SphereGeometry(.038, 20, 14), M.ink, s * (ex - .012), ey - .004, z + .03);
    w.scale.set(1, 1.1, .5); p.scale.z = .5;
    const b = mesh(new RoundedBoxGeometry(.13, .032, .03, 3, .014), dark ? M.eye : M.hair, s * ex, ey + .085, z + .03); b.rotation.z = s * [.38, -.18, .5, .25][kind]; b.userData.brow = s;
    const c = mesh(new THREE.SphereGeometry(.035, 16, 10), M.blush, s * (ex + .1), ey - .075, front(S.f, s * (ex + .1), ey - .075) + (dark ? .03 : .015)); c.scale.set(1.2, .8, .3);
    face.add(w, p, b, c);
  }
  const mz = front(S.f, 0, ey - .09) + (dark ? .05 : .03), k = [.02, -.02, .025, 0][kind];
  face.add(mesh(taper([[-.045, ey - .1 - k, mz], [0, ey - .1 + k, mz + .006], [.045, ey - .1 - k, mz]], .011, .011), dark ? M.eye : M.ink)); g.add(face);
  // Topknot
  const ty = [.615, .69, .68, .8][kind], knot = group(mesh(new THREE.SphereGeometry(.13, 28, 14, 0, 6.3, 0, 1.57).scale(1, .38, 1), M.hair), mesh(taper([[0, .02, -.07], [0, .11, -.05], [0, .12, .03], [0, .07, .08]], .042, .05), M.hair), mesh(new THREE.TorusGeometry(.044, .014, 10, 24), M.eye, 0, .115, -.01));
  knot.position.set(0, ty, kind === 2 ? -.02 : 0); knot.scale.setScalar(kind === 3 ? 1.1 : 1.35); g.add(knot);
  const o = group(g); o.userData.body = g; return o;
}

/* ---------- The ring ---------- */
export const R = 4.1;
export function makeRing(renderer) {
  const g = new THREE.CircleGeometry(R, 128).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 6 + .2, p.getZ(i) / 6 + .31);
  const wood = woodMaterial(renderer, 2048, '#c79a64', '#f1d7a8', 6, 1.02, .5, { clearcoat: .55, clearcoatRoughness: .2 });
  const side = mesh(lathe([[R, 0], [R + .07, -.015], [R + .1, -.06], [R + .1, -.2], [R + .05, -.26], [R - .3, -.28], [R - .55, -.42], [R - .5, -.56], [R - .42, -.6]], 0, 128), M.lacquer);
  const line = (r0, r1, m, y) => { const o = mesh(new THREE.RingGeometry(r0, r1, 128).rotateX(-Math.PI / 2), m, 0, y); o.castShadow = false; return o; };
  const ink = phys({ color: '#a81d14', roughness: .5, clearcoat: .5, clearcoatRoughness: .2 }), o = group(mesh(g, wood), side, line(3.42, 3.56, ink, .004), line(3.64, 3.67, ink, .004));
  const band = mesh(new THREE.TorusGeometry(R + .1, .022, 10, 128).rotateX(1.5708), phys({ color: '#e0a83e', metalness: 1, roughness: .22 }), 0, -.13); o.add(band);
  for (const z of [.42, -.42]) { const b = mesh(new RoundedBoxGeometry(1.3, .012, .1, 2, .005), M.eye, 0, .004, z); o.add(b); }
  return o;
}
export function makeCloth(renderer) {
  const body = `
  float waves(vec2 p){float n=floor(p.y/.5),v=0.;bool got=false;
    for(int i=-2;i<=1;i++){if(got)break;float r=n+float(i),cx=mod(r,2.);vec2 d=vec2(mod(p.x-cx+1.,2.)-1.,p.y-r*.5);float l=length(d);if(l<1.&&d.y>-.001){got=true;v=smoothstep(.05,.0,abs(l-.96))+smoothstep(.045,.0,abs(l-.72))+smoothstep(.045,.0,abs(l-.48))+smoothstep(.05,.0,abs(l-.22));}}
    return clamp(v,0.,1.);}
  vec2 thread(vec2 p){return vec2(.5+.5*sin(p.x*6.2832),.5+.5*sin(p.y*6.2832));}`;
  const paintIt = main => paint(renderer, 2048, body + main, {}, THREE.RepeatWrapping);
  const map = paintIt('void main(){vec2 p=u*8.+(vec2(ns(u*40.),ns(u*40.+9.))-.5)*.03;float w=waves(p);vec2 t=thread(u*340.);float f=.5+.25*sin(u.x*6.2832)*sin(u.y*6.2832+1.)+.2*sin(u.x*18.85+2.*sin(u.y*12.566));vec3 c=mix(vec3(.010,.028,.105),vec3(.022,.058,.18),f);c=mix(c,vec3(.34,.42,.52),w*(.5+.5*f)*.62);c*=.78+.3*t.x*t.y+.12*ns(u*vec2(340.,20.));gl_FragColor=vec4(c,1.);}');
  const bump = paintIt('void main(){vec2 t=thread(u*340.);gl_FragColor=vec4(vec3(t.x*t.y*.5),1.);}');
  const g = new THREE.CircleGeometry(24, 64).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 9 + .5, -p.getZ(i) / 9 + .5);
  const o = mesh(g, phys({ map, bumpMap: bump, bumpScale: 1.2, roughness: .88, sheen: .5, sheenRoughness: .6, sheenColor: new THREE.Color('#5b78c0') }), 0, -.6); o.castShadow = false; return o;
}
export function makeSoy() {
  const s = new THREE.Shape(), n = 64; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, r = .82 + .1 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const o = mesh(new THREE.ExtrudeGeometry(s, { depth: .001, bevelSize: .03, bevelThickness: .018, bevelSegments: 5, curveSegments: 4 }).rotateX(-Math.PI / 2), M.soy); o.castShadow = false; return o;
}
let dab; export function makeWasabi() {
  dab ??= sculpt((x, y, z) => { const n = .022 * Math.sin(x * 21 + y * 9) * Math.sin(z * 19 - y * 13) + .012 * Math.sin(x * 47 + z * 31); return smax(smin(ell(x, y - .05, z, .27, .15, .25), ell(x + .03, y - .17, z, .15, .13, .14), .1) + n, .005 - y, .03); }, [-.34, -.03, -.34], [.34, .38, .34], .022);
  return group(mesh(dab, M.wasabi));
}
export function makeChopsticks() {
  const one = s => { const o = group(mesh(taper([[0, 0, 0], [0, 4, 0], [0, 9, 0]], .05, .13), M.lacquer), mesh(new THREE.CylinderGeometry(.106, .098, .9, 24), M.red, 0, 5.6), mesh(new THREE.CylinderGeometry(.092, .09, .06, 24), phys({ color: '#e0a83e', metalness: 1, roughness: .2 }), 0, 5.1)); o.position.x = s * .7; o.rotation.z = -s * .07; o.userData.s = s; return o; };
  const g = group(one(1), one(-1)); g.rotation.set(-.42, .5, 0, 'YXZ'); g.visible = false; return group(g);
}
export function makeClutter() {
  const glaze = phys({ color: '#2f6f63', roughness: .28, clearcoat: 1, clearcoatRoughness: .1, side: THREE.DoubleSide });
  const cup = group(mesh(lathe([[0, 0], [.4, 0], [.46, .05], [.56, .4], [.6, .95], [.6, 1.12], [.57, 1.13], [.555, .95], [.5, .4], [.4, .12], [0, .1]], 80), glaze), mesh(new THREE.CircleGeometry(.558, 48).rotateX(-1.5708), phys({ color: '#8f9a2c', roughness: .05, clearcoat: 1, transparent: true, opacity: .9 }), 0, .95)); cup.position.set(5.9, -.6, -2.9);
  const dish = group(mesh(lathe([[0, .05], [.7, .06], [.86, .16], [.95, .3], [.99, .3], [.9, .12], [.72, 0], [0, 0]], 70), M.white), mesh(new THREE.CircleGeometry(.86, 48).rotateX(-1.5708), M.soy, 0, .17)); dish.position.set(-5.9, -.6, -2.2); dish.scale.setScalar(1.1);
  const pot = group(mesh(lathe([[0, 0], [.42, 0], [.47, .06], [.46, .5], [.3, .85], [.2, 1.02], [.2, 1.12], [0, 1.12]], 80), phys({ color: '#2a0d05', roughness: .04, clearcoat: 1 })), mesh(lathe([[0, .3], [.2, .3], [.235, .27], [.24, .04], [.225, 0], [0, 0]], 0), M.red, 0, 1.08), mesh(taper([[.12, 1.3, 0], [.26, 1.36, 0], [.36, 1.33, 0]], .05, .035), M.red)); pot.position.set(-5.2, -.6, -4.4); pot.scale.setScalar(1.15); pot.rotation.y = .6;
  const label = mesh(new THREE.CylinderGeometry(.472, .478, .3, 48, 1, true, .4, 2.3), M.white, 0, .3); pot.add(label);
  return group(cup, dish, pot);
}
