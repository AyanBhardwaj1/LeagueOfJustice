// The people: how their file is unpacked, and how skin, eyes, hair and cloth are shaded. How they move is in motion.js.
import { v3, clamp, smooth, rng } from '../engine/math.js';

// ---- the packed figure, see build/rig.py for the layout
const ATTR = gl => [[0, 3, gl.UNSIGNED_SHORT, true, 0], [1, 1, gl.UNSIGNED_BYTE, true, 6], [2, 1, gl.BYTE, true, 7], [3, 2, gl.SHORT, true, 8], [4, 3, gl.BYTE, true, 12], [5, 1, gl.UNSIGNED_BYTE, true, 15], [6, 2, gl.UNSIGNED_SHORT, true, 16], [7, 3, gl.UNSIGNED_BYTE, false, 20, true], [8, 1, gl.UNSIGNED_BYTE, false, 23, true], [9, 3, gl.UNSIGNED_BYTE, true, 24], [10, 1, gl.UNSIGNED_BYTE, true, 27]];
let pores = null, blank = null;
export function personMesh(G, b, p) {
  const { gl } = G, ix = p.wide === 0 ? new Uint16Array(b.index.buffer, b.index.byteOffset, p.tris*3) : b.index, M = G.mesh(b.verts, ix, 28, ATTR(gl)); pores = G.pores ??= poreTile(G); blank = G.blank ??= G.tex(1, 1, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, data: new Uint8Array([128, 128, 110, 255]) });
  const c = p.palette[0], px = new Uint8Array(4).map((_, i) => i < 3 ? 255*c[i]**(1/2.2) : 255), m = { ...M, split: p.split, count: p.tris*3, type: p.wide === 0 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, wide: p.wide === 0 ? 2 : 4, col: G.tex(1, 1, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, data: px }), rel: blank };
  // the skin's two pictures sit behind the triangles in the same file
  const wait = [], buf = b.verts.buffer, dv = new DataView(buf); let o = b.verts.byteOffset+b.verts.byteLength+b.index.byteLength;
  for (const k of ['col', 'rel']) { if (o+4 > buf.byteLength) break; const n = dv.getUint32(o, true); wait.push(createImageBitmap(new Blob([new Uint8Array(buf, o+4, n)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(im => { const was = m[k]; m[k] = G.imageTex(im, { mips: true }); if (was !== blank) G.free(was); im.close(); })); o += 4+n+(-n&3); }
  m.ready = Promise.all(wait); m.free = () => m.ready.catch(() => {}).then(() => { M.free(); G.free(m.col); if (m.rel !== G.blank) G.free(m.rel); });
  return m;
}
export const peopleProgram = (G, room) => G.program('people', VS, FS(room));
// Draws everyone in view. s: { vp, eye, env, envC }
export function drawPeople(G, pr, persons, s) {
  const { gl } = G; gl.enable(gl.CULL_FACE);
  for (const p of persons) { if (!p.visible) continue; const c = p.c, m = c.mesh, near = v3.len(v3.sub(p.head, s.eye)); c.pal4 ??= new Float32Array(c.palette.flat());
    G.use(pr, { ...s, bones: p.bones, sh: c.sh, pal: c.pal4, lo: c.lo, hi: c.hi, org: c.org, hs: c.s, eyeC: c.eye, mouthP: c.mouth, hinge: c.hinge, lidMax: c.lid, face: [p.mouth, p.smile, p.wide, p.lids], gazeA: [p.eyeY ?? 0, p.eyeP ?? 0], fill: p.fill, close: smooth(3.2, 1.6, near), colT: m.col, relT: m.rel, poreT: pores, strand: 0 });
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.split, m.type, 0);
    if (m.count > m.split) { gl.disable(gl.CULL_FACE); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.colorMask(true, true, true, false); G.set(pr, { strand: 1 }); gl.drawElements(gl.TRIANGLES, m.count-m.split, m.type, m.split*m.wide); gl.colorMask(true, true, true, true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.CULL_FACE); } }
  gl.disable(gl.CULL_FACE);
}
// One centimetre of skin: small cells with pits where they meet, as slopes.
function poreTile(G) {
  const N = 256, C = 17, r = rng(5), pt = Array.from({ length: C*C }, (_, i) => [(i%C+.15+.7*r())/C, ((i/C|0)+.15+.7*r())/C]), h = new Float32Array(N*N), { gl } = G;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x/N, v = y/N, cx = u*C|0, cy = v*C|0; let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = pt[(cy+j+C)%C*C+(cx+i+C)%C], dx = ((q[0]-u+1.5)%1)-.5, dy = ((q[1]-v+1.5)%1)-.5, d = Math.hypot(dx, dy)*C; if (d < a) { b = a; a = d; } else if (d < b) b = d; } h[y*N+x] = Math.min(b-a, .55)-.9*Math.max(0, .22-a); }
  const o = new Uint8Array(N*N*4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y*N+x)*4, f = (i, j) => h[((y+j+N)%N)*N+(x+i+N)%N]; o[k] = 127.5+(f(-1, 0)-f(1, 0))*150; o[k+1] = 127.5+(f(0, -1)-f(0, 1))*150; o[k+2] = 255*clamp(h[y*N+x]+.3, 0, 1); o[k+3] = 255; }
  return G.tex(N, N, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, data: o, wrap: gl.REPEAT, mips: true });
}

const VS = `layout(location=0) in vec3 aP;layout(location=1) in float aJ;layout(location=2) in float aL;layout(location=3) in vec2 aN;layout(location=4) in vec3 aD;layout(location=5) in float aO;layout(location=6) in vec2 aU;layout(location=7) in uvec3 aB;layout(location=8) in uint aM;layout(location=9) in vec3 aW;layout(location=10) in float aT;
uniform mat4 vp,bones[56];uniform vec3 lo,hi,org,eyeC,hinge,eye;uniform vec2 mouthP,gazeA;uniform vec4 face;uniform float hs,lidMax;
out vec3 P,N,D,H,EL,EV;out vec2 U;out float O,T;flat out int M;
vec3 oct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x>=0.?1.:-1.,v.y>=0.?1.:-1.);return normalize(v);}
vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.z*c+v.y*s);}
vec3 ry(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s);}
void main(){mat4 m=bones[aB.x]*aW.x+bones[aB.y]*aW.y+bones[aB.z]*aW.z;vec3 p=lo+aP*(hi-lo),n=oct(aN),d=aD;M=int(aM);EL=EV=vec3(0.);
float hd=(aB.x==5u?aW.x:0.)+(aB.y==5u?aW.y:0.)+(aB.x==16u||aB.x==17u?1.:0.);
if(hd>0.){vec3 h=(p-org)/hs;float sx=h.x<0.?-1.:1.;
 if(M==3){vec3 c=vec3(sx*eyeC.x,eyeC.yz);float y=gazeA.x-sx*.045;EL=h-c;h=c+ry(rx(EL,-gazeA.y),y)*vec3(1.17,1.,1.);n=normalize(ry(rx(n,-gazeA.y),y)*vec3(.855,1.,1.));EL.x*=1.17;p=org+h*hs;vec3 w=transpose(mat3(m))*(eye-(m*vec4(p,1.)).xyz);EV=rx(ry(w,-y),gazeA.y);}
 else{float fr=smoothstep(30.,62.,h.z);vec2 q=vec2(abs(h.x)-mouthP.x*1.04,h.y-mouthP.y);float g=exp(-dot(q,q*vec2(1.,1.3))/210.)*fr;
  // a smile draws the corners out, up and back, and lifts the cheeks
  h+=vec3(sx*3.4,3.7,-2.8)*g*face.y;q=vec2(abs(h.x)-39.,h.y+35.);float k=exp(-dot(q,q)/300.)*fr*face.y;h+=vec3(sx*.9,2.3,1.9)*k;h.y+=1.1*face.y*exp(-dot(q+vec2(7.,-24.),q+vec2(7.,-24.))/60.)*fr*step(aL,.001);
  // lips drawn in for round sounds, out for wide ones
  float my=h.y-mouthP.y,r=exp(-my*my/260.)*fr*smoothstep(48.,10.,abs(h.x));h.x*=1.+.17*face.z*r;h.z-=2.6*face.z*r;
  float a=aJ*face.x*.17;vec3 o=h-hinge;h=hinge+rx(o,a)+vec3(0.,0.,1.2*aJ*face.x);n=rx(n,a);d=rx(d,a);
  if(aL!=0.&&M!=15){float b=aL*face.w*lidMax;vec3 c=vec3(sx*eyeC.x,eyeC.yz);h=c+rx(h-c,b);n=rx(n,b);}
  p=mix(p,org+h*hs,min(hd,1.));}}
vec4 w=m*vec4(p,1.);P=w.xyz;N=mat3(m)*n;D=mat3(m)*d;H=(p-org)/hs;U=aU;if(M==15){EL=oct(aU*2.-1.);EV=mat3(m)*EL;EL*=.05+max(aL,0.);}O=aO;T=aT;gl_Position=vp*w;}`;

const FS = room => `${room}uniform vec3 sh[9],eye,envC,eyeC;uniform vec4 pal[17],face;uniform vec2 mouthP;uniform float fill,close,strand,hs;uniform samplerCube env;uniform sampler2D colT,relT,poreT;in vec3 P,N,D,H,EL,EV;in vec2 U;in float O,T;flat in int M;out vec4 o;
float h1(float n){return fract(sin(n)*43758.5453);}float h2(vec2 p){p=fract(p*vec2(.3183,.3678)+.1);p+=dot(p,p+19.19);return fract(p.x*p.y*95.43);}
float h3(vec3 p){p=fract(p*vec3(.3183,.3678,.4113)+.1);p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z*37.7);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+1.),f.x),f.y),f.z);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 irr(vec3 n){return max(sh[0]+sh[1]*n.y+sh[2]*n.z+sh[3]*n.x+sh[4]*n.x*n.y+sh[5]*n.y*n.z+sh[6]*(3.*n.z*n.z-1.)+sh[7]*n.x*n.z+sh[8]*(n.x*n.x-n.y*n.y),vec3(.003));}
float ggx(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(l+v);float a=r*r,a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.05),d=nh*nh*(a2-1.)+1.,k=a*.5;return a2/(3.14159*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));}
float fres(vec3 v,vec3 l){return pow(max(1.-dot(v,normalize(v+l)),1e-5),5.);}
// How open the surface is toward l, from the baked open direction and amount.
float vis(vec3 d,float ao,vec3 l){float c=1.-ao;return smoothstep(c-.38,c+.22,dot(d,l)+.06);}
void main(){vec3 v=normalize(eye-P),n=normalize(N+1e-6),d=normalize(D+n*.01);vec4 pc=pal[M];vec3 alb=pc.rgb;float ao=clamp(O,.02,1.),sun=sunAt(P+d*.02);vec3 side=normalize(cross(v,vec3(0.,1.,0.)));
vec3 key=normalize(v*.78+vec3(0.,.66,0.)+side*.78),KEYC=vec3(1.02,.96,.92)*fill;float sv=sun*vis(d,ao,SUN),kv=mix(.35,1.,vis(d,ao,key));vec3 c;
if(M==2||M==12||M==15){                                                // hair, as strands
 vec3 t;vec3 up;float s,id,a=1.;if(M==2){t=n;up=d;float k=floor(U.x*256.+.03),x=clamp((U.x*256.-k)*1.172,0.,1.),vv=U.y,ns=T<.02?2.:10.;s=x*ns+.55*sin(vv*6.+k)*vv;float fw=fwidth(s);id=floor(s)+k*13.;float f=abs(fract(s)-.5)*2.,cut=.62+.42*h1(id),w=(1.06-.55*smoothstep(.55,1.,vv))*smoothstep(cut,cut-.22,vv)*(.72+.35*h1(id+3.))*smoothstep(0.,.10,min(x,1.-x)+.05);w*=smoothstep(-.02,.05,vv-.10*h1(id+5.));a=mix(clamp((w-f)/max(fw*1.6,.12)+.5,0.,1.),w*1.05,smoothstep(.5,1.4,fw));if(a<.12)discard;}
 else if(M==15){                                                 // the hair's body: fine noise drawn out along the way it is combed
  t=normalize(EV);up=n;vec3 e=normalize(EL);float fw=length(fwidth(H)),s1=0.,s2=0.;for(int i=-3;i<4;i++)s1+=n3(H*2.1+e*float(i)*1.7);for(int i=-2;i<3;i++)s2+=n3(H*.42+e*float(i)*1.5+7.);s1=clamp((s1/7.-.5)*3.4+.5,0.,1.);s2=clamp((s2/5.-.5)*3.+.5,0.,1.);s1=mix(s1,.5,smoothstep(.35,1.1,fw));float eg=length(EL)-.05;if(eg<.10+.80*s1)discard;id=floor(s1*9.);s=s1;ao*=(.55+.45*s2)*(.62+.55*s1);alb*=mix(.72,1.14,s1)*mix(.78,1.1,s2);t=normalize(t+up*(s1-.5)*.5);}
 else{vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 u1=dFdx(U),u2=dFdy(U);t=normalize(dp1*u2.x-dp2*u1.x+1e-9);t*=sign(dot(t,vec3(0.,-1.,0.))+1e-4);up=n;s=U.x*26.+2.5*n2(vec2(U.x*9.,U.y*22.));id=floor(s);t=normalize(t+n*.35*sin(U.y*70.+U.x*6.283)*close);ao*=.86+.14*sin(U.y*95.+U.x*12.566)*close;}
 if(dot(up,v)<0.)up=normalize(up-v*dot(up,v)*1.4);float r=M==15?s:h1(id+1.7);alb*=(.74+.52*r)*T*2.;if(M==15)alb=mix(alb,vec3(.25,.24,.23)*(.5+.6*s),pc.w);else if(r>1.-pc.w)alb=vec3(.25,.24,.23)*(.6+.6*h1(id+9.));float sh_=(r-.5)*.16;vec3 t1=normalize(t+up*(sh_-.06)),t2=normalize(t+up*(sh_+.10));
 c=alb*irr(up)*ao*1.05;vec3 tint=alb*2.4+.03;for(int i=0;i<2;i++){vec3 l=i==0?SUN:key,lc=i==0?SUNC*sv:KEYC*kv*.62;float nl=clamp((dot(up,l)+.35)/1.35,0.,1.),tl=dot(t,l),sd=sqrt(max(1.-tl*tl,0.));vec3 h=normalize(l+v);float a1=dot(t1,h),a2=dot(t2,h);float s1=pow(max(1.-a1*a1,1e-5),90.),s2=pow(max(1.-a2*a2,1e-5),16.);c+=lc*(alb*sd*nl*.95+(s1*.055+s2*.20*tint)*nl*sqrt(ao)*(M==15?.25+1.1*s:1.));}
 float rim=pow(max(1.-dot(up,v),1e-5),3.);c+=textureLod(env,boxed(P,reflect(-v,up),envC),4.6).rgb*(.022+.10*rim*tint)*ao;c+=alb*SUNC*sun*pow(max(dot(-v,SUN),1e-5),4.)*.8*rim*ao;o=vec4(c,strand>.5?a:1.);return;}
if(M==3){                                                       // eyes: a clear cornea over a sunken iris
 vec3 ev=normalize(EV);float rr=length(EL.xy),cor=smoothstep(6.5,5.7,rr);vec3 R=refract(-ev,normalize(vec3(EL.xy*1.45,EL.z)),.74);float tt=(9.6-EL.z)/min(R.z,-.2);vec2 ip=mix(EL.xy,EL.xy+R.xy*max(tt,0.),cor);float ir=length(ip)/5.85,an=atan(ip.y,ip.x);
 float fib=n2(vec2(an*11.,ir*2.2))*.6+n2(vec2(an*27.,ir*4.+3.))*.5;vec3 ic=pal[3].rgb*(.70+1.5*fib*smoothstep(.28,.62,ir));ic=mix(ic,ic*vec3(1.6,1.25,.75)+vec3(.012,.008,.003),smoothstep(.62,.38,ir)*.65);ic*=1.-.80*smoothstep(.76,1.0,ir);ic=mix(ic,vec3(.003),smoothstep(.43,.38,ir));
 float lat=clamp(rr/14.,0.,1.),vein=smoothstep(.62,.80,n2(EL.xy*vec2(.55,2.1)+7.*n2(EL.xy*.7)))*smoothstep(6.5,11.,rr);vec3 sc=mix(vec3(.47,.462,.455),vec3(.58,.40,.36),smoothstep(.80,1.1,lat)*.7);sc=mix(sc,vec3(.52,.20,.16),vein*.30);sc*=vec3(.94,1.,1.10);alb=mix(sc,ic,smoothstep(1.06,.95,ir)*step(rr,7.5));
 float ly=H.y-eyeC.y,lid=mix(4.6,-3.8,clamp(face.w,0.,1.)),s=smoothstep(lid+1.2,lid-5.2,ly);ao=mix(.32,1.,s)*mix(1.,.5,smoothstep(9.5,15.,abs(EL.x)));vec3 nn=normalize(mix(n,normalize(P-(P-n)),0.));
 float w=.35;c=alb*(irr(normalize(n+v*.4))*ao*.95+SUNC*sun*ao*clamp((dot(n,SUN)+w)/(1.+w),0.,1.)*.85+KEYC*ao*.80*clamp((dot(n,key)+.5)/1.5,0.,1.));
 vec3 r=reflect(-v,n);float nv=max(dot(n,v),0.),F=.03+.6*pow(max(1.-nv,1e-5),5.);c+=textureLod(env,boxed(P,r,envC),.8).rgb*F*mix(.45,1.,s);c+=SUNC*sun*ggx(n,v,SUN,.16)*.05*3.14*s;float g=smoothstep(.9835,.9880,dot(r,normalize(v*.55+vec3(0.,.62,0.)+side*.52)));c+=vec3(1.9,1.8,1.65)*g*s*(.35+fill)*mix(.35,1.,cor);o=vec4(c,1.);return;}
if(M==11){                                                      // inside the mouth
 float dep=smoothstep(40.,76.,H.z),op=clamp(face.x*1.6,0.,1.);if(T<.06){o=vec4(.012,.003,.003,1.)*.5;return;}float sp=.3;if(T<.2){alb=vec3(.30,.075,.065);dep=smoothstep(62.,84.,H.z)*.8;}else if(T<.36)alb=vec3(.42,.13,.12);else if(T<.6)alb=vec3(.40,.12,.11);else{alb=vec3(.60,.55,.46);sp=.5;}
 ao=dep*(.16+.62*op)*mix(1.,.55,smoothstep(8.,24.,abs(H.x)));c=alb*(irr(normalize(n+v))+KEYC*clamp(dot(n,key)*.5+.5,0.,1.)*.8+SUNC*sun*.35*max(dot(n,SUN),0.))*ao;c+=sp*(textureLod(env,boxed(P,reflect(-v,n),envC),1.6).rgb*.05+KEYC*ggx(n,v,key,.25)*.10)*ao;o=vec4(c,1.);return;}
if(M==0||M==10){                                                // skin
 float gl=.42,thin=smoothstep(.75,1.,T);vec3 nb=n;if(M==0){alb=pow(texture(colT,vec2(U.x,1.-U.y)).rgb,vec3(2.2))*.87;vec3 rl=texture(relT,vec2(U.x,1.-U.y)).rgb;gl=rl.b;vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 u1=dFdx(U),u2=dFdy(U);vec3 a=cross(dp2,n),b=cross(n,dp1);vec3 X=a*u1.x+b*u2.x,Y=a*u1.y+b*u2.y;vec2 q=(rl.rg*255.-127.5)/150.;
  vec3 po=texture(poreT,mat2(.8,.6,-.6,.8)*U*vec2(50.,35.)).rgb,pb=texture(poreT,U.yx*vec2(15.,21.)+.3).rgb;float pk=close*(1.-smoothstep(.62,.9,gl));q+=((po.rg*2.-1.)*.30+(pb.rg*2.-1.)*.12)*pk;alb*=mix(vec3(1.),mix(vec3(.80,.74,.72),vec3(1.07),po.b)*mix(vec3(.93,.90,.89),vec3(1.04),pb.b),pk);gl*=mix(1.,.55+.55*po.b,close);nb=normalize(n+normalize(X+1e-9)*q.x+normalize(Y+1e-9)*q.y);}
 else{vec2 q=H.xz/9.;alb*=.90+.22*n2(q)+.05*n2(q*7.);alb*=mix(vec3(1.),vec3(1.10,.80,.74),(T-.5)*1.6);if(T<.1){alb=mix(pal[0].rgb*1.05+vec3(.05,.02,.02),vec3(.8),.10);gl=.8;}nb=normalize(n+(vec3(n2(H.xz*1.7),n2(H.zy*1.7),n2(H.xy*1.7+5.))-.5)*.10*close);}
 vec3 aoc=pow(vec3(ao),vec3(1.12,1.30,1.36));vec3 nr=normalize(mix(nb,n,.7));c=alb*irr(normalize(mix(nr,d,.35)))*aoc*vec3(.76,.82,.92);
 for(int i=0;i<2;i++){vec3 l=i==0?SUN:key,lc=i==0?SUNC*sv*vec3(.86,.98,1.22):KEYC*kv*.92;vec3 w=vec3(.40,.17,.10),nl=vec3(dot(nr,l),mix(dot(nr,l),dot(nb,l),.6),dot(nb,l));vec3 df=clamp((nl+w)/((1.+w)*(1.+w)),0.,1.)*vec3(1.,1.,1.);df=pow(max(df,1e-5),vec3(1.,1.12,1.2));c+=alb*lc*df*mix(1.,ao,.35)*(i==0?1.:.86);
  float ro=mix(.66,.36,gl);float F=.030+.6*fres(v,l);c+=lc*(ggx(nb,v,l,ro)*.72+ggx(nb,v,l,ro*.60)*.28)*3.14159*F*(.06+.60*gl)*ao*(i==0?.55:.38);}
 c+=alb*SUNC*sun*thin*vec3(.42,.12,.07)*pow(clamp(dot(-n,SUN)*.8+.2,1e-5,1.),1.5);float nv=max(dot(nb,v),.02);c+=textureLod(env,boxed(P,reflect(-v,nb),envC),mix(4.6,2.8,gl)).rgb*(.014+.22*pow(max(1.-nv,1e-5),5.))*(.3+gl)*ao*ao;c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.90);o=vec4(c,1.);return;}
// cloth and everything made of stuff. The palette's fourth number picks the weave.
float rough=.85,F0=.035,sheen=.35,met=0.;int k=int(pc.w+.5);alb*=T*2.;vec2 m=U*1300.;vec3 bump=vec3(0.);float fd=1.;
if(M==6||M==8||M==5||M==13||M==16){sheen=0.;rough=M==5?.5:M==13?.24:M==16?.30:.42;F0=.045;if(M==13){met=1.;}}
else{vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 u1=dFdx(m),u2=dFdy(m);vec3 a=cross(dp2,n),b=cross(n,dp1);vec3 X=normalize(a*u1.x+b*u2.x+1e-9),Y=normalize(a*u1.y+b*u2.y+1e-9);float px=max(length(u1),length(u2));vec2 g=vec2(0.);float fz=n2(m*.16)*.6+n2(m*.5)*.4;
 if(k==1||k==2){vec2 ce=k==1?vec2(4.6,3.6):vec2(6.4,3.4);fd=smoothstep(ce.y*.75,ce.y*.22,px);vec2 q=m/ce;float ax=(fract(q.x)-.5)*2.;q.y+=abs(ax)*.62;float ry=fract(q.y)*2.-1.;float hx=1.-ax*ax,hy=1.-ry*ry;float ht=sqrt(max(hx,0.))*.55+.45*hy;float dv=smoothstep(.0,.35,abs(ax))*smoothstep(1.,.78,abs(ax));g=vec2(-sign(ax)*(abs(ax)-.5)*1.5,-ry*.95)*fd*(k==2?1.15:1.);alb*=mix(1.,.52+.62*dv*(.45+.55*hy),fd*.9);if(k==2){float rb=cos(m.x/ce.x*3.14159);alb*=.84+.16*rb;g.x-=sin(m.x/ce.x*3.14159)*.55;}ao*=mix(1.,.80+.2*ht,fd);sheen=.55;rough=.92;}
 else if(k==3){fd=smoothstep(2.6,.6,px);g=(vec2(n2(m*1.3),n2(m*1.3+9.))-.5)*.55*fd+(vec2(n2(m*.22),n2(m*.22+5.))-.5)*.22;alb*=.86+.22*fz;sheen=.75;rough=.95;}
 else if(k==4){n=normalize(n+(vec3(n3(H*.05),n3(H*.05+9.),n3(H*.05+17.))-.5)*.17);rough=.78;F0=.05;sheen=.12;fd=smoothstep(1.4,.4,px);alb*=1.-.08*fd*step(.5,fract(m.x*.5))*step(.5,fract(m.y*.5));}
 else if(k==5||k==6){fd=smoothstep(1.3,.35,px);float tw=sin((m.x+m.y)*(k==5?3.4:2.6));alb*=mix(1.,.86+.16*tw,fd);if(k==5)alb=mix(alb,alb*1.35+.012,smoothstep(.5,.95,n2(m*vec2(1.6,.20)))*.5);g=vec2(tw)*.10*fd;alb*=.92+.14*fz;sheen=.22;rough=.82;}
 else if(k==7){float q=n2(m*.55);g=(vec2(n2(m*.55+1.),n2(m*.55+8.))-.5)*.5*smoothstep(4.,1.,px);alb*=.80+.35*q;rough=.46;F0=.045;sheen=.0;}
 else{fd=smoothstep(1.1,.3,px);g=vec2(sin(m.x*7.),sin(m.y*7.))*.10*fd;alb*=.95+.08*fz;sheen=.2;rough=.8;}
 bump=X*g.x+Y*g.y;n=normalize(n+bump*(M==7?.7:1.));}
float nv=max(dot(n,v),.03);vec3 dif=alb*(1.-met),f0=mix(vec3(F0),alb,met);c=dif*irr(normalize(mix(n,d,.3)))*ao;
for(int i=0;i<2;i++){vec3 l=i==0?SUN:key,lc=i==0?SUNC*sv:KEYC*kv*.9;float nl=clamp((dot(n,l)+.12)/1.12,0.,1.);c+=dif*lc*nl*mix(1.,ao,.4)+f0*lc*3.14159*ggx(n,v,l,max(rough,.2))*ao*(1.+6.*fres(v,l));c+=sheen*mix(dif,vec3(dot(dif,vec3(.33))),.3)*lc*pow(max(1.-nv,1e-5),2.5)*.55*clamp(dot(n,l)*.6+.4,0.,1.)*ao;}
c+=sheen*dif*irr(n)*pow(max(1.-nv,1e-5),3.)*ao*1.1;c+=textureLod(env,boxed(P,reflect(-v,n),envC),rough*6.5).rgb*(f0+(max(vec3(1.-rough),f0)-f0)*pow(max(1.-nv,1e-5),5.))*ao*(met>.5?1.1:.7);o=vec4(c,1.);}`;

export { Person } from './motion.js';
