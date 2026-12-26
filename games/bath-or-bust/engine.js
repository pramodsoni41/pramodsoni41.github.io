// Renderer. While things move it draws one quick frame at a time. When the table is still it keeps
// re-drawing with the lamp, sky and lens nudged slightly, and averages the results like a long exposure.
import * as THREE from 'three';

const STILL = 72, ndc = new THREE.Vector3();
export function createEngine(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 90);
  scene.environment = room(renderer); scene.background = scene.environment; scene.backgroundBlurriness = .45; scene.backgroundIntensity = .5;
  scene.environmentIntensity = .5;

  const lamp = (color, power, size, blur) => {
    const l = new THREE.DirectionalLight(color, power), c = l.shadow.camera;
    l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.radius = blur; l.shadow.bias = -.0004; l.shadow.normalBias = .018;
    c.left = c.bottom = -7.5; c.right = c.top = 7.5; c.near = 1; c.far = 40; scene.add(l, l.target); return l;
  };
  const big = renderer.capabilities.maxTextureSize >= 8192;
  const key = lamp('#ffe9cf', 3.4, big ? 2048 : 1024, 3.5), sky = lamp('#dbe8ff', 1.5, 1024, 7);
  const KEY = (sky.shadow.normalBias = .05, sky.shadow.bias = -.0012, 0) || new THREE.Vector3(-8.5, 12, -6.5), kx = new THREE.Vector3(6.5, 0, -8.5).normalize(), ky = new THREE.Vector3().crossVectors(kx, KEY).normalize();

  const half = { type: THREE.HalfFloatType, depthBuffer: false };
  const shot = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), sum = new THREE.WebGLRenderTarget(4, 4, half);
  const glow = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, half));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), eye = new THREE.Camera(); quad.frustumCulled = false; flat.add(quad);
  const pass = (frag, uniforms, extra) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + frag, ...extra });
  const add = pass('uniform sampler2D t;uniform float a;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(24.)),a);}', { t: { value: shot.texture }, a: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const blur = pass('uniform sampler2D t;uniform vec2 d;uniform float cut;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float f=float(i),g=exp(-f*f/14.);vec3 c=texture2D(t,u+d*f).rgb;s+=g*(cut>0.?max(min(c,vec3(9.))-cut,0.):c);w+=g;}gl_FragColor=vec4(s/w,1.);}', { t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } });
  const film = pass(`uniform sampler2D t,b;uniform float asp;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
    void main(){vec3 c=texture2D(t,u).rgb+texture2D(b,u).rgb*.16;vec2 p=(u-.5)*vec2(min(asp,1.2),1.);c*=1.-.45*smoothstep(.25,1.05,length(p)*1.25);
    float l=dot(c,vec3(.21,.72,.07));c=max(mix(vec3(l),c,1.12),0.);c=aces(c*1.28);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)/90.,1.);}`, { t: { value: sum.texture }, b: { value: glow[0].texture }, asp: { value: 1 } });
  const draw = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, eye); };

  let W = 1, H = 1, scale = 1, count = 0, slow = 0, quick = 0;
  const E = { renderer, scene, camera, shift: 0, focus: 20, get count() { return count; } };
  E.resize = (w, h) => {
    W = w; H = h;
    const r = Math.min(devicePixelRatio || 1, 2) * scale, pw = Math.max(4, Math.round(w * r)), ph = Math.max(4, Math.round(h * r));
    renderer.setPixelRatio(1); renderer.setSize(pw, ph, false);
    shot.setSize(pw, ph); sum.setSize(pw, ph); glow.forEach(g => g.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2)));
    camera.aspect = w / h; film.uniforms.asp.value = w / h; count = 0;
  };
  E.lens = (jx = 0, jy = 0, lx = 0, ly = 0) => {
    camera.updateProjectionMatrix();
    const e = camera.projectionMatrix.elements;
    e[8] += jx - e[0] * lx / E.focus; e[9] += -E.shift + jy - e[5] * ly / E.focus;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  const right = new THREE.Vector3(), up = new THREE.Vector3(), home = new THREE.Vector3();
  E.render = busy => {
    if (busy) count = 0; else if (count >= STILL) return false;
    const n = count, f = (n * .7548776662 + .5) % 1, g = (n * .5698402910 + .5) % 1, f2 = (n * .8191725134 + .5) % 1, g2 = (n * .6710436067 + .5) % 1;
    home.copy(camera.position);
    if (n) {
      const a = f * 6.2832, r = Math.sqrt(g) * E.focus * .0085, lx = Math.cos(a) * r, ly = Math.sin(a) * r;
      camera.updateMatrixWorld(); right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.position.addScaledVector(right, lx).addScaledVector(up, ly);
      E.lens((f2 - .5) * 2 / shot.width, (g2 - .5) * 2 / shot.height, lx, ly);
      const b = g2 * 6.2832, k = Math.sqrt(f2) * 1.5;
      key.position.copy(KEY).addScaledVector(kx, Math.cos(b) * k).addScaledVector(ky, Math.sin(b) * k); key.shadow.radius = 1.5;
      const c = f * 6.2832, s = Math.sqrt(g) * .92; sky.position.set(Math.cos(c) * s, Math.sqrt(1 - s * s), Math.sin(c) * s).multiplyScalar(18); sky.shadow.radius = 3; sky.intensity = 1.5;
    } else { E.lens(); key.position.copy(KEY); key.shadow.radius = 3.5; sky.position.set(3, 17, 5); sky.shadow.radius = 7; sky.intensity = 1.05; }
    renderer.setRenderTarget(shot); renderer.render(scene, camera);
    camera.position.copy(home); camera.updateMatrixWorld(); if (n) E.lens();
    renderer.autoClear = false;
    add.uniforms.a.value = 1 / (n + 1); draw(add, sum);
    const bu = blur.uniforms, px = 1 / glow[0].width, py = 1 / glow[0].height;
    bu.t.value = sum.texture; bu.d.value.set(px * 1.3, 0); bu.cut.value = 1.15; draw(blur, glow[1]);
    bu.t.value = glow[1].texture; bu.d.value.set(0, py * 1.3); bu.cut.value = 0; draw(blur, glow[0]);
    draw(film, null); renderer.autoClear = true;
    count++;
    return true;
  };
  // Drop resolution on slow devices so movement stays smooth
  E.pace = ms => {
    if (ms > 200) return;
    slow = ms > 34 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 30 && scale > .5) { scale *= .8; slow = 0; E.resize(W, H); }
  };
  E.project = (v, out) => out.copy(v).project(camera);
  E.pick = (x, y, list) => {
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), camera);
    return r.intersectObjects(list, true)[0]?.object;
  };
  return E;
}

// The room the glossy things reflect: tall paned window, warm lamp, pale ceiling
function room(renderer) {
  const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1);
  const put = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); };
  put('#8a7a68', .55, 0, 5, 0, 26, 18, 26);
  put('#fff4e6', .95, 0, 13.4, 0, 25, .4, 25);
  put('#6a4426', .5, 0, -3.6, 0, 25, .4, 25);
  for (const i of [0, 1, 2]) for (const j of [0, 1]) put('#f3f8ff', 15, -8.5 + i * 3.1, 5.2 + j * 3.6, -12.6, 2.7, 3.2, .2);
  for (const i of [0, 1]) for (const j of [0, 1]) put('#ffe9cf', 9, -12.6, 5 + j * 3.4, -5 + i * 3.4, .2, 3, 3);
  put('#ffbf7a', 9, 9.5, 5.5, -8, 1.7, 2, 1.7);
  put('#e9f1ff', 1.7, 11.8, 7, 5, .2, 8, 9);
  put('#fff1de', 1.5, 0, 9, 12.6, 14, 5, .2);
  put('#17565b', .8, 5, 3, -12.7, 9, 12, .1);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, .1, 100).texture;
  p.dispose(); return t;
}
