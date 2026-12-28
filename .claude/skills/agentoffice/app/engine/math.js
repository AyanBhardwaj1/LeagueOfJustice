// Small column-major matrix and vector helpers. Vectors are plain arrays.
export const v3 = {
  add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
  mul: (a, s) => [a[0]*s, a[1]*s, a[2]*s], mad: (a, b, s) => [a[0]+b[0]*s, a[1]+b[1]*s, a[2]+b[2]*s],
  dot: (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; },
  mix: (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t],
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a+(b-a)*t;
export const damp = (a, b, k, dt) => a+(b-a)*(1-Math.exp(-k*dt));          // frame-rate independent smoothing
export const smooth = (a, b, x) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t); };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const quat = {
  id: () => [0, 0, 0, 1],
  axis: (x, y, z, a) => { const s = Math.sin(a/2); return [x*s, y*s, z*s, Math.cos(a/2)]; },
  mul: (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
  rot: (q, v) => { const t = v3.mul(v3.cross(q, v), 2); return v3.add(v3.mad(v, t, q[3]), v3.cross(q, t)); },
  inv: q => [-q[0], -q[1], -q[2], q[3]],
  between: (a, b) => { a = v3.norm(a); b = v3.norm(b); const c = v3.cross(a, b), w = 1+v3.dot(a, b); if (w < 1e-5) return [1, 0, 0, 0]; const l = Math.hypot(...c, w); return [c[0]/l, c[1]/l, c[2]/l, w/l]; },
  slerp: (a, b, t) => { let d = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]; const s = d < 0 ? -1 : 1; const o = a.map((x, i) => x*(1-t)+b[i]*s*t), l = Math.hypot(...o); return o.map(x => x/l); },
};
export const m4 = {
  id: () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  mul(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c*4+r] = a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3]; return o; },
  perspective(fovy, aspect, n, f, jx = 0, jy = 0) { const t = 1/Math.tan(fovy/2), m = new Float32Array(16); m[0] = t/aspect; m[5] = t; m[8] = jx; m[9] = jy; m[10] = (f+n)/(n-f); m[11] = -1; m[14] = 2*f*n/(n-f); return m; },
  view(eye, fwd, up = [0, 1, 0]) { const z = v3.norm(v3.mul(fwd, -1)), x = v3.norm(v3.cross(up, z)), y = v3.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -v3.dot(x, eye), -v3.dot(y, eye), -v3.dot(z, eye), 1]); },
  trs(t, q, s = 1) { const [x, y, z, w] = q; return new Float32Array([(1-2*(y*y+z*z))*s, 2*(x*y+z*w)*s, 2*(x*z-y*w)*s, 0, 2*(x*y-z*w)*s, (1-2*(x*x+z*z))*s, 2*(y*z+x*w)*s, 0, 2*(x*z+y*w)*s, 2*(y*z-x*w)*s, (1-2*(x*x+y*y))*s, 0, t[0], t[1], t[2], 1]); },
  inv(m) { const o = new Float32Array(16), a = m; const b00 = a[0]*a[5]-a[1]*a[4], b01 = a[0]*a[6]-a[2]*a[4], b02 = a[0]*a[7]-a[3]*a[4], b03 = a[1]*a[6]-a[2]*a[5], b04 = a[1]*a[7]-a[3]*a[5], b05 = a[2]*a[7]-a[3]*a[6], b06 = a[8]*a[13]-a[9]*a[12], b07 = a[8]*a[14]-a[10]*a[12], b08 = a[8]*a[15]-a[11]*a[12], b09 = a[9]*a[14]-a[10]*a[13], b10 = a[9]*a[15]-a[11]*a[13], b11 = a[10]*a[15]-a[11]*a[14], d = 1/(b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06);
    o[0] = (a[5]*b11-a[6]*b10+a[7]*b09)*d; o[1] = (a[2]*b10-a[1]*b11-a[3]*b09)*d; o[2] = (a[13]*b05-a[14]*b04+a[15]*b03)*d; o[3] = (a[10]*b04-a[9]*b05-a[11]*b03)*d; o[4] = (a[6]*b08-a[4]*b11-a[7]*b07)*d; o[5] = (a[0]*b11-a[2]*b08+a[3]*b07)*d; o[6] = (a[14]*b02-a[12]*b05-a[15]*b01)*d; o[7] = (a[8]*b05-a[10]*b02+a[11]*b01)*d; o[8] = (a[4]*b10-a[5]*b08+a[7]*b06)*d; o[9] = (a[1]*b08-a[0]*b10-a[3]*b06)*d; o[10] = (a[12]*b04-a[13]*b02+a[15]*b00)*d; o[11] = (a[9]*b02-a[8]*b04-a[11]*b00)*d; o[12] = (a[5]*b07-a[4]*b09-a[6]*b06)*d; o[13] = (a[0]*b09-a[1]*b07+a[2]*b06)*d; o[14] = (a[13]*b01-a[12]*b03-a[14]*b00)*d; o[15] = (a[8]*b03-a[9]*b01+a[10]*b00)*d; return o; },
};
export function rng(seed) { let s = seed >>> 0; return () => { s = s+0x6D2B79F5|0; let t = Math.imul(s^s>>>15, 1|s); t = t+Math.imul(t^t>>>7, 61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
