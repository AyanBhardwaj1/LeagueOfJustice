// The office floors: baked light, box-projected reflections, skyline, glass, sun shafts, screens and people. Only the floor you are on is drawn;
// it and the one before stay in memory. A floor is a room (assets/, assets/floors) in the colours of its style (styles.js) with up to seven people (seating.js).
import { FULL } from '../engine/gl.js';
import { m4, v3 } from '../engine/math.js';
import { BOT_VS, BOT_FS } from './bots.js';
import { createCity } from './city.js';
import { CAST } from './cast.js';
import { seating, SLOTS } from './seating.js';
import { STYLES } from './styles.js';
import { personMesh, peopleProgram, drawPeople } from './people.js';

const ROOM = `const vec3 RMIN=vec3(0.,0.,-15.),RMAX=vec3(24.,3.7,0.);const vec3 SUN=normalize(vec3(.80,.27,-.55));uniform vec3 SUNC;uniform vec4 rl0,rl1;   // the sun as it is now, and how the light outside has changed since the room was baked: see citylight.js
vec3 boxed(vec3 p,vec3 r,vec3 c){vec3 q=clamp(p,RMIN+.02,RMAX-.02);vec3 a=(RMAX-q)/r,b=(RMIN-q)/r,m=max(a,b);float d=min(m.x,min(m.y,m.z));return q+r*d-c;}
// How much direct sun reaches p, worked out from the window frame itself.
float sunAt(vec3 p){float tx=(24.-p.x)/SUN.x,tz=(p.z+15.)/-SUN.z;float t=min(tx,tz);if(t<0.)return 0.;vec3 h=p+SUN*t;float s=.012+t*.010;
float v=smoothstep(.10-s,.10+s,h.y)*(1.-smoothstep(3.56-s,3.56+s,h.y));v*=1.-smoothstep(.05+s,.03-s,abs(h.y-2.75))*.9;
float a=tx<tz?mod(-h.z+1.25,2.5)-1.25:mod(h.x+1.2,2.4)-1.2;v*=smoothstep(.055-s,.055+s,abs(a));float c=max(abs(h.x-24.),abs(h.z+15.));return v*smoothstep(.28-s,.28+s,c);}
// The light was baked with a low evening sun. At another hour its share is taken out and the rest takes the colour of the sky near the glass and of the lamps further in.
vec3 roomLight(vec3 l,vec3 p,vec3 n){if(rl1.w<.5)return l;float s=clamp(min(2.39*max(dot(n,SUN),0.)*sunAt(p+n*.01),l.r-.18)/max(l.r,.001),0.,.85),w=exp(-max(min(24.-p.x,p.z+15.),0.)*.16);
vec3 d=l*s,r=l-d;float k=dot(r,vec3(.35,.5,.15));return d*rl1.rgb+r*rl0.rgb*mix(1.,.55+.6*w,rl0.w)+vec3(1.16,.86,.56)*k*rl0.w*mix(1.05,.62,w);}`;
const SKYF = `uniform samplerCube sky;vec3 skyAt(vec3 d){return texture(sky,d).rgb;}`;          // the city, taken once for the reflections

const STATIC_VS = `layout(location=0) in vec3 aP;layout(location=1) in uint aM;layout(location=2) in vec4 aN;layout(location=3) in vec2 aU;layout(location=4) in vec4 aL;
uniform mat4 vp;uniform vec3 lo,hi;out vec3 P,N;out vec2 U;out vec4 L;flat out int M;
#ifdef LIFT
uniform float slide;
#endif
void main(){P=mix(lo,hi,aP);N=aN.xyz;U=aU/512.;L=aL;M=int(aM);
#ifdef LIFT
if(M==37)P.x-=slide;else if(M==38)P.x+=slide;       // the two halves of the door
#endif
gl_Position=vp*vec4(P,1.);}`;
const STATIC_FS = `${ROOM}
#ifdef LIFT
uniform samplerCube envB;uniform float pass;const vec3 CLO=vec3(1.65,0.,.28),CHI=vec3(3.55,2.5,1.98),CC=vec3(2.6,1.25,1.13);
#define CABIN (P.z>.13)
vec3 around(vec3 P,vec3 r,vec3 c,samplerCube e,float l){if(!CABIN)return textureLod(e,boxed(P,r,c),l).rgb;vec3 q=clamp(P,CLO+.02,CHI-.02),m=max((CHI-q)/r,(CLO-q)/r);return textureLod(envB,q+r*min(m.x,min(m.y,m.z))-CC,l*.8).rgb;}
#define ENV(P,r,l) around(P,r,envC,env,l)
#else
#define CABIN false
#define ENV(P,r,l) textureLod(env,boxed(P,r,envC),l).rgb
#endif
uniform sampler2D lm;uniform sampler2DArray surf;uniform samplerCube env;uniform vec4 mA[48],mB[48];uniform vec3 eye,envC;uniform int vlit;uniform float lmax,refl,time;
in vec3 P,N;in vec2 U;in vec4 L;flat in int M;out vec4 o;
void main(){vec4 A=mA[M],B=mB[M];vec3 n=normalize(N),v=normalize(eye-P);vec3 g=normalize(cross(dFdx(P),dFdy(P)));if(dot(g,v)<0.)g=-g;if(dot(n,g)<0.)n=-n;
// thin metal shells are smoothed across their rims; trust the real surface where the two disagree, or reflections fold
if(B.x>.5)n=normalize(mix(g,n,smoothstep(.45,.92,dot(n,g))));
vec3 l=vlit==1?L.rgb:texture(lm,vec2(L.x,1.-L.y)).rgb;l=l*l*lmax;if(!CABIN)l=roomLight(l,P,n);
// 42: the small lamps on the machines in the server room, each row at its own pace
if(B.y>0.){float k=1.;if(M==42){float q=fract(sin(dot(floor(vec2((P.x-19.42)/.66,(P.y-.14)/.095)),vec2(12.9,78.2)))*437.5);k=mix(.25,1.,step(.4,fract(time*(.25+q*.9)+q+P.x*9.)));}o=vec4(A.rgb*B.y*k,1.);return;}
vec2 W=M==2?U.yx:U;vec2 uv=W/B.w;vec4 s=texture(surf,vec3(uv,B.z));vec3 alb=A.rgb;float rough=A.w;
if(B.z>.5){alb*=s.r/.7;rough=clamp(rough+(s.a-.5)*(M==0?.35:.9),.06,1.);
vec3 dp1=dFdx(P),dp2=dFdy(P);vec2 d1=dFdx(W),d2=dFdy(W);vec3 a=cross(dp2,n),b=cross(n,dp1);vec3 T=a*d1.x+b*d2.x,Bt=a*d1.y+b*d2.y;float k=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-12));
vec2 q=s.gb*2.-1.;float far=1./(1.+dot(eye-P,eye-P)*.035);n=normalize(n+(T*q.x+Bt*q.y)*k*(M==0?.30:.55)*far);rough=mix(clamp(rough+.10,0.,1.),rough,far);}
// grain finer than a pixel would sparkle, so widen the highlights and reflections by how fast the surface turns
vec3 dx=dFdx(n),dy=dFdy(n);float a2=min(pow(max(rough,.12),4.)+min(dot(dx,dx)+dot(dy,dy),.30),1.);
if(B.z>.5)rough=max(rough,pow(a2,.25));float nv=max(dot(n,v),.02);vec3 F0=mix(vec3(.04),alb,B.x);vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);
vec3 dif=alb*(1.-B.x*refl)*l;float lum=dot(l,vec3(.3,.6,.1));float occ=clamp(lum*3.2+.04,0.,1.);occ=mix(occ,max(occ,.75),B.x);
vec3 r=reflect(-v,n);vec3 e=ENV(P,r,rough*6.5+(M==0?.9:0.));if(M==0)e*=2.2/max(2.2,max(e.r,e.g));
// direct sun highlight, only where the bake says sun lands
vec3 h=normalize(SUN+v);float nh=max(dot(n,h),0.),nl=max(dot(n,SUN),0.);float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));
vec3 sun=SUNC*3.14159*F*D*nl/(4.*max(nv*nl,.05)+.05)*(CABIN?0.:sunAt(P+n*.01));
o=vec4(dif+refl*(e*F*occ+min(sun,vec3(14.))*step(.12,lum)),1.);
#ifdef LIFT
if(pass>=0.&&CABIN&&(M==37||M==38)&&N.z>.5){float g=exp(-abs(P.x-2.6)*110.),k=fract((P.y+pass)/3.7);o.rgb+=vec3(1.,.80,.55)*g*smoothstep(.0,.08,k)*smoothstep(.62,.50,k)*2.6;}       // the light of the floors you pass, in the gap of the doors
#endif
}`;

const SKY_FS = `${SKYF}uniform mat4 ivp;uniform vec3 eye;in vec2 uv;out vec4 o;void main(){vec4 a=ivp*vec4(uv*2.-1.,1.,1.);o=vec4(skyAt(normalize(a.xyz/a.w-eye)),1.);}`;

const GLASS_VS = `uniform mat4 vp;uniform vec3 c,ux,uy;out vec3 P;out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;P=c+ux*q.x+uy*q.y;gl_Position=vp*vec4(P,1.);}`;
const GLASS_FS = `${ROOM}uniform samplerCube env;uniform vec3 eye,envC,nrm;in vec3 P;in vec2 q;out vec4 o;
void main(){vec3 v=normalize(eye-P);vec3 n=dot(nrm,v)<0.?-nrm:nrm;float f=.045+.8*pow(1.-max(dot(n,v),0.),5.);vec3 e=textureLod(env,boxed(P,reflect(-v,n),envC),.6).rgb;o=vec4(e*f+vec3(.004,.006,.006),f*.55+.03);}`;

const SCREEN_FS = `uniform sampler2D img;uniform float gain,mask,op;uniform vec3 tint;in vec3 P;in vec2 q;out vec4 o;void main(){vec2 t=q*.5+.5;vec4 c=texture(img,vec2(t.x,1.-t.y));vec3 l=pow(c.rgb,vec3(2.2))*gain*tint;if(mask>2.5){o=vec4(l*c.a,c.a)*op;return;}if(mask>1.5){o=vec4(l,c.a)*op;return;}if(mask>.5){o=vec4(l*c.a,0.);return;}
o=vec4(l+vec3(.004,.005,.007),1.);}`;

const SHAFT_FS = `${ROOM}uniform sampler2D depth;uniform mat4 ivp;uniform vec3 eye;uniform float time;in vec2 uv;out vec4 o;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float z=texture(depth,uv).r;vec4 a=ivp*vec4(uv*2.-1.,z*2.-1.,1.);vec3 p=a.xyz/a.w,d=p-eye;float L=min(length(d),17.);d=normalize(d);
float j=ign(gl_FragCoord.xy),s=0.;const int N=22;float st=L/float(N);for(int i=0;i<N;i++){vec3 q=eye+d*st*(float(i)+j);if(q.x>23.9||q.z<-14.9||q.x<0.||q.z>0.)break;s+=sunAt(q)*(.75+.25*sin(q.x*1.3+q.y*2.1+time*.12)*sin(q.z*1.1-time*.09));}
float m=dot(d,SUN);float ph=.32+1.9*pow(max(m*.5+.5,0.),7.);o=vec4(SUNC*s*st*.0040*ph,1.);}`;
const BLUR_FS = `uniform sampler2D src;uniform vec2 px;in vec2 uv;out vec4 o;void main(){vec3 c=vec3(0.);for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++)c+=texture(src,uv+(vec2(x,y)-.5)*px).rgb;o=vec4(c/16.,1.);}`;
const MOTE_VS = `${ROOM}uniform mat4 vp;uniform vec3 eye;uniform float time,ph;out float A;float h(float n){return fract(sin(n)*43758.5453);}
void main(){float i=float(gl_VertexID);vec3 s=vec3(h(i),h(i+31.7),h(i+77.1));vec3 bx=vec3(9.,3.6,9.);vec3 p=s*bx+vec3(sin(time*.11+i)*.3,-time*.018+sin(time*.17+i*2.)*.12,cos(time*.09+i*1.7)*.3);vec3 b=eye-bx*.5;b.y=0.;p=b+mod(p-b,bx);
gl_Position=vp*vec4(p,1.);float d=distance(p,eye);A=sunAt(p)*SUNC.r/2.39*step(p.z,0.)*smoothstep(.35,1.1,d)*smoothstep(4.6,2.2,d)*(.35+.65*h(i+5.));gl_PointSize=clamp(ph*.0035/d,1.,5.);}`;
const MOTE_FS = `in float A;out vec4 o;void main(){float r=length(gl_PointCoord-.5);float a=A*smoothstep(.5,.1,r);o=vec4(vec3(1.,.68,.40)*a*1.1,0.);}`;

// The first room was built with a closed lift in the wall. This takes the place of the door out of its triangles: [x0, x1] wide, up to y1, between z0 and z1.
function openWall(b, { lo, hi }, [x0, x1, y1, z0, z1]) {
  const n0 = b.nv, old = b.verts, S = b.stride, V = [], dv = new DataView(old.buffer, old.byteOffset, old.byteLength), at = i => { const o = i*S, q = k => dv.getUint16(o+k*2, true)/65535; return { p: [0, 1, 2].map(k => lo[k]+q(k)*(hi[k]-lo[k])), m: dv.getUint16(o+6, true), n: [8, 9, 10, 11].map(k => dv.getInt8(o+k)), u: [12, 14].map(k => dv.getInt16(o+k, true)), l: [16, 18].map(k => dv.getUint16(o+k, true)) }; };
  const keep = [], ix = b.index, X = new Float32Array(n0*3); for (let i = 0; i < n0; i++) for (let k = 0; k < 3; k++) X[i*3+k] = lo[k]+dv.getUint16(i*S+k*2, true)/65535*(hi[k]-lo[k]);
  const mix = (a, b, t) => { const f = (x, y) => x.map((v, k) => v+(y[k]-v)*t); return { p: f(a.p, b.p), m: a.m, n: f(a.n, b.n), u: f(a.u, b.u), l: f(a.l, b.l) }; };
  const halves = (poly, side) => { const a = [], b = []; poly.forEach((v, i) => { const w = poly[(i+1)%poly.length], d = side(v.p), e = side(w.p); (d >= 0 ? a : b).push(v); if (d*e < 0) { const m = mix(v, w, d/(d-e)); a.push(m); b.push(m); } }); return [a, b]; };
  const out = poly => { if (poly.length < 3) return; const f = V.length; V.push(...poly); for (let i = 2; i < poly.length; i++) keep.push(n0+f, n0+f+i-1, n0+f+i); };
  for (let t = 0; t < ix.length; t += 3) { const c = [ix[t], ix[t+1], ix[t+2]], r = k => c.map(i => X[i*3+k]), x = r(0), y = r(1), z = r(2); if (Math.min(...x) >= x1 || Math.max(...x) <= x0 || Math.min(...y) >= y1 || Math.min(...z) < z0 || Math.max(...z) > z1) { keep.push(...c); continue; }
    let poly = c.map(at), o; for (const side of [p => x0-p[0], p => p[0]-x1, p => p[1]-y1]) { [o, poly] = halves(poly, side); out(o); if (!poly.length) break; } }
  const verts = new Uint8Array((n0+V.length)*S); verts.set(old); const w = new DataView(verts.buffer); V.forEach((v, i) => { const o = (n0+i)*S; v.p.forEach((x, k) => w.setUint16(o+k*2, Math.round((x-lo[k])/(hi[k]-lo[k])*65535), true)); w.setUint16(o+6, v.m, true); v.n.forEach((x, k) => w.setInt8(o+8+k, Math.round(x))); v.u.forEach((x, k) => w.setInt16(o+12+k*2, Math.round(x), true)); v.l.forEach((x, k) => w.setUint16(o+16+k*2, Math.round(x), true)); });
  return { ...b, nv: n0+V.length, verts, index: new Uint32Array(keep) };
}
// Other clothes and hair for somebody whose model is already in use elsewhere: shade 0 is the model as it was made.
const CLOTH = [[1, 0], [9, .33], [14, .33], [4, .6], [5, .1]], TONES = [[.33, .055, .045], [.045, .10, .22], [.055, .16, .10], [.42, .26, .075], [.17, .055, .16], [.30, .31, .32], [.52, .46, .37], [.045, .17, .19]], HAIRS = [[.022, .014, .010], [.075, .038, .018], [.19, .085, .035], [.012, .011, .012], [.27, .17, .085]];
export function dressed(palette, shade, seed = 0) { if (!shade) return palette; const p = palette.map(c => [...c]), k = shade*3+seed; for (const [i, dark] of CLOTH) { const t = TONES[(k+i)%TONES.length], w = p[i][3]; p[i] = [...t.map(x => x*(1-dark*.75)), w]; } p[4] = [...[[.045, .06, .095], [.10, .085, .065], [.035, .035, .040], [.19, .16, .12]][k%4], p[4][3]]; const h = HAIRS[k%HAIRS.length]; if (palette[2][3] < .1) for (const i of [2, 12, 15]) p[i] = [...h, p[i][3]]; return p; }

const TILE = [1, 2, 1, 2, 3, .5, .3, .5, 2.2], ENVC = [13.6, 1.75, -9.9], DOOR = [1.8, 3.4, 2.42, -.12, .25], GLASS = [[[12, 1.85, -15.04], [12, 0, 0], [0, 1.85, 0], [0, 0, 1]], [[24.04, 1.85, -7.5], [0, 0, 7.5], [0, 1.85, 0], [1, 0, 0]], [[2, 1.4, -9.2], [2, 0, 0], [0, 1.38, 0], [0, 0, 1]], [[5.4, 1.4, -13.1], [0, 0, 1.9], [0, 1.38, 0], [1, 0, 0]]];
const glow = style => [1, 3, 5].map(i => (parseInt((STYLES[style]?.accent ?? '#ffb469').slice(i, i+2), 16)/255)**1.6);
const breath = () => new Promise(r => setTimeout(r, 0)), sigOf = f => [f.key, f.room, f.style, ...SLOTS.map(s => f.seats?.[s] ?? '')].join('|');

// status(): the live status. roomy(): is there memory for the floor before this one? S.show(n) brings a floor, S.fetch(n) only loads it.
export async function loadScene(G, L, base, { status = () => ({ agents: {} }), roomy = () => true } = {}) {
  const { gl } = G, A = base; let city, clock = 0, liftMesh, cabin;
  const [people, liftM] = await Promise.all([L.json(A+'people/people.json'), L.json(A+'floors/lift.json')]), models = Object.keys(people.people);
  const pr = { stat: G.program('static', STATIC_VS, STATIC_FS), lift: G.program('lift', `#define LIFT\n${STATIC_VS}`, `#define LIFT\n${STATIC_FS}`), sky: G.program('sky', FULL, SKY_FS), glass: G.program('glass', GLASS_VS, GLASS_FS), screen: G.program('screen', GLASS_VS, SCREEN_FS), people: peopleProgram(G, ROOM), shaft: G.program('shaft', FULL, SHAFT_FS), blur: G.program('blur', FULL, BLUR_FS), mote: G.program('mote', MOTE_VS, MOTE_FS), bot: G.program('bot', BOT_VS, BOT_FS(ROOM)) };
  const stat = (b, vlit) => G.mesh(b.verts, b.index, 20, [[0, 3, gl.UNSIGNED_SHORT, true, 0], [1, 1, gl.UNSIGNED_SHORT, false, 6, true], [2, 4, gl.BYTE, true, 8], [3, 2, gl.SHORT, false, 12], vlit ? [4, 4, gl.UNSIGNED_BYTE, true, 16] : [4, 2, gl.UNSIGNED_SHORT, true, 16]]);
  // ---- what stays for the whole visit
  const shared = Promise.all([breath().then(async () => { city = S.city = createCity(G); city.set({}); await city.ready; tint(); city.on(() => { for (const p of packs) if (p.lit) p.up = city.up(p.floor.n, p.top); tint(); S.relight(); }); }), surfaces(G, L, A), L.bin(A+'floors/lift.bin', liftM.bytes ?? 4.2e5).then(b => { liftMesh = stat(b, true); })]); shared.catch(() => {});
  const tint = () => { for (const k in pr) G.use(pr[k], city.room); };          // the light outside, for everything in the room
  // the table of materials in the colours of a style
  const tables = (list, style) => { const mA = new Float32Array(192), mB = new Float32Array(192), own = STYLES[style]?.mats ?? {}; [...list.map((m, i) => ({ at: i, ...m, color: own[m.name] ?? m.color })), ...liftM.materials].forEach(m => { mA.set([...m.color, m.rough], m.at*4); mB.set([m.metal, m.emit, m.tex, TILE[m.tex]], m.at*4); }); return { mA, mB }; };
  const drawStatic = (P, vp, eye, env, refl) => { const { meta, M, lm } = P.room;
    G.use(pr.stat, { vp, eye, lo: meta.bounds.lo, hi: meta.bounds.hi, surf: G.surf, env, mA: P.mA, mB: P.mB, envC: ENVC, lmax: meta.lmax, refl, time: clock });
    G.set(pr.stat, { lm: lm.floor, vlit: 0 }); M.floor.draw(); G.set(pr.stat, { lm: lm.room }); M.room.draw(); G.set(pr.stat, { vlit: 1 }); M.props.draw(); };
  const drawSky = (vp, eye, far) => { gl.depthFunc(gl.LEQUAL); gl.depthMask(false); G.use(pr.sky, { sky: far, ivp: m4.inv(vp), eye }); G.full(); gl.depthMask(true); gl.depthFunc(gl.LESS); };
  // the living city behind the glass, seen from this floor's height, with its lights and the weather
  const look = { up: 0, panes: null }, outlook = (P, vp, eye, time, ph) => { clock = time; look.up = P.up; look.panes = P.room.panes; city.draw(vp, m4.inv(vp), eye, time, look); city.lights(vp, eye, time, ph, look); };
  // cabin and doors, in the same materials on every floor. env: the reflections of the room in front
  const cabinet = tables([], ''), drawLift = (vp, eye, env, refl = 1) => { G.use(pr.lift, { vp, eye, lo: liftM.bounds.lo, hi: liftM.bounds.hi, surf: G.surf, env, envB: cabin ?? none, mA: cabinet.mA, mB: cabinet.mB, envC: ENVC, lmax: 6, refl, vlit: 1, slide: S.lift.open*.80, pass: S.lift.pass ?? -1 }); liftMesh.draw(); };
  // ---- capture cube maps: one for reflections, a tiny one per desk for the light on each person
  const FACES = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
  const cube = (N, mips) => { const t = { tex: gl.createTexture(), target: gl.TEXTURE_CUBE_MAP }; gl.bindTexture(t.target, t.tex); for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.texParameteri(t.target, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(t.target, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
  const none = cube(1), fbo = gl.createFramebuffer();
  const capture = (pos, N, read, draw) => {
    const t = cube(N, !read), rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); gl.viewport(0, 0, N, N); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 1); const out = [];
    FACES.forEach(([f, u], i) => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X+i, t.tex, 0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); draw(m4.mul(m4.perspective(Math.PI/2, 1, .05, 100), m4.view(pos, f, u)), pos); if (read) { const px = new Float32Array(N*N*4); gl.readPixels(0, 0, N, N, gl.RGBA, gl.FLOAT, px); out.push(px); } });
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X, null, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteRenderbuffer(rb); if (read) { gl.deleteTexture(t.tex); return out; } gl.bindTexture(t.target, t.tex); gl.generateMipmap(t.target); return t; };
  const outside = P => capture(ENVC, 256, false, (vp, eye) => city.draw(vp, m4.inv(vp), eye, clock, { up: P.up })), inside = (P, far) => (vp, pos) => { drawStatic(P, vp, pos, none, 0); drawSky(vp, pos, far); }, around = (P, far) => capture(ENVC, 256, false, inside(P, far));
  const probe = (P, d) => { const N = 16, c = Array.from({ length: 9 }, () => [0, 0, 0]); let W = 0;
    capture([d.seat[0], 1.25, d.seat[2]], N, true, inside(P, P.light.far)).forEach((px, fi) => { const [f, u] = FACES[fi], z = v3.mul(f, -1), x = v3.norm(v3.cross(u, z)), y = v3.cross(z, x);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (i+.5)/N*2-1, b = (j+.5)/N*2-1, w = Math.pow(1+a*a+b*b, -1.5), d = v3.norm([f[0]+x[0]*a+y[0]*b, f[1]+x[1]*a+y[1]*b, f[2]+x[2]*a+y[2]*b]), k = (j*N+i)*4; W += w; const Y = [1, d[1], d[2], d[0], d[0]*d[1], d[1]*d[2], 3*d[2]*d[2]-1, d[0]*d[2], d[0]*d[0]-d[1]*d[1]]; for (let q = 0; q < 9; q++) for (let e = 0; e < 3; e++) c[q][e] += Math.min(px[k+e], 12)*w*Y[q]; } });
    // cosine-convolved, divided by pi to match the bake's units
    const K = [1, 2, 2, 2, 15/4, 15/4, 5/16, 15/4, 15/16]; return new Float32Array(c.flatMap((v, q) => v.map(e => e/W*K[q]))); };

  // ---- rooms and models, each loaded once however many floors ask for it
  const rooms = new Map(), meshes = new Map(), lights = new Map(), once = (map, key, make) => { let p = map.get(key); if (!p) { p = make(); map.set(key, p); p.catch(() => map.get(key) === p && map.delete(key)); } return p; };
  const room = name => once(rooms, name, async () => { const dir = name === 'studio' ? A : `${A}floors/${name}/`, meta = await L.json(dir+'office.json'), k = meta.bytes ?? [640, 1.05e6, 5.05e6, 8.8e4, 2.6e5];
    const [f, r, p, fi, ri] = await Promise.all([L.bin(dir+'floor.bin', k[0]), L.bin(dir+'room.bin', k[1]), L.bin(dir+'props.bin', k[2]), L.image(dir+'floor.webp', k[3]), L.image(dir+'room.webp', k[4])]); await breath();
    const M = { floor: stat(f), room: stat(meta.lift ? r : openWall(r, meta.bounds, DOOR)) }; await breath(); M.props = stat(p, true); await breath(); const lm = { floor: G.imageTex(fi, { mips: true }), room: G.imageTex(ri) }; fi.close(); ri.close();
    return { name, meta, M, lm, glass: meta.glass ?? GLASS, panes: (meta.glass ?? GLASS).filter(([c]) => c[0] > 23.9 || c[2] < -14.9), free() { for (const m of Object.values(M)) m.free(); G.free(lm.floor); G.free(lm.room); } }; });
  const model = look => once(meshes, look, async () => { const b = await L.bin(`${A}people/${look}.bin`, 1.4e6); await breath(); const m = personMesh(G, b, people.people[look]); await m.ready; return m; });
  // Which model somebody gets: their own if it is there and nobody on the floor has it, otherwise a free one. It stays theirs.
  const wears = new Map();
  function looks(f) { const out = {}, used = new Set(), take = (id, l) => { out[id] = l; used.add(l); wears.set(id, l); }, own = id => CAST[id]?.look ?? id; for (const pass of [id => wears.get(id), own]) for (const id of f.ids) if (!out[id]) { const l = pass(id); if (people.people[l] && !used.has(l)) take(id, l); }
    for (const id of f.ids) if (!out[id]) { let h = 0; for (const c of id) h = (h*31+c.charCodeAt(0))>>>0; const free = models.filter(l => !used.has(l)), l = (free.length ? free : models)[h%(free.length || models.length)]; take(id, l); } return out; }
  const shadeOf = (id, look) => { const c = CAST[id] ?? {}; if ((c.look ?? id) === look) return c.shade ?? 0; let h = 0; for (const x of id) h = (h*31+x.charCodeAt(0))>>>0; return 1+h%5; };

  // ---- floors
  const own = [], packs = [], heard = new Set(); let turn = 0, plan = seating(status());
  const S = { people, cast: {}, ids: [], meta: { desks: {}, collide: [] }, M: null, env: null, city: null, pr, now: null, floor: null, place: null, floors: [], where: plan.where, top: 1, lift: { open: 0, only: false, signs: [] },
    // somebody else's floor, such as the lobby: { n, name, teams, ids, load }
    add(f) { own.push({ key: `own ${f.n}`, teams: [], ids: [], seats: {}, ...f }); own.sort((a, b) => a.n-b.n); count(); },
    at: n => S.floors.find(f => f.n === n) ?? null, floorOf: id => S.where[id]?.floor ?? null,
    onFloor(fn) { heard.add(fn); return () => heard.delete(fn); },
    fetch: n => ready(S.at(n)), async show(n) { const P = await ready(S.at(n)); set(P); return P.floor; },
    // The status changed: somebody may have come or left. Everybody else stays where they are.
    replan() { plan = seating(status()); S.where = plan.where; count(); const from = S.floor?.key, f = S.floor && (S.floors.find(f => f.key === from) ?? (S.floor.load ? null : S.floors.at(-1))); /* a floor that is gone: on to the top one */ if (!f) return; if (sigOf(f) !== S.now.sig) { ready(f).then(P => { if (S.floor?.key === from && sigOf(S.floors.find(q => q.key === f.key) ?? {}) === P.sig) set(P, true); }, () => {}); } else if (f.n !== S.floor.n || f.name !== S.floor.name || S.now.top !== S.top) { S.now.floor = S.floor = f; S.now.top = S.top; S.meta.sign = signOf(f); heard.forEach(fn => fn(f, { same: true, name: true })); } },
    // Reflections and the light on everybody once more, after the light outside has changed
    async relight() { const P = S.now; for (const [k, v] of [...lights]) if (k !== P?.lit) { lights.delete(k); v.then(x => x.free(), () => {}); } if (!P) return; if (P.place) { await P.place.relight?.(); return; } const E = P.light, was = E.env; G.free(E.far); E.far = outside(P); E.env = around(P, E.far); for (const p of packs) if (p.light === E) p.env = E.env; if (S.now.light === E) S.env = E.env; G.free(was); for (const s in E.sh) { await breath(); if (S.now?.light !== E) return; E.sh[s].set(probe(P, P.room.meta.desks[s])); } } };
  const signOf = f => f.load || f.key === 'main' ? undefined : [f.name.toUpperCase(), `FLOOR ${f.n}`, glow(f.style)];       // the glowing letters on the dark wall
  const count = () => { S.floors = [...own, ...plan.floors]; S.top = S.floors.at(-1)?.n ?? 1; }; count();
  const ready = f => { if (!f) return Promise.reject(new Error('There is no such floor.')); const sig = sigOf(f); let P = packs.find(p => p.sig === sig); if (!P) { P = { sig, floor: f, top: S.top, up: 0, looks: f.load ? {} : looks(f) }; packs.push(P); P.ready = build(P).then(() => { P.done = true; return P; }); P.ready.catch(() => { const i = packs.indexOf(P); if (i >= 0) packs.splice(i, 1); }); } else if (P.done && P.lit && !lights.has(P.lit)) P.ready = lightUp(P); P.used = ++turn; P.floor = f; return P.ready; };
  async function build(P) { const f = P.floor; if (f.load) { const [place] = await Promise.all([f.load(), shared]); P.place = place; P.env = place.env; Object.assign(P, tables(place.meta.materials ?? [], '')); return; }
    const [R, , ...ms] = await Promise.all([room(f.room), shared, ...Object.values(P.looks).map(model)]); P.room = R; P.mesh = Object.fromEntries(Object.values(P.looks).map((l, i) => [l, ms[i]])); Object.assign(P, tables(R.meta.materials, f.style)); await breath(); if (!cabin) cabin = capture([2.6, 1.25, 1.13], 128, false, (vp, eye) => drawLift(vp, eye, none, 0));
    await lightUp(P); }
  // the light and the reflections of this room in this style, seen from this height
  async function lightUp(P) { const f = P.floor; P.up = city.up(f.n, P.top); P.light = await once(lights, P.lit = [f.room, f.style, f.n, P.top].join('|'), async () => { const far = outside(P); return { far, env: around(P, far), sh: {}, free() { G.free(this.env); G.free(this.far); } }; }); P.env = P.light.env; for (const s in f.seats) if (!P.light.sh[s]) { await breath(); P.light.sh[s] = probe(P, P.room.meta.desks[s]); } return P; }
  // From here on this is the floor you are on. S.meta, S.ids and S.cast stay the same objects, so whoever holds them sees the new floor.
  function set(P, same = false) { const f = P.floor, m = P.place?.meta ?? P.room.meta, { desks, collide } = S.meta, seats = f.seats ?? {}, old = S.now; if (old?.place && old !== P) old.place.leave?.();
    for (const k in desks) delete desks[k]; for (const k in S.meta) delete S.meta[k]; Object.assign(S.meta, m, { desks, collide, sign: signOf(f) }); collide.splice(0, collide.length, ...m.collide); for (const s in seats) desks[seats[s]] = m.desks[s]; S.ids.splice(0, S.ids.length, ...f.ids); for (const k in S.cast) delete S.cast[k];
    if (P.place) Object.assign(S.cast, P.place.cast); else for (const s in seats) { const id = seats[s], look = P.looks[id], p = people.people[look]; S.cast[id] = { id, ...p, look, slot: s, palette: dressed(p.palette, shadeOf(id, look), id.length), desk: m.desks[s], mesh: P.mesh[look], sh: P.light.sh[s] }; }
    Object.assign(S, { now: P, floor: f, place: P.place ?? null, M: P.room?.M ?? null, env: P.env }); P.used = ++turn; P.top = S.top; city.floor(f.n, S.top); tidy(); if (P.place && old !== P) P.place.enter?.(); heard.forEach(fn => fn(f, { same })); }
  // Gives back what neither this floor nor the one before needs
  function tidy() { const stay = packs.filter(p => p !== S.now && p.floor.key !== S.now.floor.key).sort((a, b) => b.used-a.used).slice(0, roomy() ? 1 : 0); for (const p of [...packs]) if (p !== S.now && !stay.includes(p) && p.done) { p.gone = true; packs.splice(packs.indexOf(p), 1); p.place?.free?.(); }
    for (const [map, used] of [[rooms, p => p.floor.load ? [] : [p.floor.room]], [meshes, p => Object.values(p.looks)], [lights, p => p.lit ? [p.lit] : []]]) { const need = new Set(packs.flatMap(used)); for (const [k, v] of map) if (!need.has(k)) { map.delete(k); v.then(x => x.free(), () => {}); } } }
  const quad = () => { gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  // Lettering. paint: colour on a wall, which takes the light that is already there, so its tint is what the wall's colour is multiplied with
  const signs = vp => { for (const s of S.lift.signs) if (s.op && s.tex) { if (s.paint) gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA); G.use(pr.screen, { vp, c: s.c, ux: s.ux, uy: s.uy, img: s.tex, gain: s.gain, mask: s.mask, op: s.op, tint: s.tint }); quad(); if (s.paint) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } };
  // The lift with everything on it, drawn into whatever floor is there: after its solid things, before glass
  const lift = (vp, eye) => { const P = S.now; gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); drawLift(vp, eye, P.env ?? none); gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); signs(vp); gl.depthMask(true); gl.disable(gl.BLEND); };

  return Object.assign(S, { packs, rooms, meshes, lights, drawLift: lift,
    draw({ vp, eye, time, persons, screens, bots, ph }) { const P = S.now, env = P.env; if (S.lift.only) { lift(vp, eye); return; } if (P.place) { P.place.draw({ vp, eye, time, persons, screens, bots, ph, extra: lift }); return; }
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); drawStatic(P, vp, eye, env, 1); drawLift(vp, eye, env);
      for (const s of screens) if (!s.mask) { G.use(pr.screen, { vp, c: s.c, ux: s.ux, uy: s.uy, img: s.tex, gain: s.gain, mask: 0, tint: [1, 1, 1] }); quad(); }
      drawPeople(G, pr.people, persons, { vp, eye, env, envC: ENVC });
      outlook(P, vp, eye, time, ph);
      gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); signs(vp);
      for (const s of screens) if (s.mask) { G.use(pr.screen, { vp, c: s.c, ux: s.ux, uy: s.uy, img: s.tex, gain: s.gain, mask: 1, tint: s.tint }); quad(); }
      G.use(pr.glass, { vp, eye, env, envC: ENVC }); for (const [c, ux, uy, nrm] of P.room.glass) { G.set(pr.glass, { c, ux, uy, nrm }); quad(); }
      // helpers, farthest first, then their name labels
      const bs = bots.filter(b => b.size > .01).map(b => [v3.len(v3.sub(b.p, eye)), b]).sort((a, b) => b[0]-a[0]);
      for (const [, b] of bs) if (S.cast[b.id]) { G.use(pr.bot, { vp, eye, c: b.p, rad: .088*b.size, F: b.F, col: b.col, sh: S.cast[b.id].sh, env, envC: ENVC, blink: b.blink, sleep: b.sleep, time }); quad(); }
      for (const [d, b] of bs) if (b.near > .02 && b.tex) { const z = v3.norm(v3.sub(eye, b.p)), x = v3.norm(v3.cross([0, 1, 0], z)), y = v3.cross(z, x), w = .17+.035*Math.min(d, 3); G.use(pr.screen, { vp, c: v3.mad(v3.add(b.p, [0, -.135-w*.2, 0]), z, .05), ux: v3.mul(x, w), uy: v3.mul(y, w/5), img: b.tex, gain: .85, mask: 2, op: b.near*b.size, tint: [1, 1, 1] }); quad(); }
      G.use(pr.mote, { vp, eye, time, ph }); gl.bindVertexArray(G.empty); gl.drawArrays(gl.POINTS, 0, 700); gl.depthMask(true); gl.disable(gl.BLEND);
    },
    shafts({ vp, eye, time, post, tmp }) { if (S.lift.only) return null; if (S.now.place) return S.now.place.shafts?.({ vp, eye, time, post, tmp }) ?? null; G.bind(post.half); G.use(pr.shaft, { depth: post.scene.depth, ivp: m4.inv(vp), eye, time }); G.full(); G.bind(tmp); G.use(pr.blur, { src: post.half.tex, px: [1/post.half.w, 1/post.half.h] }); G.full(); return tmp.tex; },
  });
}
// The nine surfaces of wood, plaster, cloth and stone, once for every part of the building: G.surf
export const surfaces = (G, L, base) => G.surfReady ??= L.image(base+'surfaces.webp', 1.4e6).then(im => { G.surf = surfaceArray(G, im); im.close(); return G.surf; });
export function surfaceArray(G, img) {
  const { gl } = G, N = 1024, n = 9, t = { tex: gl.createTexture(), target: gl.TEXTURE_2D_ARRAY }; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(t.target, t.tex); gl.texStorage3D(t.target, 11, gl.RGBA8, N, N, n);
  const cv = new OffscreenCanvas(N*3, N), cx = cv.getContext('2d', { willReadFrequently: true }), out = new Uint8Array(N*N*4), STR = [0, 2.2, 1.6, 1, 1.6, 3, 2.6, 2, 0];
  for (let k = 0; k < n; k++) { cx.drawImage(img, 0, -k*N); const d = cx.getImageData(0, 0, N*3, N).data, h = (x, y) => d[((y&1023)*N*3+N+(x&1023))*4]; const s = STR[k];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y*N+x)*4; out[o] = d[(y*N*3+x)*4]; out[o+1] = Math.max(0, Math.min(255, 127.5+(h(x-1, y)-h(x+1, y))*s)); out[o+2] = Math.max(0, Math.min(255, 127.5+(h(x, y-1)-h(x, y+1))*s)); out[o+3] = d[(y*N*3+2*N+x)*4]; }
    gl.texSubImage3D(t.target, 0, 0, 0, k, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, out); }
  gl.generateMipmap(t.target); gl.texParameteri(t.target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(t.target, a.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
}
