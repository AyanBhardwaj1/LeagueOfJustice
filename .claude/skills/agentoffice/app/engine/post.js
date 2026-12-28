// HDR frame: multisampled scene -> resolve -> optional sun shafts -> bloom chain -> film grade to screen.
import { FULL } from './gl.js';
const DOWN = `uniform sampler2D src;uniform vec2 px;uniform float first;in vec2 uv;out vec4 o;
vec3 s(float x,float y){vec3 c=min(texture(src,uv+vec2(x,y)*px).rgb,vec3(60.));return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}
void main(){vec3 a=s(-2.,2.),b=s(0.,2.),c=s(2.,2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,-2.),h=s(0.,-2.),i=s(2.,-2.),j=s(-1.,1.),k=s(1.,1.),l=s(-1.,-1.),m=s(1.,-1.);
o=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.);}`;
const UP = `uniform sampler2D src;uniform vec2 px;in vec2 uv;out vec4 o;void main(){vec3 c=texture(src,uv).rgb*4.;
for(int i=0;i<4;i++){vec2 d=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=texture(src,uv+d*px).rgb;}
c+=2.*(texture(src,uv+vec2(px.x,0.)).rgb+texture(src,uv-vec2(px.x,0.)).rgb+texture(src,uv+vec2(0.,px.y)).rgb+texture(src,uv-vec2(0.,px.y)).rgb);o=vec4(c/16.,1.);}`;
const GRADE = `uniform sampler2D src,bloom,shafts;uniform float time,exposure,bloomAmt,shaftAmt,vig,fade,sat;uniform vec2 px;in vec2 uv;out vec4 o;
float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
vec3 film(vec3 x){x=max(x,0.);float l=dot(x,vec3(.25,.6,.15));x=mix(x,vec3(l),smoothstep(1.2,9.,l)*.55);return clamp((x*(2.43*x+.05))/(x*(2.31*x+.62)+.16),0.,1.);}
void main(){vec2 q=uv-.5;float r=dot(q,q);vec3 c=texture(src,uv).rgb;
c.r=texture(src,uv+q*r*.0035).r;c.b=texture(src,uv-q*r*.0035).b;                       // faint lens fringe at the edges
c+=texture(shafts,uv).rgb*shaftAmt;c=mix(c,texture(bloom,uv).rgb/6.,bloomAmt);
c*=exposure*(1.-vig*smoothstep(.12,.72,r*1.35));c=film(c);
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,c*vec3(.97,1.005,1.03),smoothstep(.35,0.,l));
c=pow(c,vec3(1./2.2));c+=(h(uv*917.+fract(time)*7.)-.5)*(.022*(1.-l)+.004);o=vec4(c*fade,1.);}`;

export function createPost(G) {
  const { gl } = G, down = G.program('down', FULL, DOWN), up = G.program('up', FULL, UP), grade = G.program('grade', FULL, GRADE);
  let ms, scene, chain = [], half, W = 0, H = 0; const black = G.tex(1, 1, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, data: new Uint8Array([0, 0, 0, 255]) });
  const P = { black,
    resize(w, h, samples = 4) { if (w === W && h === H) return; W = w; H = h; ms?.free(); G.free(scene); G.free(half); chain.forEach(G.free);
      ms = G.msaa(w, h, samples); scene = G.target(G.tex(w, h), G.tex(w, h, { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT, filter: gl.NEAREST })); half = G.target(G.tex(w>>1, h>>1)); chain = [];
      for (let i = 0, a = w>>1, b = h>>1; i < 6 && a > 8 && b > 8; i++, a >>= 1, b >>= 1) chain.push(G.target(G.tex(a, b))); P.scene = scene; P.half = half; P.ms = ms; },
    begin() { G.bind(ms); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); },
    resolve() { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fbo); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); },
    finish(opt) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); let src = scene.tex;
      chain.forEach((t, i) => { G.bind(t); G.use(down, { src, px: [1/src.w, 1/src.h], first: i === 0 ? 1 : 0 }); G.full(); src = t.tex; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = chain.length-1; i > 0; i--) { G.bind(chain[i-1]); G.use(up, { src: chain[i].tex, px: [1/chain[i].w, 1/chain[i].h] }); G.full(); } gl.disable(gl.BLEND);
      G.bind(null); G.use(grade, { src: scene.tex, bloom: chain[0].tex, shafts: opt.shafts ?? black, time: opt.time, exposure: opt.exposure ?? 1, bloomAmt: opt.bloom ?? .10, shaftAmt: opt.shafts ? opt.shaftAmt ?? 1 : 0, vig: opt.vignette ?? .35, fade: opt.fade ?? 1, sat: opt.saturation ?? 1.06, px: [1/W, 1/H] }); G.full(); } };
  return P;
}
