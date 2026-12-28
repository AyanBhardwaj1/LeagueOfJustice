// Sub-agents: small ceramic helpers that float beside the desk of whoever they are helping.
import { v3, clamp, damp, smooth, rng } from '../engine/math.js';
import { CAST } from './cast.js';
import { deskOf, helpers } from './status.js';
const SPOT = [[.98, 1.42, .30], [-1.02, 1.50, .26], [1.22, 1.16, .02], [-1.26, 1.22, -.02], [.60, 1.78, .66]];   // right, up, forward from the chair
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i+2), 16)/255)**2.2);

export function createBots(G, meta, ids) {
  const { gl } = G, slots = [];
  ids.forEach((id, d) => SPOT.forEach((o, i) => { const { seat, yaw } = meta.desks[id], r = rng(d*31+i*7+3); const f = [-Math.sin(yaw), 0, -Math.cos(yaw)], x = [Math.cos(yaw), 0, -Math.sin(yaw)];
    slots.push({ id, i, home: [seat[0]+x[0]*o[0]+f[0]*o[2], o[1], seat[2]+x[2]*o[0]+f[2]*o[2]], screen: [seat[0]+f[0]*.9, 1.12, seat[2]+f[2]*.9], ph: r()*9, r, size: 0, sleep: 0, blink: 0, nb: r()*4, F: f, col: hex(CAST[id].color), text: null, tex: null, sub: null, near: 0, p: [0, 0, 0] }); }));
  function label(s) { const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 640; cv.height = 128; c.fillStyle = 'rgba(16,10,7,.96)'; c.beginPath(); c.roundRect(2, 2, 636, 124, 20); c.fill(); c.fillStyle = CAST[s.id].color; c.fillRect(2, 26, 7, 76);
    const fit = (t, w) => { t = String(t || ''); if (c.measureText(t).width <= w) return t; while (t && c.measureText(t+'…').width > w) t = t.slice(0, -1); return t.trimEnd()+'…'; };
    c.fillStyle = '#fff'; c.font = '700 40px Figtree,system-ui,sans-serif'; c.fillText(fit(s.sub.name || 'Helper', 590), 28, 54); c.fillStyle = '#d3c6b4'; c.font = '500 30px Figtree,system-ui,sans-serif'; c.fillText(fit(s.sub.state === 'done' ? 'Finished' : s.sub.task, 590), 28, 100);
    G.free(s.tex); s.tex = G.imageTex(cv, { mips: true }); }
  return { slots, free() { for (const s of slots) G.free(s.tex); slots.length = 0; },
    update(dt, t, eye, st, talkId) { for (const s of slots) { const sub = helpers(deskOf(st, s.id))[s.i] ?? null; if (sub) s.sub = sub; s.size = damp(s.size, sub ? 1 : 0, 4, dt); if (s.size < .01) continue;
      const done = s.sub.state === 'done'; s.sleep = damp(s.sleep, done ? 1 : 0, 2.5, dt); const k = 1-s.sleep, low = s.sleep*(s.home[1]-.86); s.p = [s.home[0]+.045*k*Math.sin(t*.7+s.ph), s.home[1]-low+(.035*k+.006)*Math.sin(t*1.5+s.ph*2), s.home[2]+.045*k*Math.cos(t*.6+s.ph)];
      const d = v3.len(v3.sub(eye, s.p)), look = !done && (d < 2.4 || talkId === s.id); const want = v3.norm(look ? v3.sub(eye, s.p) : v3.add(v3.sub(s.screen, s.p), [Math.sin(t*.4+s.ph)*.3, done ? -.5 : Math.sin(t*.9+s.ph)*.12, Math.cos(t*.5+s.ph)*.3])); s.F = v3.norm(v3.mix(s.F, want, 1-Math.exp(-(look ? 5 : 2)*dt)));
      s.nb -= dt; if (s.nb < 0) { s.bt = 0; s.nb = 1.5+s.r()*4; } if (s.bt !== undefined) { s.bt += dt; const b = s.bt/.16; s.blink = b < 1 ? Math.sin(b*Math.PI) : (s.bt = undefined, 0); }
      s.near = talkId === s.id ? 1 : smooth(3.4, 2.5, d)*(talkId ? 0 : 1); const key = `${s.sub.name}|${s.sub.task}|${s.sub.state}`; if (s.near > .01 && s.text !== key) { s.text = key; label(s); } } } };
}
export const BOT_VS = `uniform mat4 vp;uniform vec3 c,eye;uniform float rad;out vec2 q;out vec3 X,Y,Z;void main(){q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.7;Z=normalize(eye-c);X=normalize(cross(vec3(0.,1.,0.),Z));Y=cross(Z,X);gl_Position=vp*vec4(c+(X*q.x+Y*q.y)*rad,1.);}`;
export const BOT_FS = room => `${room}uniform vec3 c,eye,F,col,sh[9],envC;uniform float rad,blink,sleep,time;uniform samplerCube env;in vec2 q;in vec3 X,Y,Z;out vec4 o;
vec3 irr(vec3 n){return max(sh[0]+sh[1]*n.y+sh[2]*n.z+sh[3]*n.x+sh[4]*n.x*n.y+sh[5]*n.y*n.z+sh[6]*(3.*n.z*n.z-1.)+sh[7]*n.x*n.z+sh[8]*(n.x*n.x-n.y*n.y),vec3(.003));}
float cap(vec2 p,vec2 h){return length(p-vec2(0.,clamp(p.y,-h.y,h.y)))-h.x;}
void main(){float r=length(q),fw=fwidth(r)*1.2;vec2 g=(q-vec2(0.,-1.12))*vec2(1.5,3.4);vec3 halo=col*exp(-dot(g,g)*1.6)*.55*(1.-sleep*.85);if(r>1.+fw){o=vec4(halo,0.);return;}
float z=sqrt(max(1.-r*r,0.));vec3 n=normalize(X*q.x+Y*q.y+Z*z),v=Z,P=c+n*rad;vec3 R=normalize(cross(vec3(0.,1.,0.),F)),U=cross(F,R);vec3 l=vec3(dot(n,R),dot(n,U),dot(n,F));float px=fwidth(r)*1.5+.004;
vec2 e=vec2(l.x/.74,(l.y-.06)/.50);float vis=l.z>0.?1.-smoothstep(1.-px*2.,1.+px*2.,pow(pow(abs(e.x),3.)+pow(abs(e.y),3.),1./3.)):0.;
float seam=smoothstep(.030+px,.018,abs(l.y+.52));float ear=smoothstep(.30+px,.27,length(l.yz-vec2(.04,0.)))*step(.8,abs(l.x));
vec3 alb=vec3(.86,.84,.80);float ro=.30;alb=mix(alb,vec3(.16,.13,.11),seam*.75);alb=mix(alb,col*.75,ear);alb=mix(alb,vec3(.010,.011,.014),vis);ro=mix(ro,.07,vis);
float ndl=max(dot(n,SUN),0.),nv=max(z,.03);vec3 L=irr(n)*mix(.72,1.,n.y*.5+.5)+vec3(1.05,.98,.90)*(.20+.55*max(dot(n,normalize(v+vec3(0.,.6,0.))),0.))+SUNC*ndl*sunAt(P+n*.02);vec3 k=alb*L;
vec3 h=normalize(SUN+v);float a2=pow(max(ro,.12),4.),nh=max(dot(n,h),0.);k+=SUNC*sunAt(P+n*.02)*ndl*.04*a2/(pow(nh*nh*(a2-1.)+1.,2.));
k+=textureLod(env,boxed(P,reflect(-v,n),envC),ro*6.5).rgb*(.04+(1.-ro-.04)*pow(1.-nv,5.))*.9;
float open=(1.-blink)*(1.-sleep);vec2 ep=vec2(abs(l.x)-.25,l.y-.07);float ed=cap(ep,vec2(.072,.085*open));float shut=abs(length(ep-vec2(0.,.05))-.09)-.016;ed=mix(ed,max(shut,ep.y-.03),step(.6,sleep));
float glow=l.z>0.?smoothstep(px,-px,ed):0.;k=mix(k,mix(col,vec3(1.),.25)*mix(3.4,.9,sleep),glow*vis);k+=col*vis*exp(-max(ed,0.)*16.)*.30*(1.-sleep);
float al=1.-smoothstep(1.-fw,1.+fw,r);o=vec4(k*al+halo*(1.-al),al);}`;
