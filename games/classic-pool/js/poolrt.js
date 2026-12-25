'use strict';
// Ray-traced light for the pool table: lamp discs with true soft shadows, balls that mirror the whole table, and a camera finish.
const PoolRT = (() => {
  if (!G3.ok) return null; const T = G3.T, r = G3.r, { R, W, H, PK } = Pool, f = x => { const s = String(+x.toFixed(4)); return s.includes('.') ? s : s + '.'; };
  const LY = 196, LR = 38, LX = [W * .18, W / 2, W * .82], v4 = n => Array.from({ length: n }, () => new T.Vector4()), v3 = n => Array.from({ length: n }, () => new T.Vector3());
  const u = { uB: { value: v4(16) }, uAx: { value: v3(16) }, uNm: { value: v3(16) }, uC: { value: v3(16) }, uCloth: { value: new T.Color() }, uCueA: { value: new T.Vector3(0, -900, 0) }, uCueB: { value: new T.Vector3(1, -900, 0) }, uRoom: { value: null }, uFib: { value: null }, uWear: { value: null }, uWood: { value: null } };

  const LIB = `
  #define R ${f(R)}
  #define W ${f(W)}
  #define H ${f(H)}
  uniform vec4 uB[16]; uniform vec3 uAx[16]; uniform vec3 uNm[16]; uniform vec3 uC[16]; uniform vec3 uCloth, uCueA, uCueB; uniform samplerCube uRoom; uniform sampler2D uFib, uWear, uWood;
  const vec3 IVORY=vec3(.95,.905,.79), GLOW=vec3(1.,.87,.70)*36.; const float LY=${f(LY)}, LR=${f(LR)}, AREA=${f(Math.PI * LR * LR)};
  vec3 lamp(int i){return vec3(i==0?${f(LX[0])}:i==1?${f(LX[1])}:${f(LX[2])},LY,H*.5);}
  // Share of one lamp that a ball hides from p.
  float hide(vec3 p,vec3 l,float dl,vec4 b){vec3 q=b.xyz-p;float t=dot(q,l);if(t<=0.)return 0.;float w=LR*t/dl,d=length(q-l*t);return (1.-smoothstep(max(R-w,0.),R+w,d))*min(1.,R*R/(w*w));}
  float cueHide(vec3 p,vec3 l,float dl){vec3 d=uCueB-uCueA,q=p-uCueA;float b=dot(l,d),e=dot(d,d),g=dot(d,q),c=dot(l,q),k=e-b*b,s=clamp((g-b*c)/max(k,1e-3),0.,1.),t=s*b-c;if(t<=0.)return 0.;float m=length(q+l*t-d*s),w=LR*t/dl,rc=mix(1.2,2.8,s);return (1.-smoothstep(max(rc-w,0.),rc+w,m))*min(1.,rc/w);}
  float fall(vec3 p,vec3 n,int i,out vec3 l,out float dl){vec3 q=lamp(i)-p;dl=length(q);l=q/dl;return clamp((dot(n,l)+.16)/1.16,0.,1.)*max(l.y,0.)*AREA/(dl*dl);}
  // Lamp light arriving at p without shadows, for things seen in reflections.
  vec3 lit(vec3 p,vec3 n){vec3 l;float d;return GLOW*(fall(p,n,0,l,d)+fall(p,n,1,l,d)+fall(p,n,2,l,d))*.3183;}
  // The same with every ball and the cue in the way; me is the ball being lit, or -1.
  vec3 direct(vec3 p,vec3 n,int me){vec3 l0,l1,l2;float d0,d1,d2;vec3 e=vec3(fall(p,n,0,l0,d0),fall(p,n,1,l1,d1),fall(p,n,2,l2,d2));
    for(int j=0;j<16;j++){if(j==me||uB[j].w<.5)continue;vec2 h=uB[j].xz-p.xz;if(dot(h,h)<3600.)e*=1.-vec3(hide(p,l0,d0,uB[j]),hide(p,l1,d1,uB[j]),hide(p,l2,d2,uB[j]));}
    if(uCueA.y>-500.)e*=1.-vec3(cueHide(p,l0,d0),cueHide(p,l1,d1),cueHide(p,l2,d2));return GLOW*(e.x+e.y+e.z)*.3183;}
  vec3 ballCol(int i,vec3 n){if(i==0)return IVORY;float a=abs(dot(n,uAx[i])),c=abs(dot(n,uNm[i]));vec3 k=i>8&&a>.661?IVORY:uC[i];return c>.919?IVORY:k;}
  float bed(vec2 p){vec2 d=min(p,vec2(W,H)-p);float a=.5+.5*clamp(d.x/sqrt(d.x*d.x+50.),0.,1.);return a*(.5+.5*clamp(d.y/sqrt(d.y*d.y+50.),0.,1.));}
  bool holed(vec2 p){${PK.map(([x, y, q]) => `if(distance(p,vec2(${f(x)},${f(y)}))<${f(q)})return true;`).join('')}return false;}
  vec3 room(vec3 d,float lod){return textureLod(uRoom,d,lod).rgb;}
  vec3 lamps(vec3 p,vec3 d,float soft){if(d.y<.02)return vec3(0.);vec2 h=p.xz+d.xz*(LY-p.y)/d.y;vec3 s=vec3(0.);for(int i=0;i<3;i++){float q=distance(h,lamp(i).xz);s+=GLOW*(1.-smoothstep(LR-soft,LR+soft,q))*(1.1+3.4*exp(-q*q/260.));}return s;}
  // What a ray sees: balls, cloth, cushions, rails, cue, lamps, then the room.
  vec3 trace(vec3 o,vec3 d,int me,float soft,float lod){
    float t=1e9;int k=-1;for(int i=0;i<16;i++){if(i==me||uB[i].w<.5)continue;vec3 q=o-uB[i].xyz;float b=dot(q,d),c=dot(q,q)-R*R,h=b*b-c;if(h>0.){float s=-b-sqrt(h);if(s>.001&&s<t){t=s;k=i;}}}
    vec3 col;bool hit=k>=0;if(hit){vec3 p=o+d*t,n=(p-uB[k].xyz)/R,a=ballCol(k,n);vec3 e=lit(p,n);col=a*(e+uCloth*lit(vec3(p.x,0.,p.z),vec3(0,1,0))*(.5-.5*n.y)*.8+.05)+lamps(p,reflect(d,n),2.)*(.04+.96*pow(1.-max(-dot(d,n),0.),5.));}
    else{col=lamps(o,d,soft);if(col.r<8.)col+=room(d,lod);}
    if(d.y<0.){float s=-o.y/d.y;if(s<t&&s>0.){vec3 p=o+d*s;if(p.x>0.&&p.x<W&&p.z>0.&&p.z<H){t=s;hit=true;if(holed(p.xz))col=vec3(.004);else{float a=bed(p.xz);for(int j=0;j<16;j++){if(uB[j].w<.5)continue;vec3 q=uB[j].xyz-p;float z=dot(q,q);if(z<2500.)a*=1.-clamp(R*R*max(q.y,0.)/(z*sqrt(z)),0.,1.)*.8;}col=uCloth*(lit(p,vec3(0,1,0))+.05)*a;}}}}
    for(int a=0;a<2;a++){float dd=a==0?d.x:d.z,oo=a==0?o.x:o.z,lim=a==0?W:H;if(abs(dd)<1e-4)continue;float s=((dd>0.?lim:0.)-oo)/dd;if(s<=0.)continue;vec3 p=o+d*s;float o2=a==0?p.z:p.x,m2=a==0?H:W;if(o2<-9.||o2>m2+9.)continue;if(p.y>0.&&p.y<8.3&&s<t){bool gap=a==0?(o2<8.||o2>H-8.):(o2<8.||o2>W-8.||abs(o2-W*.5)<11.);t=s;hit=true;col=gap?vec3(.006):uCloth*lit(p,normalize(vec3(a==0?-sign(dd):0.,.55,a==0?0.:-sign(dd))))*(.35+.65*smoothstep(3.,8.,p.y));}
      else if(d.y<0.&&p.y>=8.3){float z=(8.7-o.y)/d.y;if(z>s-.01&&z<t){vec3 q=o+d*z;if(q.x>-38.&&q.x<W+38.&&q.z>-38.&&q.z<H+38.){t=z;hit=true;bool cush=q.x>-11.&&q.x<W+11.&&q.z>-11.&&q.z<H+11.;col=(cush?uCloth:vec3(.085,.042,.02))*lit(q,vec3(0,1,0));}}}}
    {vec3 ba=uCueB-uCueA,oa=o-uCueA;float baba=dot(ba,ba),bard=dot(ba,d),baoa=dot(ba,oa),rdoa=dot(d,oa),oaoa=dot(oa,oa),rc=1.5,a=baba-bard*bard,b=baba*rdoa-baoa*bard,c=baba*oaoa-baoa*baoa-rc*rc*baba,h=b*b-a*c;if(h>0.&&a>1e-3){float s=(-b-sqrt(h))/a,y=baoa+s*bard;if(s>.01&&s<t&&y>0.&&y<baba){vec3 p=o+d*s,n=(oa+s*d-ba*y/baba)/rc;float q=y/sqrt(baba);col=(q<1.6?vec3(.05,.2,.45):q<6.?IVORY:q<144.?vec3(.62,.42,.2):vec3(.03,.01,.008))*(lit(p,n)+.08);}}}
    return col;}
  `, VS = 'varying vec3 vP,vN;varying vec2 vU;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*p;}', END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  const mat = (fs, o = {}) => new T.ShaderMaterial({ uniforms: { ...u, ...o.u }, vertexShader: VS, fragmentShader: `varying vec3 vP,vN;varying vec2 vU;${LIB}${o.pre || ''}void main(){vec3 V=normalize(cameraPosition-vP);${fs}${END}}`, side: o.side ?? T.FrontSide });

  // Worsted wool: fibres catch light, chalk and wear build up, balls throw soft shadows and a little of their colour.
  const cloth = bedded => mat(`
    vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;vec3 an=abs(n);vec2 q=an.y>.5?vP.xz:vec2(vP.x+vP.z,vP.y*1.1);vec3 g=texture2D(uFib,q/23.).xyz-.5,g2=texture2D(uFib,q.yx/71.+.37).xyz-.5;float far=clamp(distance(cameraPosition,vP)/900.,0.,1.);
    vec3 tn=normalize(n+vec3(g.x+g2.x*.6,0.,g.y+g2.y*.6)*.62*(1.-far*.6));vec3 al=uCloth*(1.+(g.z*.62+g2.z*.38)*(1.-far*.5));
    ${bedded ? `vec4 w=texture2D(uWear,(vP.xz+14.)/vec2(W+28.,H+28.));al*=.86+.28*w.r;al=mix(al,vec3(.30,.42,.55),w.g*.22);al=mix(al,al*1.25+.012,w.b*.5);` : ''}
    vec3 e=direct(vP,tn,-1);float ao=1.;vec3 bounce=vec3(0.);
    for(int j=0;j<16;j++){if(uB[j].w<.5)continue;vec3 c=uB[j].xyz-vP;float z=dot(c,c);if(z>2500.)continue;float l=sqrt(z),k=clamp(max(dot(n,c)/l,0.)*R*R/z,0.,1.);ao*=1.-k;bounce+=k*(j>8?mix(uC[j],IVORY,.45):j==0?IVORY:uC[j]);}
    ${bedded ? `ao*=bed(vP.xz);for(int j=0;j<6;j++){vec3 p=j==0?vec3(${PK[0].map(f)}):j==1?vec3(${PK[1].map(f)}):j==2?vec3(${PK[2].map(f)}):j==3?vec3(${PK[3].map(f)}):j==4?vec3(${PK[4].map(f)}):vec3(${PK[5].map(f)});ao*=.55+.45*smoothstep(0.,5.,distance(vP.xz,p.xy)-p.z);}` : 'ao*=mix(.42,1.,smoothstep(1.,7.6,vP.y));'}
    float nv=max(dot(n,V),0.),fz=pow(1.-nv,3.2);vec3 E=e*mix(1.,ao,.38)+vec3(.085,.07,.055)*ao;vec3 c=al*(E+bounce*e*.55)+(al*1.1+.012)*fz*E*.42;gl_FragColor=vec4(c,1.);`, { side: T.DoubleSide });

  // Lacquered wood that mirrors whatever sits above it.
  const wood = () => mat(`
    vec3 n=normalize(vN);if(dot(n,V)<0.)n=-n;vec4 w=texture2D(uWood,vU*vec2(1./300.,1./75.));vec3 al=w.rgb*w.rgb;vec3 rn=normalize(n+vec3(w.a-.5,0.,w.a-.5)*.012);vec3 e=direct(vP,n,-1);float ao=1.;for(int j=0;j<16;j++){if(uB[j].w<.5)continue;vec3 c=uB[j].xyz-vP;float z=dot(c,c);if(z<1600.)ao*=1.-clamp(max(dot(n,c),0.)*R*R/(z*sqrt(z)),0.,1.);}
    float F=.04+.96*pow(1.-max(dot(n,V),0.),5.);vec3 s=trace(vP+n*.05,reflect(-V,rn),-1,34.,2.6);s=s/(1.+max(s.r,max(s.g,s.b))*.16);gl_FragColor=vec4(al*(e+vec3(.10,.08,.06))*ao+min(s,vec3(16.))*F*.8,1.);`);

  // Polished resin.
  function ball(i, map) {
    const m = mat(`
    vec3 c0=uB[me].xyz,n=normalize(vP-c0);vec4 t=texture2D(map,vU);vec3 al=t.rgb;
    if(me>0){float a=abs(dot(n,uAx[me])),c=abs(dot(n,uNm[me])),fa=fwidth(a)+1e-5,fc=fwidth(c)+1e-5;vec3 k=me>8?mix(uC[me],IVORY,smoothstep(.661-fa,.661+fa,a)):uC[me];al=mix(k,al,smoothstep(.919-fc,.919+fc,c));}
    vec3 e=direct(vP,n,me);float ao=1.;vec3 bn=vec3(0.);for(int j=0;j<16;j++){if(j==me||uB[j].w<.5)continue;vec3 c=uB[j].xyz-vP;float z=dot(c,c);if(z>1600.)continue;float k=clamp(max(dot(n,c),0.)*R*R/(z*sqrt(z)),0.,1.);ao*=1.-k;bn+=k*uC[j]*.5;}
    float h=clamp(vP.y/R,0.,2.),up=.5+.5*n.y;vec3 floorE=lit(vec3(vP.x+n.x*4.,0.,vP.z+n.z*4.),vec3(0,1,0)),amb=mix(uCloth*floorE*smoothstep(-.05,.9,h)*.95,vec3(.10,.08,.065),up);
    vec3 body=al*(e*1.02+(amb+bn*floorE)*ao);
    float nv=max(dot(n,V),0.),F=.05+.95*pow(1.-nv,5.);vec3 d=reflect(-V,n);float px=length(fwidth(d))*90.;vec3 s=trace(vP,d,me,clamp(px,1.2,14.),clamp(log2(px*.5+1.),0.,4.));
    gl_FragColor=vec4(body*(1.-F)+min(s,vec3(170.))*F,1.);`, { pre: 'uniform int me;uniform sampler2D map;', u: { map: { value: map }, me: { value: i } } }); return m;
  }

  // ---- surfaces made once, in memory --------------------------------------
  const noise = seed => { const q = U.rng(seed), N = 256, a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = q(); const s = t => t * t * (3 - 2 * t); return (x, y, px = N, py = N) => { const xi = Math.floor(x), yi = Math.floor(y), fx = s(x - xi), fy = s(y - yi), m = (v, p) => ((v % p) + p) % p, g = (i, j) => a[m(j, py) * N + m(i, px)], A = g(xi, yi), B = g(xi + 1, yi), C = g(xi, yi + 1), D = g(xi + 1, yi + 1); return A + (B - A) * fx + (C - A + (A - B - C + D) * fx) * fy; }; };
  const data = (w, h, fn, srgb) => { const a = new Uint8Array(w * h * 4); fn(a); const t = new T.DataTexture(a, w, h, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; void srgb; return t; };
  function fibres() {
    const n = 512, h = new Float32Array(n * n), q = U.rng(4), nz = noise(9); for (let i = 0; i < 15000; i++) { let x = q() * n, y = q() * n, a = (q() - .5) * 1.500 + (q() < .3 ? 1.570 : 0); const l = 6 + q() * 20, v = .25 + q() * .5, b = (q() - .5) * .14; for (let k = 0; k < l; k++) { x += Math.cos(a); y += Math.sin(a); a += b; h[((y | 0) & 511) * n + ((x | 0) & 511)] += v * Math.sin(Math.PI * k / l); } }
    const s = new Float32Array(n * n), g = (x, y) => h[(y & 511) * n + (x & 511)]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) s[y * n + x] = (g(x, y) * 4 + (g(x - 1, y) + g(x + 1, y) + g(x, y - 1) + g(x, y + 1)) * 2 + g(x - 1, y - 1) + g(x + 1, y + 1) + g(x + 1, y - 1) + g(x - 1, y + 1)) / 16 + (nz(x / 8, y / 8, 64, 64) - .5) * .25;
    let mean = 0; for (const v of s) mean += v / s.length; const c = v => U.clamp(128 + v * 127, 0, 255); return data(n, n, a => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, z = (a0, b0) => s[(b0 & 511) * n + (a0 & 511)]; a[i * 4] = c((z(x - 1, y) - z(x + 1, y)) * .9); a[i * 4 + 1] = c((z(x, y - 1) - z(x, y + 1)) * .9); a[i * 4 + 2] = c((s[i] - mean) * .8); a[i * 4 + 3] = 255; } });
  }
  function wear() {
    const w = 1024, h = 512, nz = noise(21), t = G3.tex(w, h, (c, a, b) => { const q = U.rng(31); c.fillStyle = '#000'; c.fillRect(0, 0, a, b); c.globalCompositeOperation = 'lighter'; const X = x => (x + 14) / (W + 28) * a, Y = y => (y + 14) / (H + 28) * b; for (let i = 0; i < 34; i++) { const x = X(q() < .5 ? 90 + q() * 90 : q() * W), y = Y(H * (.12 + q() * .76)), s = .4 + q() * 1.300, g = c.createRadialGradient(x, y, 0, x, y, s * 2.200); g.addColorStop(0, `rgba(0,${70 + q() * 150 | 0},0,1)`); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(x - 7, y - 7, 14, 14); } c.lineCap = 'round'; for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(0,0,255,${.05 + q() * .1})`; c.lineWidth = 1 + q() * 1.600; c.beginPath(); c.moveTo(X(q() * W), Y(q() * H)); c.lineTo(X(q() * W), Y(q() * H)); c.stroke(); } const g = c.createRadialGradient(X(Pool.FOOT), b / 2, 2, X(Pool.FOOT), b / 2, 70); g.addColorStop(0, 'rgba(0,0,130,1)'); g.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = g; c.fillRect(0, 0, a, b); }), src = t.image.getContext('2d').getImageData(0, 0, w, h).data;
    return data(w, h, a => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; a[i] = 255 * (nz(x / 90, y / 90) * .5 + nz(x / 31, y / 31) * .3 + nz(x / 9, y / 9) * .2); a[i + 1] = src[i + 1]; a[i + 2] = src[i + 2]; a[i + 3] = 255; } });
  }
  function grain() {
    const w = 1024, h = 512, nz = noise(77); return data(w, h, a => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, wob = nz(x / 128, y / 64, 8, 8) * 26 + nz(x / 32, y / 32, 32, 16) * 5, v = y + wob, ring = .5 + .5 * Math.sin(v * .1963 * 1 + nz(x / 256, y / 128, 4, 4) * 5), fine = nz(x / 32, y / 1, 32, 256), pore = Math.pow(nz(x / 16, y / 1 + 40, 64, 256), 7), fl = nz(x / 64, y / 16, 16, 32), k = .50 + ring * .22 + (fine - .5) * .26 + (fl - .5) * .22 - pore * .42; a[i] = U.clamp(255 * (.13 + k * .40), 0, 255); a[i + 1] = U.clamp(255 * (.065 + k * .285), 0, 255); a[i + 2] = U.clamp(255 * (.035 + k * .19), 0, 255); a[i + 3] = 255 * fine; } });
  }

  const { draw } = Lens({ from: '.9', full: '2.6', bloom: '.085', vig: '.62', blur: '.0125', coc: `vec3 e=max(vec3(-40.,-60.,-40.)-q,q-vec3(${f(W + 40)},400.,${f(H + 40)}));e=max(e,0.);return smoothstep(30.,620.,length(e.xz)+e.y*.6);` });
  // One photograph of the room in every direction, for reflections.
  function shoot(S, at) { const rt = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), c = new T.CubeCamera(5, 3000, rt); c.position.copy(at); S.add(c); c.update(r, S); S.remove(c); u.uRoom.value = rt.texture; }
  function init(cols) { u.uFib.value = fibres(); u.uWear.value = wear(); u.uWood.value = grain(); cols.forEach((c, i) => { const q = G3.col(c); u.uC.value[i].set(q.r, q.g, q.b); }); }
  return { u, LY, LR, LX, cloth, wood, ball, draw, shoot, init };
})();
