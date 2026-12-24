// Shaders: the marbles, the sky, the water, sparks and the final glow. Everything here works in linear light.
var Glass = (() => {
  const NOISE = `
    float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fb(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`;
  const V = `varying vec3 vO,vW,vN,vD;void main(){vO=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;mat3 m=mat3(modelMatrix);vN=m*normal;vD=(w.xyz-cameraPosition)*m;gl_Position=projectionMatrix*viewMatrix*w;}`;
  // style 0 cat's-eye glass, 1 a flower sealed in glass, 2 a little planet, 3 a cut gem
  const ball = `
    varying vec3 vO,vW,vN,vD;uniform samplerCube env;uniform vec3 A,B,C,L,sun;uniform float glow,k,time;uniform mat3 rot;
    ${NOISE}
    vec4 inside(vec3 p){
      float r=length(p.xz),a=atan(p.z,p.x);
      #if STYLE==0
        a+=p.y*2.6+r*.7;float v=abs(sin(a*(1.+floor(k*.5+1.)*.5)))*r;float d=smoothstep(.13,.02,v)*smoothstep(.72,.5,r)*smoothstep(.86,.55,abs(p.y));
        return vec4(mix(C,B,smoothstep(.0,.3,r)),d*.5);
      #else
        float n=5.+mod(k,3.),pet=.33+.36*abs(cos(a*n*.5)),h=p.y+.22-r*r*.95,d=smoothstep(.1,.03,abs(h))*smoothstep(pet,pet-.07,r);
        float h2=p.y-.06-r*r*1.4,p2=.18+.24*abs(sin(a*n*.5));d=max(d,smoothstep(.09,.02,abs(h2))*smoothstep(p2,p2-.06,r));float e=smoothstep(.17,.1,length(p-vec3(0,.02,0)));
        return vec4(mix(mix(C,B,smoothstep(.08,.6,r)),vec3(1.,.72,.12),e),max(d*.6,e));
      #endif
    }
    void main(){
      vec3 N=normalize(vN),I=normalize(vW-cameraPosition),V=-I;float nv=clamp(dot(N,V),0.,1.);vec3 R=reflect(I,N);float F=.04+.96*pow(1.-nv,5.);
      vec3 ro=normalize(vO),rd=normalize(vD),col;float spec=pow(max(dot(R,L),0.),700.)*14.+pow(max(dot(R,L),0.),60.)*.25;
      #if STYLE==2
        vec3 p=ro;float lat=p.y+.12*fb(p*3.+k*9.),m;vec3 c;
        if(k<.5){m=fb(p*2.6+4.);float cr=smoothstep(.5,.62,fb(p*5.+2.));c=mix(A*.55,B,m);c=mix(c,C*2.4,cr*smoothstep(.45,.62,m));}
        else if(k<1.5||(k>3.5&&k<4.5)){m=.5+.5*sin(lat*17.+fb(p*vec3(3.,9.,3.)+k)*5.);c=mix(A,B,m);c=mix(c,C,smoothstep(.62,.8,fb(p*vec3(2.,11.,2.)+k*3.)));}
        else if(k<2.5){m=fb(p*2.3+1.3);c=mix(vec3(.02,.16,.3),A,smoothstep(.47,.52,m));c=mix(c,B,smoothstep(.58,.7,m));c=mix(c,vec3(.95),smoothstep(.52,.68,fb(p*vec3(3.,5.,3.)+time*.03)));c=mix(c,vec3(1.),smoothstep(.82,.92,abs(p.y)));}
        else if(k<3.5){m=fb(p*vec3(2.,6.,2.)+fb(p*3.)*1.6);c=mix(A,B,m*1.2);c=mix(c,C,smoothstep(.6,.8,m));}
        else{m=fb(p*3.4+8.);float q=smoothstep(.42,.36,fb(p*6.+3.));c=mix(A,B,m);c=mix(c,C*.7,q*.5);c=mix(c,vec3(1.),smoothstep(.55,.9,abs(p.y))*.7);}
        float d=max(dot(N,L),0.);vec3 amb=textureLod(env,N,6.).rgb;col=c*(d*sun*.95+amb*.9+.1);col+=mix(B,C,.4)*pow(1.-nv,2.6)*(.35+d)*1.1;spec*=.05;F*=.35;if(k<.5)col+=C*1.6*smoothstep(.5,.62,fb(p*5.+2.))*smoothstep(.45,.62,m);
        col+=textureLod(env,R,3.).rgb*F;
      #elif STYLE==3
        vec3 r1=refract(rd,normalize(rot*N),1./1.9),n2=normalize(floor(r1*2.4+ro*1.3+.5)+vec3(.21,.13,.31)),r2=reflect(r1,-n2),r3=reflect(r2,normalize(n2.zxy+vec3(.3,0.,.1)));
        vec3 w1=r1*rot,w2=r2*rot,w3=r3*rot;float d=.5+.5*dot(w2,L);
        float fc=.35+.95*fract(dot(floor(r1*3.+n2*2.),vec3(.37,.61,.83)));vec3 T2=A*A;col=(textureLod(env,w1,3.).rgb*T2*.35+textureLod(env,w2,2.).rgb*T2*.75+B*(.12+.6*d*d*d))*fc+C*pow(max(dot(w3,L),0.),10.)*1.5;
        col+=textureLod(env,R,.5).rgb*(F*.7+.05);col+=sun*pow(max(dot(R,L),0.),26.)*.8;spec*=.3;
      #else
        vec3 no=normalize(rot*N),q=refract(rd,no,1./1.48);float ch=-2.*dot(ro,q);ch=clamp(ch,.0,2.);vec3 ex=ro+q*ch;vec3 acc=vec3(0.);float al=0.;
        vec3 Lo=rot*L;const int S=18;for(int i=0;i<S;i++){vec3 p=ro+q*ch*(float(i)+.5)/float(S);vec4 s=inside(p);float sh=.55+.75*max(0.,dot(normalize(p+1e-3),Lo)*.5+.5);acc+=(1.-al)*s.a*s.rgb*sh;al+=(1.-al)*s.a;}
        vec3 out1=normalize(refract(q,-normalize(ex),1.48)+q*.35);vec3 through=textureLod(env,out1*rot,1.6).rgb;vec3 tint=exp(-ch*(1.02-A)*1.15);
        float foc=pow(max(dot(normalize(ex),-Lo),0.),5.),rim=pow(1.-nv,2.2);vec3 am=textureLod(env,N,6.).rgb;
        vec3 bg=through*tint*.85+A*(.05+foc*1.9*sun)+A*am*.35;col=mix(bg,acc*(sun*.55+am*.8+.1),al)+A*foc*al*.7*sun;col+=A*rim*.22;
        col=mix(col,textureLod(env,R,.6).rgb*1.15,F);
      #endif
      col+=sun*spec+mix(A,C,.35)*glow*(.35+1.1*pow(1.-nv,1.7));gl_FragColor=vec4(col,1.);}`;
  const sky = `
    varying vec3 vO;uniform vec3 top,mid,hor,low,moonC,cloudC,na,nb,au;uniform vec3 moonD;uniform float moonS,star,cloud,neb,aur;${NOISE}
    void main(){vec3 d=normalize(vO);float h=d.y;vec3 c=h>0.?mix(mix(hor,mid,smoothstep(0.,.26,h)),top,smoothstep(.2,.85,h)):mix(hor,low,smoothstep(0.,-.35,h));
      if(neb>0.){vec3 q=d*2.2;float f=fb(q+fb(q*1.7+3.)*1.4),g=fb(q*1.6+9.+f);c+=neb*(na*pow(smoothstep(.42,.85,f),1.6)*2.2+nb*pow(smoothstep(.45,.85,g),1.8)*2.);c*=1.-.5*smoothstep(.55,.75,fb(q*3.+20.))*neb*.6;}
      if(aur>0.&&h>0.){float a=atan(d.x,d.z),w=fb(vec3(sin(a)*2.5,cos(a)*2.5,h*1.2)),l=.26+.22*w+.1*sin(a*3.);float cur=smoothstep(l-.05,l+.02,h)*exp(-max(0.,h-l)*6.5);cur*=.35+.65*pow(ns(vec3(sin(a)*22.,cos(a)*22.,w*4.)),1.5)*1.5;c+=aur*cur*mix(au,vec3(.7,.35,1.),smoothstep(l,l+.35,h));}
      float m=dot(d,moonD);vec3 disc=moonC*(.8+.35*fb(d*26.));c=mix(c,disc,smoothstep(1.-moonS,1.-moonS*.94,m));c+=moonC*(pow(max(m,0.),220.)*.28+pow(max(m,0.),18.)*.12);
      if(cloud>0.){vec2 u=d.xz/(abs(h)+.16);float f=fb(vec3(u*1.3,2.)),b=smoothstep(-.02,.09,h)*smoothstep(.9,.25,h);float s=smoothstep(.46,.72,f)*b*cloud;c=mix(c,mix(cloudC*.72,cloudC,smoothstep(.45,.85,f)),s);}
      if(star>0.){for(int i=0;i<2;i++){float s=i==0?70.:130.;vec3 p=d*s,g=floor(p);float r=h1(g+float(i)*31.);if(r>.982){vec3 o=vec3(h1(g+1.),h1(g+2.),h1(g+3.))*.6+.2;float q=length(p-g-o);c+=star*smoothstep(.16,.0,q)*(r-.982)*130.*mix(vec3(.7,.82,1.),vec3(1.,.86,.7),h1(g+5.))*smoothstep(-.05,.15,h+neb);}}}
      gl_FragColor=vec4(c,1.);}`;
  const water = `
    varying vec3 vW;uniform samplerCube env;uniform float time,calm,alpha,ice;uniform vec3 deep,shal,fogC,L,sun,lampC;uniform vec4 lamp[14],rip[8];${NOISE}
    void main(){vec2 p=vW.xz,g=vec2(0.);float D=length(vW-cameraPosition),q=length(p),fade=exp(-D*.018);
      for(int i=0;i<7;i++){float f=float(i),a=f*2.4+.5;vec2 d=vec2(cos(a),sin(a));float w=.55*pow(1.45,f);g+=d*cos(dot(d,p)*w+time*(.5+.22*f)+sin(dot(d.yx,p)*w*.6+f))*.02*calm;}
      for(int i=0;i<8;i++){vec4 r=rip[i];if(r.w>0.){vec2 o=p-r.xy;float d=length(o)+.001,w=d-r.z*2.6;g+=o/d*sin(w*7.)*exp(-abs(w)*1.7)*r.w*exp(-r.z*1.1)*.16;}}
      float cr=0.;if(ice>0.){float a=fb(vec3(p*.32,1.)),b=fb(vec3(p*.9,5.));cr=smoothstep(.022,.0,abs(a-.5))+.6*smoothstep(.014,.0,abs(b-.48));g+=(vec2(ns(vec3(p*3.,1.)),ns(vec3(p*3.,7.)))-.5)*.05;}
      vec3 N=normalize(vec3(-g.x*fade*1.6,1.,-g.y*fade*1.6)),V=normalize(cameraPosition-vW);float nv=max(dot(N,V),0.),F=.03+.97*pow(1.-nv,5.);vec3 R=reflect(-V,N);R.y=abs(R.y);
      vec3 c=mix(deep,shal,clamp(.35+g.x*6.+g.y*4.+.35*exp(-(q-8.)*.35),0.,1.));if(ice>0.)c=mix(c,shal*1.25,cr*.75+.35*smoothstep(.4,.8,fb(vec3(p*.5,3.))));
      c*=1.-.62*smoothstep(12.5,8.2,q);vec3 refl=textureLod(env,R,ice>0.?2.5:.8).rgb;refl=refl/(1.+max(0.,max(refl.r,max(refl.g,refl.b))-1.)*.6);c=mix(c,refl,F*(ice>0.?.75:1.));
      for(int i=0;i<14;i++){vec4 l=lamp[i];if(l.z>0.){vec2 o=l.xy-p;vec2 v=normalize(V.xz);float along=dot(o,-v),side=dot(o,vec2(v.y,-v.x));vec2 k=vec2(along>0.?1.:.32,1.3)*vec2(along,side)+g*9.;c+=lampC*l.z*(exp(-dot(k,k)*1.1)*.55+exp(-dot(o,o)*.12)*.07);}}
      c+=sun*(pow(max(dot(R,L),0.),1400.)*.09+pow(max(dot(R,L),0.),60.)*.006)*(ice>0.?.3:1.);float fg=1.-exp(-pow(D*.0135,2.2));gl_FragColor=vec4(mix(c,fogC,fg),mix(alpha,1.,max(F,fg)));}`;
  const spark = { v: `attribute vec4 dat;attribute vec3 tint;varying vec3 vC;varying vec4 vK;uniform float px;void main(){vC=tint;vK=dat;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=dat.y>0.?clamp(dat.x*px/-m.z,1.,220.):0.;}`,
    f: `varying vec3 vC;varying vec4 vK;void main(){vec2 u=gl_PointCoord*2.-1.;float c=cos(vK.w),s=sin(vK.w);u=mat2(c,-s,s,c)*u;float a,r=length(u);
      if(vK.z<.5)a=pow(max(0.,1.-r),2.2);else if(vK.z<1.5){u.x*=1.7;a=smoothstep(1.,.86,length(vec2(u.x,u.y*.9+u.x*u.x*.35)));}
      else if(vK.z<2.5)a=pow(max(0.,1.-r),1.5)*.4+max(0.,1.-abs(u.x)*9.)*max(0.,1.-abs(u.y))+max(0.,1.-abs(u.y)*9.)*max(0.,1.-abs(u.x));
      else if(vK.z<3.5)a=smoothstep(1.,.93,abs(u.x)*1.9+abs(u.y));else a=smoothstep(1.,.8,r)*.85;
      a*=vK.y;if(a<.004)discard;gl_FragColor=vec4(vC*a,(vK.z>.5&&vK.z<1.5)||vK.z>2.5?a:0.);}` };
  const FS = `varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}`;
  const bright = `varying vec2 u;uniform sampler2D t;uniform vec2 s;uniform float cut;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 x=min(texture2D(t,u+o*s).rgb,vec3(24.));float l=max(x.r,max(x.g,x.b));c+=x*smoothstep(cut,cut+1.1,l)/(1.+l*.12);}gl_FragColor=vec4(c*.25,1.);}`;
  const blur = `varying vec2 u;uniform sampler2D t;uniform vec2 s;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+s*1.385).rgb+texture2D(t,u-s*1.385).rgb)*.316;c+=(texture2D(t,u+s*3.231).rgb+texture2D(t,u-s*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`;
  const final = `varying vec2 u;uniform sampler2D t,b1,b2,b3;uniform float glow,expo,vig;uniform float sat;
    vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
    void main(){vec3 c=texture2D(t,u).rgb;c+=glow*(texture2D(b1,u).rgb*.5+texture2D(b2,u).rgb*.55+texture2D(b3,u).rgb*.6);vec2 q=u-.5;c*=1.-vig*smoothstep(.25,.85,length(q)*1.15);float y=dot(c,vec3(.2126,.7152,.0722));c=max(vec3(0.),mix(vec3(y),c,sat));c=aces(c*expo/.6);
      c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);}`;
  return { NOISE, V, ball, sky, water, spark, FS, bright, blur, final };
})();
