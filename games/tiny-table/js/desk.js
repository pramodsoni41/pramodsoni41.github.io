'use strict';
// The sunny desk every game sits on: the room, window light with moving leaves, wood, felt, brass, and glass marbles traced in the shader.
// Boards are built around 0, 0 with their surface at y = 0. The desk top is `ground` below that.
const Desk = (() => {
  if (!G3.ok) return { ok: false };
  const T = G3.T, r = G3.r, NB = 36, ND = 30, f = x => { const s = String(+x.toFixed(4)); return s.includes('.') ? s : s + '.'; };
  const SUN = [-.40, .64, -.66], SL = Math.hypot(...SUN), SD = SUN.map(v => v / SL), v4 = n => Array.from({ length: n }, () => new T.Vector4());
  const u = { uB: { value: v4(NB) }, uK: { value: v4(NB) }, uN: { value: 0 }, uD: { value: v4(ND) }, uDN: { value: 0 }, uT: { value: 0 }, uSun: { value: 1 }, uG: { value: 20 }, uTopR: { value: 260 }, uGob: { value: null }, uRoom: { value: null }, uFib: { value: null }, uTop: { value: null } };
  const rn = U.rng(8), lin = c => { const q = G3.col(c); return [q.r, q.g, q.b]; };

  // ---- light ---------------------------------------------------------------
  const LIGHT = `
  uniform sampler2D uGob;uniform float uT,uSun,uG;const vec3 SD=vec3(${SD.map(f)});
  // Sun through the window: panes, bars and moving leaves.
  float gobo(vec3 p){vec2 q=p.xz+vec2(160.,95.)-SD.xz*((p.y+uG)/SD.y);float a=q.x-q.y*${f(SD[0] / SD[2])},b=q.y,s=13.;
    float w=smoothstep(-330.-s,-330.+s,a)*(1.-smoothstep(500.-s,500.+s,a))*smoothstep(-420.-s,-420.+s,b)*(1.-smoothstep(360.-s,360.+s,b));w*=smoothstep(4.,4.+s*1.5,abs(a-372.))*smoothstep(4.,4.+s*1.5,abs(a+118.))*smoothstep(4.,4.+s*1.5,abs(b+92.));
    vec2 m=vec2(q.x,q.y)/620.+vec2(.52,.60)+vec2(sin(uT*.41)+.4*sin(uT*1.07+q.y*.01),cos(uT*.33)*.7+.3*sin(uT*.9+q.x*.012))*.0075;float l=texture2D(uGob,m).r*step(0.,m.x)*step(m.x,1.)*step(0.,m.y)*step(m.y,1.);return w*(1.-.72*l)*uSun;}
  `, GEMS = `
  uniform vec4 uB[${NB}],uK[${NB}];uniform int uN;
  vec3 tint(int j){return mix(vec3(.97),uK[j].rgb,.86);}
  // What reaches p: marbles colour the sun and gather it into a bright spot; solid balls just block it.
  vec3 through(vec3 p,int me){vec3 s=vec3(1.),c=vec3(0.);
    for(int j=0;j<${NB};j++){if(j>=uN)break;float R=uB[j].w;if(j==me||R<.5)continue;vec3 q=uB[j].xyz-p;float t=dot(q,SD);if(t<=0.||t>200.)continue;float d=length(q-SD*t),w=.045*t+.25;if(d>R+w)continue;float k=1.-smoothstep(R-w,R+w,d);
      if(uK[j].w>.5)s*=1.-k;else{float z=t/R,o=R*(.15+.30*abs(z-1.45)),e=d/o;s*=1.-k*(1.-.07*tint(j));c+=tint(j)*tint(j)*min(.62*R*R/(o*o),9.)*exp(-e*e)*(1.-smoothstep(4.,9.,z));}}
    return s+c;}
  vec3 near(vec3 p,vec3 n,int me){vec3 a=vec3(1.);for(int j=0;j<${NB};j++){if(j>=uN)break;float R=uB[j].w;if(j==me||R<.5)continue;vec3 c=uB[j].xyz-p;float z=dot(c,c);if(z>R*R*32.)continue;float k=clamp(max(dot(n,c),0.)*R*R/(z*sqrt(z)),0.,1.);a*=1.-k*(uK[j].w>.5?vec3(.92):vec3(.80)-.45*tint(j));}return a;}
  `;
  // Standard materials get the window light, marble shadows, and soft contact shade under discs.
  function hook(m, o = {}) {
    m.onBeforeCompile = s => {
      for (const k of ['uGob', 'uT', 'uSun', 'uG', 'uB', 'uK', 'uN', 'uD', 'uDN', 'uFib']) s.uniforms[k] = u[k]; Object.assign(s.uniforms, o.uni);
      s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;}');
      let q = s.fragmentShader.replace('#include <lights_pars_begin>', `varying vec3 vWP;${LIGHT}${o.far ? '' : GEMS}\n` + T.ShaderChunk.lights_pars_begin.replace('light.color = directionalLight.color;', `light.color = directionalLight.color*gobo(vWP)${o.far ? '' : '*through(vWP,-1)'};`));
      if (!o.far) q = q.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        {vec3 wn=inverseTransformDirection(normal,viewMatrix),oc=near(vWP,wn,-1);float da=1.;if(vWP.y<1.&&vWP.y>-3.)for(int i=0;i<${ND};i++){if(i>=uDN)break;float d=max(distance(vWP.xz,uD[i].xy)-uD[i].z,0.)/uD[i].z;if(d<1.6)da*=1.-.62*exp(-d*3.6);}oc*=da;reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc;
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect*=oc;
        #endif
        }`).replace('void main() {', `uniform vec4 uD[${ND}];uniform int uDN;uniform sampler2D uFib;void main() {`);
      if (o.felt) q = q.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 g=texture2D(uFib,vWP.xz/46.).xyz-.5,g2=texture2D(uFib,vWP.zx/19.+.37).xyz-.5;float fa=clamp(length(vViewPosition)/900.,0.,1.);vec3 wn=inverseTransformDirection(normal,viewMatrix);wn=normalize(wn+vec3(g.x+g2.x*.5,0.,g.y+g2.y*.5)*.75*(1.-fa*.7));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);diffuseColor.rgb*=1.+(g.z*.75+g2.z*.35)*(1.-fa*.5);float fz=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);diffuseColor.rgb*=1.+fz*.9;}');
      if (o.surf) q = q.replace('void main() {', o.decl + '\nvoid main() {').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 wn=inverseTransformDirection(normal,viewMatrix);' + o.surf + 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);nonPerturbedNormal=normal;}');
      s.fragmentShader = q;
    };
    m.customProgramCacheKey = () => 'desk' + !!o.far + !!o.felt + (o.key || ''); return m;
  }
  const std = (o, k) => hook(new T.MeshStandardMaterial(o), k), phy = (o, k) => hook(new T.MeshPhysicalMaterial(o), k);

  // ---- surfaces made once, in memory ----------------------------------------
  const noise = seed => { const q = U.rng(seed), N = 256, a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = q(); const s = t => t * t * (3 - 2 * t); return (x, y, px = N, py = N) => { const xi = Math.floor(x), yi = Math.floor(y), fx = s(x - xi), fy = s(y - yi), m = (v, p) => ((v % p) + p) % p, g = (i, j) => a[m(j, py) * N + m(i, px)], A = g(xi, yi), B = g(xi + 1, yi), C = g(xi, yi + 1), D = g(xi + 1, yi + 1); return A + (B - A) * fx + (C - A + (A - B - C + D) * fx) * fy; }; };
  function fibres() {
    const n = 512, h = new Float32Array(n * n), q = U.rng(4), nz = noise(9); for (let i = 0; i < 15000; i++) { let x = q() * n, y = q() * n, a = (q() - .5) * 1.5 + (q() < .3 ? 1.57 : 0); const l = 6 + q() * 20, v = .25 + q() * .5, b = (q() - .5) * .14; for (let k = 0; k < l; k++) { x += Math.cos(a); y += Math.sin(a); a += b; h[((y | 0) & 511) * n + ((x | 0) & 511)] += v * Math.sin(Math.PI * k / l); } }
    const s = new Float32Array(n * n), g = (x, y) => h[(y & 511) * n + (x & 511)]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) s[y * n + x] = (g(x, y) * 4 + (g(x - 1, y) + g(x + 1, y) + g(x, y - 1) + g(x, y + 1)) * 2 + g(x - 1, y - 1) + g(x + 1, y + 1) + g(x + 1, y - 1) + g(x - 1, y + 1)) / 16 + (nz(x / 8, y / 8, 64, 64) - .5) * .25;
    let mean = 0; for (const v of s) mean += v / s.length; const c = v => U.clamp(128 + v * 127, 0, 255), a = new Uint8Array(n * n * 4), z = (x, y) => s[(y & 511) * n + (x & 511)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; a[i * 4] = c((z(x - 1, y) - z(x + 1, y)) * .9); a[i * 4 + 1] = c((z(x, y - 1) - z(x, y + 1)) * .9); a[i * 4 + 2] = c((s[i] - mean) * .8); a[i * 4 + 3] = 255; }
    const t = new T.DataTexture(a, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
  }
  // Boards of wood as pictures, so they can also be cut up and laid as inlay.
  const WOOD = { oak: [41, [.62, .49, .36], [.24, .24, .22]], walnut: [77, [.17, .10, .06], [.42, .31, .22]], maple: [23, [.72, .55, .35], [.20, .22, .22]], cherry: [58, [.34, .15, .07], [.42, .28, .17]], ebony: [91, [.075, .055, .045], [.13, .10, .08]], ash: [12, [.60, .60, .60], [.26, .26, .26]], plane: [35, [.55, .36, .20], [.30, .26, .20]] }, woods = {};
  function woodCanvas(kind) {
    if (woods[kind]) return woods[kind]; const [seed, b, m] = WOOD[kind], w = 1024, h = 512, nz = noise(seed), c = document.createElement('canvas'); c.width = w; c.height = h; const x2 = c.getContext('2d'), im = x2.createImageData(w, h), a = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, wob = nz(x / 128, y / 64, 8, 8) * 24 + nz(x / 32, y / 32, 32, 16) * 4, v = y + wob, ring = .5 + .5 * Math.sin(v * .1963 + nz(x / 256, y / 128, 4, 4) * 5), fine = nz(x / 32, y, 32, 256), pore = Math.pow(nz(x / 16, y + 40, 64, 256), 7), fl = nz(x / 64, y / 16, 16, 32), k = .5 + ring * .2 + (fine - .5) * .3 + (fl - .5) * .22 - pore * .4; for (let j = 0; j < 3; j++) a[i + j] = U.clamp(255 * (b[j] + k * m[j]), 0, 255); a[i + 3] = 255; }
    x2.putImageData(im, 0, 0); return woods[kind] = c;
  }
  const picture = (c, o = {}) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(12, r.capabilities.getMaxAnisotropy()); if (o.tile) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / o.tile[0], 1 / o.tile[1]); if (o.turn) t.rotation = Math.PI / 2; } return t; };
  // Lacquered wood whose picture is laid in board units (for shapes cut from outlines).
  const wood = (kind, o = {}) => phy({ map: picture(woodCanvas(kind), { tile: o.tile || [330, 130], turn: o.turn }), roughness: o.rough ?? .42, clearcoat: o.coat ?? .55, clearcoatRoughness: o.cr ?? .16, color: o.color || '#ffffff', side: o.side || T.FrontSide });
  const brass = () => phy({ color: '#d9a552', metalness: 1, roughness: .24 });
  const felt = (c, o = {}) => std({ color: c, roughness: 1, ...o }, { felt: 1 });
  // Paint a board top as if from above: fn gets a canvas whose units are board units, 0, 0 in the middle.
  function top(w, h, res, fn) { const c = document.createElement('canvas'); c.width = Math.round(w * res); c.height = Math.round(h * res); const x = c.getContext('2d'); x.scale(res, res); x.translate(w / 2, h / 2); fn(x, (kind, sc = .42, turn = 0) => { const p = x.createPattern(woodCanvas(kind), 'repeat'); p.setTransform(new DOMMatrix().rotate(turn).scale(sc)); return p; }); return picture(c); }
  function leaves() { const n = 176, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), q = U.rng(12); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.lineCap = 'round'; for (let b = 0; b < 7; b++) { let px = q() * n * .5 - 8, py = -6 + b * 13, a = .25 + q() * .8; for (let k = 0; k < 13; k++) { const qx = px + Math.cos(a) * 9, qy = py + Math.sin(a) * 9; x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); for (const s of [-1, 1]) { const l = a + s * (.7 + q() * .5), d = 5 + q() * 5; for (let z = 0; z < 4; z++) { x.fillStyle = 'rgba(255,255,255,.30)'; x.beginPath(); x.ellipse(qx + Math.cos(l) * d, qy + Math.sin(l) * d, d * (.7 + z * .13), d * (.24 + z * .09), l, 0, 7); x.fill(); } } px = qx; py = qy; a += (q() - .45) * .35; } } const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.flipY = false; return t; }

  // ---- glass marbles ---------------------------------------------------------
  const VS = 'varying vec3 vP,vN,vL;varying mat3 vM;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vM=mat3(modelMatrix);vN=vM*normal;vL=position;gl_Position=projectionMatrix*viewMatrix*p;}';
  const TRACE = `${LIGHT}${GEMS}uniform samplerCube uRoom;uniform sampler2D uTop;uniform float uTopR;const vec3 SUNC=vec3(1.,.86,.66)*3.7,IVORY=vec3(.90,.86,.76),WIN=vec3(-.236,.472,-.849);
  vec3 sun(vec3 p,int me){float g=gobo(p);return g<.003?vec3(0.):through(p,me)*g;}
  vec3 sky(vec3 n){return vec3(.50,.60,.72)*.62*(.5+.5*dot(n,WIN))+vec3(.62,.52,.42)*.30*(.6-.4*n.y)+vec3(.55,.52,.48)*.16;}
  vec3 room(vec3 d,float l){return textureLod(uRoom,d,l).rgb;}
  // The board as photographed from above, used for whatever a ray meets on the way down.
  vec3 under(vec2 p,float l){vec2 q=p/uTopR*.5+.5;return textureLod(uTop,vec2(q.x,1.-q.y),l).rgb;}
  vec3 gem(int j,vec3 d,vec3 n,vec3 p){float F=.04+.96*pow(1.-max(-dot(d,n),0.),5.);vec3 rf=room(reflect(d,n),2.)*F;if(uK[j].w>.5)return uK[j].rgb*(sky(n)+SUNC*max(dot(n,SD),0.)*gobo(p)*.7)+rf;vec3 t=tint(j),q=normalize(d-n*.55),b=q.y<0.?under(p.xz,3.):room(q,2.);return b*t*t+t*SUNC*.10*max(dot(n,-SD),0.)*gobo(p)+rf;}
  vec3 trace(vec3 o,vec3 d,int me,float lod){
    float t=1e9;int k=-1;for(int i=0;i<${NB};i++){if(i>=uN)break;float R=uB[i].w;if(i==me||R<.5)continue;vec3 q=o-uB[i].xyz;float b=dot(q,d),h=b*b-dot(q,q)+R*R;if(h>0.){float s=-b-sqrt(h);if(s>.001&&s<t){t=s;k=i;}}}
    if(d.y<-.001){float s=max(-o.y/d.y,0.);if(s<t){vec2 p=o.xz+d.xz*s;float far=max(abs(p.x),abs(p.y))/uTopR;if(far<1.)return mix(under(p,lod)*near(vec3(p.x,0.,p.y),vec3(0.,1.,0.),me)*mix(vec3(1.),through(vec3(p.x,.1,p.y),-1),.62*gobo(vec3(p.x,0.,p.y))),room(d,lod),smoothstep(.9,1.,far));}}
    if(k>=0){vec3 p=o+d*t;return gem(k,d,(p-uB[k].xyz)/uB[k].w,p);}return room(d,lod);}`;
  const ball = new T.SphereGeometry(1, 72, 48);
  // Light bends in, crosses the coloured twist inside, bends out and carries on into the room.
  const glass = i => new T.ShaderMaterial({ uniforms: { ...u, me: { value: i }, kind: { value: 1 } }, vertexShader: VS, fragmentShader: `varying vec3 vP,vN,vL;varying mat3 vM;uniform int me,kind;${TRACE}void main(){vec3 V=normalize(cameraPosition-vP),c0=uB[me].xyz,n=normalize(vP-c0);float R=max(uB[me].w,.5);
    float nv=max(dot(n,V),0.),F=.04+.96*pow(1.-nv,5.);vec3 rd=reflect(-V,n);float px=length(fwidth(n))*2.;vec3 rf=trace(vP+n*.02,rd,me,clamp(log2(px*90.),0.,4.));vec3 sv=sun(vP+n*.05,me),bed=under(vP.xz,5.);float sp=smoothstep(.99915-px*.004,.99965+px*.001,dot(rd,SD));vec3 c,K=uK[me].rgb;
    if(uK[me].w>.5){float dn=.5-.5*n.y;c=K*(sky(n)*near(vP,n,me)+bed*dn*dn*.75+sv*SUNC*smoothstep(-.06,1.,dot(n,SD))*.72);}
    else{vec3 TT=tint(me),di=refract(-V,n,.6667);float ch=-2.*dot(di,n);vec3 p2=c0+(n+di*ch)*R,n2=normalize(p2-c0),dt=refract(di,-n2,1.5);if(dot(dt,dt)<.1)dt=di;vec3 back=trace(p2+n2*.02,dt,me,1.2);
      vec3 a=n*vM/R,b=di*vM/R;float st=ch/20.,jit=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),id=float(me);vec4 acc=vec4(0.);
      for(int i=0;i<20;i++){vec3 x=a+b*st*(float(i)+jit);float r=length(x.xz),th=atan(x.z,x.x),de;vec3 co;
        if(kind==1){float w=th+x.y*1.9+id;float v=abs(sin(w*1.5))*r;de=(1.-smoothstep(.05,.15,v))*(1.-smoothstep(.50,.70,r))*(1.-smoothstep(.55,.80,abs(x.y)));co=mix(K,vec3(1.,.90,.70),.30+.30*sin(r*8.+id));}
        else{float w=th+x.y*3.+id;float v=length(vec2(r-.50,abs(sin(w*2.))*r*.5));de=(1.-smoothstep(.025,.10,v))*(1.-smoothstep(.55,.78,abs(x.y)));float z=length(x.xz-.12*vec2(cos(x.y*5.),sin(x.y*5.)));float d2=(1.-smoothstep(.05,.14,z))*(1.-smoothstep(.55,.78,abs(x.y)));co=mix(vec3(.92,.96,1.),K*1.6+.1,d2);de=max(de,d2*.8);}
        float al=1.-exp(-de*st*13.);acc.rgb+=(1.-acc.a)*al*co;acc.a+=(1.-acc.a)*al;}
      vec3 k=sky(n)*1.05+bed*.12,lt=k+sv*SUNC*.40,ab=pow(max(TT,vec3(.004)),vec3(ch*.62));
      // Sun gathered on the far side glows from within.
      float gl=pow(max(dot(n2,-SD),0.),10.)*.9+pow(max(dot(n,-SD),0.),3.)*.35;c=back*ab*(1.-acc.a)+acc.rgb*mix(vec3(1.),ab,.35)*lt+TT*TT*sv*SUNC*gl*(1.-acc.a*.6)*.8;}
    c=c*(1.-F)+rf*F+sv*SUNC*sp*14.;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });

  // ---- the room ----------------------------------------------------------------
  let W3 = null;
  function build() {
    const S = new T.Scene(), room = new T.Group(); S.add(room); u.uFib.value = fibres(); u.uGob.value = leaves(); r.toneMappingExposure = .92; S.background = G3.col('#8f8a80');
    const GROUND = -34, far = { far: 1 }, mesh = (g, m, x = 0, y = 0, z = 0, sh = 0, to = room) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = !!(sh & 1); q.receiveShadow = !!(sh & 2); to.add(q); return q; }, lit = (c, k = 1, o = {}) => new T.MeshBasicMaterial({ color: G3.col(c).multiplyScalar(k), ...o });
    const sunL = new T.DirectionalLight('#ffdca8', 7.6); sunL.position.set(SD[0] * 900, SD[1] * 900, SD[2] * 900); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); Object.assign(sunL.shadow.camera, { left: -430, right: 430, top: 430, bottom: -430, near: 100, far: 2000 }); sunL.shadow.radius = 4; sunL.shadow.bias = -.0005; sunL.shadow.normalBias = .7; S.add(sunL, sunL.target); const hemi = new T.HemisphereLight('#c9d8e6', '#a88f72', 1.5); S.add(hemi);
    // Mostly out of focus: a bright window, plaster walls, shelves.
    const zb = -640, view = G3.tex(256, 256, (c, w) => { const g = c.createLinearGradient(0, 0, 0, w); g.addColorStop(0, '#eef4f6'); g.addColorStop(.42, '#dfe9e2'); g.addColorStop(.6, '#a9c08a'); g.addColorStop(1, '#6f8a55'); c.fillStyle = g; c.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const y = w * (.3 + rn() * .7), x = rn() * w, q = 4 + rn() * 16; c.fillStyle = ['rgba(92,130,66,.35)', 'rgba(150,182,104,.35)', 'rgba(225,236,190,.35)', 'rgba(66,98,58,.3)'][i % 4]; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } }), pane = new T.MeshBasicMaterial({ map: view, color: new T.Color(3.4, 3.3, 3.1), toneMapped: true }); mesh(new T.PlaneGeometry(900, 640), pane, -130, 330, zb - 60);
    const wall = std({ color: '#cfc7b8', roughness: 1 }, far), paint = std({ color: '#f1eee6', roughness: .6 }, far); for (const [w, h, x, y] of [[1400, 1400, -1230, 100], [1700, 1400, 1130, 100], [860, 700, -130, -340], [860, 500, -130, 890]]) mesh(new T.BoxGeometry(w, h, 40), wall, x, y, zb); for (const x of [-550, -340, -90, 160, 290]) mesh(new T.BoxGeometry(16, 640, 30), paint, x, 330, zb + 10); for (const y of [16, 380, 640]) mesh(new T.BoxGeometry(860, 16, 30), paint, -130, y, zb + 10); mesh(new T.BoxGeometry(940, 14, 110), paint, -130, 4, zb + 60);
    for (const [x, w] of [[-600, 200], [345, 170]]) { const g = new T.PlaneGeometry(w, 860, 60, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * .16) * 9 + Math.sin(p.getX(i) * .41) * 4); g.computeVertexNormals(); mesh(g, lit('#efe6d6', 1.15, { side: T.DoubleSide }), x, 330, zb + 70); }
    mesh(new T.PlaneGeometry(2600, 1700).rotateY(-Math.PI / 2), std({ color: '#c3b9a6', roughness: 1 }, far), 1250, 200, 200); mesh(new T.PlaneGeometry(2600, 1700).rotateY(Math.PI / 2), std({ color: '#b9b3a5', roughness: 1 }, far), -1150, 200, 200); mesh(new T.PlaneGeometry(2700, 1700).rotateY(Math.PI), std({ color: '#aaa294', roughness: 1 }, far), 0, 200, 1300); mesh(new T.PlaneGeometry(2700, 2600).rotateX(Math.PI / 2), std({ color: '#d8d2c6', roughness: 1 }, far), 0, 960, 200); mesh(new T.PlaneGeometry(2700, 2600).rotateX(-Math.PI / 2), std({ color: '#7a6a58', roughness: 1 }, far), 0, -640, 200);
    const K = { s: std({ vertexColors: true, roughness: .72 }, far), m: std({ vertexColors: true, roughness: .28, metalness: .9 }, far), c: phy({ vertexColors: true, roughness: .3, clearcoat: .8, clearcoatRoughness: .12 }, far) }, G = GROUND;
    { const k = new G3.Kit(), tone = ['#8c4a38', '#3f5d52', '#c9b48a', '#46607a', '#a9713c', '#dcd5c4', '#5a4a40', '#7d8f79']; for (let s = 0; s < 3; s++) { k.box(190, 14, 1000, '#b98d5c', 1150, 60 + s * 190, 60, { r: 2 }); let z = -400; while (z < 480) { const w = 14 + rn() * 22, h = 100 + rn() * 55; if (rn() < .86) k.box(110, h, w, tone[Math.floor(rn() * 8)], 1140, 67 + s * 190 + h / 2, z, { r: 1.5 }); z += w + 1.5; } } k.lathe([[0, 0], [38, 0], [30, 8], [6, 14], [6, 190], [0, 190]], '#4a4540', 900, G, 440).lathe([[74, 170], [44, 262], [42, 262], [72, 170]], '#e9dcc0', 900, G, 440); room.add(k.build(K)); }
    // The desk, and things on it that each game can push out of its way.
    const dg = new T.BoxGeometry(1850, 26, 1250), dp = dg.attributes.position, du = dg.attributes.uv; for (let i = 0; i < dp.count; i++) du.setXY(i, dp.getX(i) + 875, dp.getZ(i) + dp.getY(i) + 560); mesh(dg, std({ map: picture(woodCanvas('oak'), { tile: [760, 300] }), roughness: .46, color: '#e6cfae' }), 160, G - 13, 170, 2);
    const ao = (x, z, w, d, q, o, to, round) => { const m = mesh(new T.PlaneGeometry(w + q * 8, d + q * 8).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;void main(){${round ? `float d=length(p)-${f(w / 2)};` : `vec2 q=abs(p)-vec2(${f(w / 2)},${f(d / 2)});float d=length(max(q,0.))+min(max(q.x,q.y),0.);`}gl_FragColor=vec4(vec3(.10,.055,.025),${f(o)}*exp(-max(d,0.)/${f(q)})*(1.-smoothstep(${f(q * 3)},${f(q * 4)},d)));}` }), x, .25, z, 0, to); m.renderOrder = 1; return m; };
    const props = {}, prop = (name, fn) => { const g = new T.Group(), k = new G3.Kit(); fn(k, g, (pts, c, x, z, o = {}) => k.lathe(pts, c, x, 0, z, { n: 56, ...o })); g.add(k.build(K)); g.position.y = G; room.add(g); props[name] = g; };
    prop('mug', (k, g, spun) => { ao(0, 0, 62, 62, 12, .6, g); spun([[0, 0], [30, 0], [36, 3], [42, 16], [44, 40], [44, 88], [43, 90], [41, 88], [41, 40], [37, 14], [0, 10]], '#e9e4d8', 0, 0, { k: 'c' }); k.cyl(41, 41, 1, '#7a3b16', 0, 76, 0, { k: 'c', n: 48 }).add(new T.TorusGeometry(21, 5.4, 16, 40, Math.PI * 1.15), '#e9e4d8', 43, 46, 8, { rz: -Math.PI * .57, ry: -.2, k: 'c' }); });
    prop('books', (k, g) => { ao(0, 0, 220, 150, 11, .55, g); [['#3f5d52', 236, 30, 164, .10], ['#b5663c', 214, 24, 150, -.06], ['#d9cfb8', 196, 18, 138, .05]].reduce((y, [c, w, h, d, a]) => { k.box(w, 3, d, c, 0, y + 1.5, 0, { r: 1.2, ry: a }).box(w, 3, d, c, 0, y + h - 1.5, 0, { r: 1.2, ry: a }).box(w - 7, h - 5, d - 8, '#efe8d8', 2, y + h / 2, 0, { r: .8, ry: a }).box(3.5, h, d, c, -Math.cos(a) * w / 2, y + h / 2, Math.sin(a) * w / 2, { r: 1.4, ry: a }); return y + h; }, 0); });
    prop('plant', (k, g, spun) => { ao(0, 0, 60, 60, 11, .6, g); spun([[0, 0], [30, 0], [33, 3], [42, 58], [46, 60], [46, 72], [41, 72], [39, 60], [0, 60]], '#b9663f', 0, 0); k.cyl(39, 39, 3, '#4a3527', 0, 63, 0, { n: 40 }); for (let i = 0; i < 34; i++) { const a = i * 2.39996, t = i / 34, q = 6 + t * 40; k.sph(1, ['#7fa47c', '#8fb488', '#6d9674'][i % 3], Math.cos(a) * q * .8, 89 - t * 13, Math.sin(a) * q * .8, { sx: 13 + t * 7, sy: 3.4, sz: 8 + t * 3, ry: -a, rz: .85 - t * .75, k: 'c' }); } });
    prop('note', (k, g) => { const a = .16; ao(0, 0, 200, 150, 8, .35, g); k.box(206, 7, 154, '#2f4a42', 0, 3.5, 0, { r: 2, ry: a }).box(198, 1.5, 148, '#f3efe4', 2, 7.4, 0, { r: .6, ry: a }); for (let i = 0; i < 15; i++) k.box(188, .12, .7, '#9fb2bd', 2 + Math.sin(a) * (i * 9 - 62), 8.3, Math.cos(a) * (i * 9 - 62), { r: 0, ry: a }); });
    prop('pencil', k => { const bar = (r1, r2, l, col, d, n = 6, m = 's') => k.cyl(r1, r2, l, col, d, 5, 0, { rz: -Math.PI / 2, n, k: m }); bar(4.4, 4.4, 150, '#d99a2b', 0, 6, 'c'); bar(1.3, 4.3, 15, '#e3c08e', 82.5, 16); bar(.15, 1.3, 5, '#2b2b2d', 92.4, 12); bar(4.6, 4.6, 12, '#c9c6bd', -81, 24, 'm'); bar(4.3, 4.3, 11, '#d98079', -92, 24); });
    prop('coins', k => { k.cyl(14, 14, 1.9, '#c9a25a', 0, 1, 0, { k: 'm', n: 64 }).add(new T.TorusGeometry(12.9, .6, 8, 64).rotateX(Math.PI / 2), '#d6b06a', 0, 1.9, 0, { k: 'm' }).add(new T.TorusGeometry(6, .5, 8, 40).rotateX(Math.PI / 2), '#d6b06a', 0, 1.9, 0, { k: 'm' }).cyl(12, 12, 1.7, '#b9bab8', 30, .9, 14, { k: 'm', n: 64 }).add(new T.TorusGeometry(11, .5, 8, 60).rotateX(Math.PI / 2), '#cfd0ce', 30, 1.7, 14, { k: 'm' }); });
    prop('vase', (k, g, spun) => { ao(0, 0, 34, 34, 10, .5, g); spun([[0, 0], [17, 0], [22, 5], [25, 26], [20, 50], [9, 66], [8, 88], [10, 92], [8.5, 92], [6.5, 88], [0, 80]], '#6d8f93', 0, 0, { k: 'c' }); for (let i = 0; i < 5; i++) { const a = i * 1.3; for (let j = 0; j < 9; j++) k.sph(1, j > 5 ? '#e8d3a2' : '#b59a62', Math.cos(a) * j * j * .55, 90 + j * 15, Math.sin(a) * j * j * .55, { sx: j > 5 ? 2.6 : .7, sy: 8, sz: j > 5 ? 2.6 : .7, rz: -Math.cos(a) * j * .06, rx: Math.sin(a) * j * .06 }); } });
    for (const [n, x, z] of [['mug', 492, -8], ['books', 516, 236], ['plant', -168, -118], ['note', -240, 300], ['coins', 420, 330], ['vase', 546, -150], ['pencil', -92, 330]]) props[n].position.set(x, G, z);
    // Photograph the room for reflections, then let shiny things use it too.
    room.position.set(-160, 14, -95); u.uG.value = 20; S.updateMatrixWorld(true); const rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cc = new T.CubeCamera(4, 4000, rt); cc.position.set(0, 40, 0); S.add(cc); const tm = r.toneMapping; r.toneMapping = T.NoToneMapping; cc.update(r, S); r.toneMapping = tm; S.remove(cc); u.uRoom.value = rt.texture; const pm = new T.PMREMGenerator(r); S.environment = pm.fromCubemap(rt.texture).texture; pm.dispose(); hemi.intensity = .75;
    // Marbles, dust in the sunlight, steam from the mug, and the dotted line that shows where a shot will go.
    const gems = Array.from({ length: NB }, (_, i) => { const m = new T.Mesh(ball, glass(i)); m.visible = false; m.frustumCulled = false; S.add(m); return m; });
    const dust = new T.InstancedMesh(new T.SphereGeometry(.34, 6, 4), new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.9, 1.5), transparent: true, opacity: .28, depthWrite: false }), 60); dust.frustumCulled = false; S.add(dust); const mote = Array.from({ length: 60 }, () => [(rn() - .5) * 560, 25 + rn() * 190, (rn() - .5) * 420, rn() * 40]);
    const steam = Array.from({ length: 5 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: G3.dot, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); s.userData.t = i / 5; props.mug.add(s); return s; });
    const beads = new T.InstancedMesh(new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.5, 2.3), transparent: true, opacity: .92, depthWrite: false }), 70); beads.frustumCulled = false; beads.renderOrder = 4; beads.count = 0; S.add(beads);
    const over = new T.WebGLRenderTarget(1024, 1024, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); u.uTop.value = over.texture;
    return { S, room, props, hemi, pane, gems, dust, mote, steam, beads, over, ortho: new T.OrthographicCamera(-1, 1, 1, -1, 10, 1200), ao, guide: new G3.Guide(S, 1), cam: new T.PerspectiveCamera(34, 1, 5, 4000), tmp: new T.PerspectiveCamera(34, 1, 5, 6000), sets: {}, now: null, wet: 0 };
  }

  const X = () => W3 || (W3 = build());
  const HOME = { mug: [332, -103], books: [356, 141], plant: [-328, -213], note: [-336, 141], coins: [262, 240], vase: [386, -245], pencil: [-262, 270, .42] };
  // Put a game's board on the desk.
  function use(D) {
    const w = X(); if (w.now === D.id) return w; for (const k in w.sets) w.sets[k].root.visible = false; let s = w.sets[D.id];
    if (!s) { const root = new T.Group(); w.S.add(root); s = w.sets[D.id] = { root }; s.kit = D.scene(root, w) || {}; } s.root.visible = true; w.now = D.id; const L = D.desk;
    w.room.position.set(-160, 34 - L.ground, -95); w.room.rotation.x = L.tilt || 0; u.uG.value = L.ground; u.uTopR.value = L.over || 260; for (const k in w.props) { const [x, z, a] = { ...HOME, ...L.props }[k] || []; w.props[k].visible = x !== undefined; if (x !== undefined) { w.props[k].position.set(x + 160, -34, z + 95); w.props[k].rotation.y = a || 0; } }
    clear(); w.shoot = 3; w.pos = null; return w;
  }
  const clear = () => { W3.gems.forEach((m, i) => { m.visible = false; u.uB.value[i].set(0, -900, 0, 0); }); u.uN.value = 0; u.uDN.value = 0; };
  function marble(i, x, y, z, R, col, o = {}) { const m = W3.gems[i]; m.visible = true; m.position.set(x, y, z); m.scale.setScalar(R); if (o.q) m.quaternion.copy(o.q); u.uB.value[i].set(x, y, z, R); if (m._c !== col) { m._c = col; const c = lin(col); u.uK.value[i].set(...c, o.solid ? 1 : 0); } m.material.uniforms.kind.value = o.kind || 1; u.uN.value = Math.max(u.uN.value, i + 1); }
  const hide = i => { W3.gems[i].visible = false; u.uB.value[i].set(0, -900, 0, 0); };
  const discs = l => { l.slice(0, ND).forEach(([x, z, R], i) => u.uD.value[i].set(x, z, R, 0)); u.uDN.value = Math.min(ND, l.length); };
  // A picture of the board from straight above, without marbles, for the glass to look at.
  function photo() { const w = W3, c = w.ortho, R = u.uTopR.value, vis = w.gems.map(m => m.visible), n = u.uN.value, dn = u.uDN.value; Object.assign(c, { left: -R, right: R, top: R, bottom: -R }); c.position.set(0, 600, 0); c.up.set(0, 0, -1); c.lookAt(0, 0, 0); c.updateProjectionMatrix(); w.gems.forEach(m => { m.visible = false; }); u.uN.value = u.uDN.value = 0; const hid = [w.beads, w.dust, ...w.steam, w.guide.aim, w.guide.ghost, w.guide.halo, w.guide.mouth, w.guide.obj, w.guide.tan].map(m => [m, m.visible]); hid.forEach(([m]) => { m.visible = false; }); const tm = r.toneMapping, ac = r.autoClear; r.toneMapping = T.NoToneMapping; r.autoClear = true; r.setRenderTarget(w.over); r.render(w.S, c); r.setRenderTarget(null); r.toneMapping = tm; r.autoClear = ac; hid.forEach(([m, v]) => { m.visible = v; }); w.gems.forEach((m, i) => { m.visible = vis[i]; }); u.uN.value = n; u.uDN.value = dn; }
  const lens = Lens({ from: '1.5', full: '4.', bloom: '.075', vig: '.42', blur: '.019', coc: 'vec3 e=max(abs(q)-foc,0.);return smoothstep(4.,320.,length(e.xz)+e.y*.5);' });
  function draw(el, now, dt, o) {
    const w = W3; u.uT.value = now / 1000 % 2000; w.wet += ((o.rain ? 1 : 0) - w.wet) * (1 - Math.exp(-dt * 1.2)); u.uSun.value = (.92 + .08 * Math.sin(now / 9000)) * (1 - w.wet * .94); r.toneMappingExposure = .92 + w.wet * .28; w.pane.color.setRGB(3.4 - w.wet * 1.5, 3.3 - w.wet * 1.2, 3.1 - w.wet * .8);
    w.mote.forEach(([x, y, z, q], i) => { const t = now / 7000 + q; w.dust.setMatrixAt(i, G3.place(x + Math.sin(t) * 34 + Math.sin(t * 2.7) * 7, y + Math.sin(t * 1.3) * 22, z + Math.cos(t * .8) * 34, 0, 0, 0, (1 - w.wet) * (.5 + .5 * Math.abs(Math.sin(t * 3.1 + q))))); }); w.dust.instanceMatrix.needsUpdate = true;
    w.steam.forEach(s => { const t = s.userData.t = (s.userData.t + dt * .12) % 1; s.position.set(Math.sin(t * 5 + s.id) * 9 * t, 84 + t * 120, Math.cos(t * 4 + s.id) * 7 * t); s.scale.setScalar(34 + t * 60); s.material.opacity = Math.sin(t * Math.PI) * .085; });
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = !!o.moved || w.shoot > 0; if (w.shoot > 0) { w.shoot--; photo(); } else if (u.uN.value && (w.tick = (w.tick || 0) + 1) % 240 === 0) photo();
    G3.render(w.S, w.cam, el, now, (S, c, a, b, level) => lens.draw(S, c, a, b, { now, level, dof: o.dof ?? 1, foc: o.foc, cool: w.wet }));
  }
  // Little shapes the boards share.
  const path = (pts, S = new T.Shape()) => { pts.forEach(([x, y], i) => (i ? S.lineTo(x, y) : S.moveTo(x, y))); S.closePath?.(); return S; };
  // Extruded shapes come faceted; share normals across soft edges.
  function smooth(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 50)).join(); if (!m.has(k)) m.set(k, []); m.get(k).push(i); } const o = new Float32Array(p.count * 3); for (const a of m.values()) for (const i of a) { let x = 0, y = 0, z = 0; const A = n.getX(i), B = n.getY(i), C = n.getZ(i); if (Math.abs(B) > .999) { o.set([A, B, C], i * 3); continue; } for (const j of a) if (A * n.getX(j) + B * n.getY(j) + C * n.getZ(j) > .6) { x += n.getX(j); y += n.getY(j); z += n.getZ(j); } const l = Math.hypot(x, y, z) || 1; o.set([x / l, y / l, z / l], i * 3); } g.setAttribute('normal', new T.BufferAttribute(o, 3)); return g; }
  // A slab cut from an outline: top at y, bevelled, `deep` thick.
  function slab(shape, y, deep, bev = 2) { const g = new T.ExtrudeGeometry(shape, { depth: Math.max(.1, deep - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 48 }).rotateX(Math.PI / 2); g.translate(0, y - bev, 0); return smooth(g); }
  // Lay wood grain over any shape as if it were cut from one plank.
  const planar = g => { const a = g.attributes.position, uv = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { uv[i * 2] = a.getX(i) + a.getY(i) * .3; uv[i * 2 + 1] = a.getZ(i) + a.getY(i); } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g; };
  const turned = (pts, n = 128) => planar(new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), n));
  const put = (to, g, m, x = 0, y = 0, z = 0, sh = 3) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = !!(sh & 1); q.receiveShadow = !!(sh & 2); to.add(q); return q; };
  // Turned wooden disc with a rounded edge and a brass dot in the middle.
  function puck(R, h, col, kind = 'maple') { const g = new T.Group(), p = [[0, 0], [R - 1.2, 0], [R - .3, .35], [R, 1.1], [R, h - 1.2], [R - .35, h - .4], [R - 1.2, h], [R * .72, h], [R * .66, h - .5], [R * .60, h - .5], [R * .54, h], [0, h]], lg = new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 56), a = lg.attributes.position, uv = lg.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, a.getX(i) + a.getY(i) * .3, a.getZ(i) + a.getY(i)); put(g, lg, puck[col + kind] = puck[col + kind] || wood(kind, { tile: [120, 46], color: col, rough: .34, coat: .9, cr: .1 })); put(g, new T.CylinderGeometry(R * .17, R * .17, .5, 24), puck.b = puck.b || brass(), 0, h, 0, 0); return g; }
  // Move a model to where it belongs: at once while a shot plays, in a small hop when it changes place, smoothly for little nudges.
  function glide(m, p, hard, dt) { if (!p) { m.visible = false; m._t = null; return; } const q = m.position, [x, y, z] = p; if (!m.visible || hard) { m.visible = true; m._t = null; q.set(x, y, z); return; } const far = Math.hypot(q.x - x, q.y - y, q.z - z); if (!m._t && far > 16) m._t = { k: 0, x: q.x, y: q.y, z: q.z, h: 12 + Math.min(40, far * .16) }; const t = m._t; if (t) { t.k = Math.min(1, t.k + dt / .6); const e = t.k * t.k * (3 - 2 * t.k); q.set(t.x + (x - t.x) * e, t.y + (y - t.y) * e + Math.sin(Math.PI * t.k) * t.h, t.z + (z - t.z) * e); if (t.k >= 1) m._t = null; } else { const e = 1 - Math.exp(-dt * 26); q.set(q.x + (x - q.x) * e, q.y + (y - q.y) * e, q.z + (z - q.z) * e); } }
  // Turn a marble the way it is rolling.
  const ax = new T.Vector3(), dq = new T.Quaternion(); function spin(q, o, dt, R = 6) { const v = Math.hypot(o.vx, o.vy); if (v > .5 && o.on) q.premultiply(dq.setFromAxisAngle(ax.set(o.vy / v, 0, -o.vx / v), v / R * dt)); }
  // A thin rod between two points: string, stick, handle.
  const yy = new T.Vector3(0, 1, 0), dv = new T.Vector3(); function rod(m, a, b, r = 1) { dv.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = dv.length() || 1; m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(yy, dv.divideScalar(l)); m.scale.set(r, l, r); }
  // A shallow wooden tray: rim of width m round an opening w by d, floor at y = floor, rim top at y = top.
  function tray(root, w, d, top, floor, ground, mat, o = {}) { const m = o.m || 12, q = o.q ?? 6, rr = (a, b, c, S) => { const s = S || new T.Shape(), x = a / 2, z = b / 2; s.moveTo(-x + c, -z); s.lineTo(x - c, -z); s.quadraticCurveTo(x, -z, x, -z + c); s.lineTo(x, z - c); s.quadraticCurveTo(x, z, x - c, z); s.lineTo(-x + c, z); s.quadraticCurveTo(-x, z, -x, z - c); s.lineTo(-x, -z + c); s.quadraticCurveTo(-x, -z, -x + c, -z); return s; }; const rim = rr(w + m * 2, d + m * 2, q + m * .8); rim.holes.push(rr(w, d, q, new T.Path())); put(root, slab(rim, top, top + ground - .5, o.bev || 1.8), mat); if (floor !== null) put(root, slab(rr(w + 2, d + 2, q), floor, Math.max(1, floor + ground - .5), .2), o.floor || mat); W3.ao(0, 0, w + m * 2 - 6, d + m * 2 - 6, 12, .65, root).position.y = -ground + .3; }
  // A little painted figure made of simple shapes. fn gets a kit to add them to.
  let FK = null; const figure = fn => { const k = new G3.Kit(); fn(k); return k.build(FK ||= { s: std({ vertexColors: true, roughness: .62 }), m: std({ vertexColors: true, roughness: .3, metalness: .9 }), c: phy({ vertexColors: true, roughness: .3, clearcoat: .8, clearcoatRoughness: .12 }) }); };
  return { ok: true, T, u, figure, rod, tray, glide, spin, use, clear, marble, hide, discs, draw, wood, felt, brass, std, phy, top, picture, woodCanvas, path, slab, smooth, planar, turned, put, puck, lin, refresh: () => { if (W3) W3.shoot = 2; }, get w() { return W3; } };
})();
