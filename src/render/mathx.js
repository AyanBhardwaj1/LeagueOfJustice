// League of Justice: small math helpers for the renderer. Owner: render.
// Every function writes into an `out` array the caller allocated once. Nothing here allocates.
// Matrices are column-major Float32Array(16) like WebGL expects.

export function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
export function easeOut(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return 1 - (1 - t) * (1 - t); }
export function easeIn(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t; }
export function easeOut3(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; const u = 1 - t; return 1 - u * u * u; }
export function easeInOut(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); }
/** Overshoot ease: reaches 1 at t=1 after passing it a little (follow-through). */
export function easeBack(t, k) { t = t < 0 ? 0 : t > 1 ? 1 : t; const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; }
/** Damped approach factor for frame-rate independent smoothing: x += (target-x)*damp(rate, dt). */
export function damp(rate, dt) { return 1 - Math.exp(-rate * dt); }

/** Cheap smooth 1D value noise in [-1,1], deterministic. */
export function noise1(x) {
  const i = Math.floor(x); const f = x - i;
  const a = hash1(i), b = hash1(i + 1);
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u;
}
export function hash1(i) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ 0x165667b1;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return ((h & 0xffff) / 32767.5) - 1;
}

export function mat4Identity(o) {
  o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0;
  o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0;
  o[8] = 0; o[9] = 0; o[10] = 1; o[11] = 0;
  o[12] = 0; o[13] = 0; o[14] = 0; o[15] = 1;
  return o;
}

export function mat4Mul(o, a, b) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    o[i * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
    o[i * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
    o[i * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
    o[i * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
  }
  return o;
}

export function mat4Perspective(o, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  o[0] = f / aspect; o[1] = 0; o[2] = 0; o[3] = 0;
  o[4] = 0; o[5] = f; o[6] = 0; o[7] = 0;
  o[8] = 0; o[9] = 0; o[10] = (far + near) * nf; o[11] = -1;
  o[12] = 0; o[13] = 0; o[14] = 2 * far * near * nf; o[15] = 0;
  return o;
}

/** Perspective with a lens shift (sx, sy in NDC units): lets the camera frame low without tilting. */
export function mat4PerspectiveShift(o, fovy, aspect, near, far, sx, sy) {
  mat4Perspective(o, fovy, aspect, near, far);
  o[8] = sx; o[9] = sy;
  return o;
}

export function mat4Ortho(o, l, r, b, t, n, f) {
  const lr = 1 / (l - r), bt = 1 / (b - t), nf = 1 / (n - f);
  o[0] = -2 * lr; o[1] = 0; o[2] = 0; o[3] = 0;
  o[4] = 0; o[5] = -2 * bt; o[6] = 0; o[7] = 0;
  o[8] = 0; o[9] = 0; o[10] = 2 * nf; o[11] = 0;
  o[12] = (l + r) * lr; o[13] = (t + b) * bt; o[14] = (f + n) * nf; o[15] = 1;
  return o;
}

/** mat4LookAt reading eye, target, up from a[0..8] (no boxed double arguments). */
export function mat4LookAtA(o, a) {
  const ex = a[0], ey = a[1], ez = a[2], ux = a[6], uy = a[7], uz = a[8];
  let zx = ex - a[3], zy = ey - a[4], zz = ez - a[5];
  let l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
  l = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
  o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
  o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
  o[12] = -(xx * ex + xy * ey + xz * ez);
  o[13] = -(yx * ex + yy * ey + yz * ez);
  o[14] = -(zx * ex + zy * ey + zz * ez);
  o[15] = 1;
}
export function mat4LookAt(o, ex, ey, ez, cx, cy, cz, ux, uy, uz) {
  let zx = ex - cx, zy = ey - cy, zz = ez - cz;
  let l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
  l = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
  o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
  o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
  o[12] = -(xx * ex + xy * ey + xz * ez);
  o[13] = -(yx * ex + yy * ey + yz * ez);
  o[14] = -(zx * ex + zy * ey + zz * ez);
  o[15] = 1;
  return o;
}

// ---- 3x3 rotations stored as Float32Array(9), column-major (columns = local x, y, z axes) ----

export function m3Identity(o) { o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = 1; o[5] = 0; o[6] = 0; o[7] = 0; o[8] = 1; return o; }
export function m3Copy(o, a) { for (let i = 0; i < 9; i++) o[i] = a[i]; return o; }
/** o = a * b (apply b first, then a). o may alias neither. */
export function m3Mul(o, a, b) {
  for (let c = 0; c < 3; c++) {
    const b0 = b[c * 3], b1 = b[c * 3 + 1], b2 = b[c * 3 + 2];
    o[c * 3] = a[0] * b0 + a[3] * b1 + a[6] * b2;
    o[c * 3 + 1] = a[1] * b0 + a[4] * b1 + a[7] * b2;
    o[c * 3 + 2] = a[2] * b0 + a[5] * b1 + a[8] * b2;
  }
  return o;
}
/** Rotation from yaw (about y), pitch (about z: forward lean, +x toward -y), roll (about x). Order: yaw * pitch * roll. */
export function m3Euler(o, yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // Ry
  // [ cy 0 sy ; 0 1 0 ; -sy 0 cy ]
  // Rz(-pitch): lean forward means +x tips down: rotate about z by -pitch
  // [ cp sp 0 ; -sp cp 0 ; 0 0 1 ]
  // Rx(roll)
  // [ 1 0 0 ; 0 cr -sr ; 0 sr cr ]
  // M = Ry * Rz * Rx
  const a00 = cy * cp, a01 = cy * sp, a02 = sy;
  const a10 = -sp, a11 = cp, a12 = 0;
  const a20 = -sy * cp, a21 = -sy * sp, a22 = cy;
  // times Rx
  // columns of M: col0 = A*[1,0,0], col1 = A*[0,cr,sr], col2 = A*[0,-sr,cr]
  o[0] = a00; o[1] = a10; o[2] = a20;
  o[3] = a01 * cr + a02 * sr; o[4] = a11 * cr + a12 * sr; o[5] = a21 * cr + a22 * sr;
  o[6] = -a01 * sr + a02 * cr; o[7] = -a11 * sr + a12 * cr; o[8] = -a21 * sr + a22 * cr;
  return o;
}
/** m3Euler with yaw, pitch, roll read from a[i..i+2] (no boxed double arguments on hot paths). */
export function m3EulerA(o, a, i) {
  const yaw = a[i], pitch = a[i + 1], roll = a[i + 2];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // same as m3Euler
  const a00 = cy * cp, a01 = cy * sp, a02 = sy;
  const a10 = -sp, a11 = cp, a12 = 0;
  const a20 = -sy * cp, a21 = -sy * sp, a22 = cy;
  o[0] = a00; o[1] = a10; o[2] = a20;
  o[3] = a01 * cr + a02 * sr; o[4] = a11 * cr + a12 * sr; o[5] = a21 * cr + a22 * sr;
  o[6] = -a01 * sr + a02 * cr; o[7] = -a11 * sr + a12 * cr; o[8] = -a21 * sr + a22 * cr;
}
/** out[oi..oi+2] = m * v */
export function m3MulVec(out, oi, m, x, y, z) {
  out[oi] = m[0] * x + m[3] * y + m[6] * z;
  out[oi + 1] = m[1] * x + m[4] * y + m[7] * z;
  out[oi + 2] = m[2] * x + m[5] * y + m[8] * z;
}
