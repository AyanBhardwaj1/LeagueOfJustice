// League of Justice: fighter skeleton, poses and skin matrices. Owner: chartech.
// Matrices are 3x3, column-major, columns = the bone's axes (as in render's puppet.js). Nothing allocates per frame.
// Bind data (model.json bones): world position and world rotation of every bone; local x points to the child,
// local z is the bend axis (positive flexes elbows, knees, fingers, the spine forward, the jaw and lids shut/open).

const D2R = Math.PI / 180;

export function createSkeleton(json) {
  const B = json.bones, n = B.length;
  const sk = {
    n, names: B.map((b) => b.name), parent: new Int16Array(n), index: {},
    bindR: new Float32Array(n * 9), bindP: new Float32Array(n * 3),     // world
    locR: new Float32Array(n * 9), locT: new Float32Array(n * 3),       // bind, relative to parent
    poseR: new Float32Array(n * 9), poseT: new Float32Array(n * 3),     // extra local rotation / translation (pose + face)
    drive: new Uint8Array(n), driveR: new Float32Array(n * 9), rootP: new Float32Array(3),
    G: new Float32Array(n * 9), P: new Float32Array(n * 3),             // posed world (model space)
    skin: new Float32Array(n * 12),                                     // 3 rows of a 3x4 per bone, world * skin
    world: new Float32Array(12), tmp: new Float32Array(27),
  };
  for (let i = 0; i < n; i++) {
    const b = B[i]; sk.index[b.name] = i; sk.parent[i] = b.parent;
    quatToM(b.rot, sk.bindR, i * 9); sk.bindP.set(b.pos, i * 3);
  }
  for (let i = 0; i < n; i++) {
    const p = sk.parent[i];
    if (p < 0) { sk.locR.set(sk.bindR.subarray(i * 9, i * 9 + 9), i * 9); sk.locT.set(sk.bindP.subarray(i * 3, i * 3 + 3), i * 3); continue; }
    mulTN(sk.bindR, p * 9, sk.bindR, i * 9, sk.locR, i * 9);
    const dx = sk.bindP[i * 3] - sk.bindP[p * 3], dy = sk.bindP[i * 3 + 1] - sk.bindP[p * 3 + 1], dz = sk.bindP[i * 3 + 2] - sk.bindP[p * 3 + 2];
    const R = sk.bindR, o = p * 9;
    sk.locT[i * 3] = R[o] * dx + R[o + 1] * dy + R[o + 2] * dz;
    sk.locT[i * 3 + 1] = R[o + 3] * dx + R[o + 4] * dy + R[o + 5] * dz;
    sk.locT[i * 3 + 2] = R[o + 6] * dx + R[o + 7] * dy + R[o + 8] * dz;
  }
  resetPose(sk); setWorld(sk, null);
  return sk;
}

export function resetPose(sk) {
  for (let i = 0; i < sk.n; i++) { ident(sk.poseR, i * 9); sk.poseT[i * 3] = sk.poseT[i * 3 + 1] = sk.poseT[i * 3 + 2] = 0; sk.drive[i] = 0; }
  sk.rootP[0] = sk.bindP[0]; sk.rootP[1] = sk.bindP[1]; sk.rootP[2] = sk.bindP[2];
}

/** world: 12 floats (3x3 column-major rotation/scale, then translation) or null for identity. */
export function setWorld(sk, w) {
  const W = sk.world;
  if (!w) { W.fill(0); W[0] = W[4] = W[8] = 1; return; }
  W[0] = w[0]; W[1] = w[1]; W[2] = w[2]; W[3] = w[3]; W[4] = w[4]; W[5] = w[5]; W[6] = w[6]; W[7] = w[7]; W[8] = w[8]; W[9] = w[9]; W[10] = w[10]; W[11] = w[11];
}

/** Adds a local rotation (degrees about local x, y, z, applied x then y then z) and translation to bone i, scaled by k. */
export function addLocal(sk, i, r, t, k) {
  if (r) { ANG[0] = r[0] * k * D2R; ANG[1] = r[1] * k * D2R; ANG[2] = r[2] * k * D2R; rotLocal(sk, i); }
  if (t) { sk.poseT[i * 3] += t[0] * k; sk.poseT[i * 3 + 1] += t[1] * k; sk.poseT[i * 3 + 2] += t[2] * k; }
}
// poseR_i = poseR_i * Rx Ry Rz with the angles (radians) in ANG: a float passed as an argument to a call that is not
// inlined is boxed (an allocation), so angles travel through this scratch array
const ANG = new Float64Array(3);
function rotLocal(sk, i) {
  const x = ANG[0], y = ANG[1], z = ANG[2];
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  const e0 = cy * cz, e1 = sx * sy * cz + cx * sz, e2 = -cx * sy * cz + sx * sz, e3 = -cy * sz, e4 = -sx * sy * sz + cx * cz, e5 = cx * sy * sz + sx * cz, e6 = sy, e7 = -sx * cy, e8 = cx * cy;
  const A = sk.poseR, o = i * 9;
  const a0 = A[o], a1 = A[o + 1], a2 = A[o + 2], a3 = A[o + 3], a4 = A[o + 4], a5 = A[o + 5], a6 = A[o + 6], a7 = A[o + 7], a8 = A[o + 8];
  A[o] = a0 * e0 + a3 * e1 + a6 * e2; A[o + 1] = a1 * e0 + a4 * e1 + a7 * e2; A[o + 2] = a2 * e0 + a5 * e1 + a8 * e2;
  A[o + 3] = a0 * e3 + a3 * e4 + a6 * e5; A[o + 4] = a1 * e3 + a4 * e4 + a7 * e5; A[o + 5] = a2 * e3 + a5 * e4 + a8 * e5;
  A[o + 6] = a0 * e6 + a3 * e7 + a6 * e8; A[o + 7] = a1 * e6 + a4 * e7 + a7 * e8; A[o + 8] = a2 * e6 + a5 * e7 + a8 * e8;
}
/** A pose table compiled for the frame: Float64Array rows [bone, rx, ry, rz (deg), tx, ty, tz]; see compileTable. */
export function compileTable(sk, table) {
  const names = table ? Object.keys(table).filter((n) => sk.index[n] !== undefined) : [];
  const R = new Float64Array(names.length * 7);
  names.forEach((n, j) => { const e = table[n], r = e.r || [0, 0, 0], t = e.t || [0, 0, 0]; R.set([sk.index[n], r[0], r[1], r[2], t[0], t[1], t[2]], j * 7); });
  return R;
}
/** Applies compiled rows with weight W[wi] (read here, so the weight is never passed as a float argument). */
export function applyRows(sk, R, W, wi) {
  const k = W[wi], kd = k * D2R, T = sk.poseT;
  for (let o = 0; o < R.length; o += 7) {
    const i = R[o] | 0;
    if (R[o + 1] !== 0 || R[o + 2] !== 0 || R[o + 3] !== 0) { ANG[0] = R[o + 1] * kd; ANG[1] = R[o + 2] * kd; ANG[2] = R[o + 3] * kd; rotLocal(sk, i); }
    T[i * 3] += R[o + 4] * k; T[i * 3 + 1] += R[o + 5] * k; T[i * 3 + 2] += R[o + 6] * k;
  }
}
/** Rotation about bone-local z by D[di] degrees (fingers), read from the array. */
export function bendZ(sk, i, D, di) { ANG[0] = 0; ANG[1] = 0; ANG[2] = D[di] * D2R; rotLocal(sk, i); }

/** Applies a named pose table { bone: {r, t} } with weight k. */
export function applyTable(sk, table, k) {
  if (!table || k === 0) return;
  for (const name in table) {
    const i = sk.index[name]; if (i === undefined) continue;
    const e = table[name]; addLocal(sk, i, e.r, e.t, k);
  }
}

/** Forward kinematics, then skin matrices (world * posed * bind^-1). */
export function solve(sk) {
  const { n, parent, locR, locT, poseR, poseT, G, P } = sk; const DR = sk.driveR, drv = sk.drive;
  for (let i = 0; i < n; i++) {
    const p = parent[i], g = i * 9;
    // M = (driven ? driveR : locR) * poseR, inline
    const A = drv[i] ? DR : locR;
    const a0 = A[g], a1 = A[g + 1], a2 = A[g + 2], a3 = A[g + 3], a4 = A[g + 4], a5 = A[g + 5], a6 = A[g + 6], a7 = A[g + 7], a8 = A[g + 8];
    const b0 = poseR[g], b1 = poseR[g + 1], b2 = poseR[g + 2], b3 = poseR[g + 3], b4 = poseR[g + 4], b5 = poseR[g + 5], b6 = poseR[g + 6], b7 = poseR[g + 7], b8 = poseR[g + 8];
    const m0 = a0 * b0 + a3 * b1 + a6 * b2, m1 = a1 * b0 + a4 * b1 + a7 * b2, m2 = a2 * b0 + a5 * b1 + a8 * b2;
    const m3 = a0 * b3 + a3 * b4 + a6 * b5, m4 = a1 * b3 + a4 * b4 + a7 * b5, m5 = a2 * b3 + a5 * b4 + a8 * b5;
    const m6 = a0 * b6 + a3 * b7 + a6 * b8, m7 = a1 * b6 + a4 * b7 + a7 * b8, m8 = a2 * b6 + a5 * b7 + a8 * b8;
    if (p < 0 || drv[i]) {
      G[g] = m0; G[g + 1] = m1; G[g + 2] = m2; G[g + 3] = m3; G[g + 4] = m4; G[g + 5] = m5; G[g + 6] = m6; G[g + 7] = m7; G[g + 8] = m8;
      if (p < 0) { P[i * 3] = sk.rootP[0]; P[i * 3 + 1] = sk.rootP[1]; P[i * 3 + 2] = sk.rootP[2]; continue; }
    }
    const tx = locT[i * 3] + poseT[i * 3], ty = locT[i * 3 + 1] + poseT[i * 3 + 1], tz = locT[i * 3 + 2] + poseT[i * 3 + 2];
    const o = p * 9;
    const g0 = G[o], g1 = G[o + 1], g2 = G[o + 2], g3 = G[o + 3], g4 = G[o + 4], g5 = G[o + 5], g6 = G[o + 6], g7 = G[o + 7], g8 = G[o + 8];
    P[i * 3] = P[p * 3] + g0 * tx + g3 * ty + g6 * tz;
    P[i * 3 + 1] = P[p * 3 + 1] + g1 * tx + g4 * ty + g7 * tz;
    P[i * 3 + 2] = P[p * 3 + 2] + g2 * tx + g5 * ty + g8 * tz;
    if (!drv[i]) {                                          // G_i = G_parent * M
      G[g] = g0 * m0 + g3 * m1 + g6 * m2; G[g + 1] = g1 * m0 + g4 * m1 + g7 * m2; G[g + 2] = g2 * m0 + g5 * m1 + g8 * m2;
      G[g + 3] = g0 * m3 + g3 * m4 + g6 * m5; G[g + 4] = g1 * m3 + g4 * m4 + g7 * m5; G[g + 5] = g2 * m3 + g5 * m4 + g8 * m5;
      G[g + 6] = g0 * m6 + g3 * m7 + g6 * m8; G[g + 7] = g1 * m6 + g4 * m7 + g7 * m8; G[g + 8] = g2 * m6 + g5 * m7 + g8 * m8;
    }
  }
  // skin = W * [G B^T | P - G B^T b], fused and unrolled (no temporaries)
  const W = sk.world, S = sk.skin, bR = sk.bindR, bP = sk.bindP;
  const w0 = W[0], w1 = W[1], w2 = W[2], w3 = W[3], w4 = W[4], w5 = W[5], w6 = W[6], w7 = W[7], w8 = W[8], w9 = W[9], w10 = W[10], w11 = W[11];
  for (let i = 0; i < n; i++) {
    const g = i * 9, b = i * 9, q = i * 3, o = i * 12;
    const g0 = G[g], g1 = G[g + 1], g2 = G[g + 2], g3 = G[g + 3], g4 = G[g + 4], g5 = G[g + 5], g6 = G[g + 6], g7 = G[g + 7], g8 = G[g + 8];
    const r0 = bR[b], r1 = bR[b + 1], r2 = bR[b + 2], r3 = bR[b + 3], r4 = bR[b + 4], r5 = bR[b + 5], r6 = bR[b + 6], r7 = bR[b + 7], r8 = bR[b + 8];
    // M = G * B^T (column-major): column c of M = G * (row c of B)
    const m0 = g0 * r0 + g3 * r3 + g6 * r6, m1 = g1 * r0 + g4 * r3 + g7 * r6, m2 = g2 * r0 + g5 * r3 + g8 * r6;
    const m3 = g0 * r1 + g3 * r4 + g6 * r7, m4 = g1 * r1 + g4 * r4 + g7 * r7, m5 = g2 * r1 + g5 * r4 + g8 * r7;
    const m6 = g0 * r2 + g3 * r5 + g6 * r8, m7 = g1 * r2 + g4 * r5 + g7 * r8, m8 = g2 * r2 + g5 * r5 + g8 * r8;
    const bx = bP[q], by = bP[q + 1], bz = bP[q + 2];
    const mx = P[q] - (m0 * bx + m3 * by + m6 * bz), my = P[q + 1] - (m1 * bx + m4 * by + m7 * bz), mz = P[q + 2] - (m2 * bx + m5 * by + m8 * bz);
    // rows of W3 * M, then the translation W * (mx, my, mz) + Wt
    S[o] = w0 * m0 + w3 * m1 + w6 * m2; S[o + 1] = w0 * m3 + w3 * m4 + w6 * m5; S[o + 2] = w0 * m6 + w3 * m7 + w6 * m8; S[o + 3] = w0 * mx + w3 * my + w6 * mz + w9;
    S[o + 4] = w1 * m0 + w4 * m1 + w7 * m2; S[o + 5] = w1 * m3 + w4 * m4 + w7 * m5; S[o + 6] = w1 * m6 + w4 * m7 + w7 * m8; S[o + 7] = w1 * mx + w4 * my + w7 * mz + w10;
    S[o + 8] = w2 * m0 + w5 * m1 + w8 * m2; S[o + 9] = w2 * m3 + w5 * m4 + w8 * m5; S[o + 10] = w2 * m6 + w5 * m7 + w8 * m8; S[o + 11] = w2 * mx + w5 * my + w8 * mz + w11;
  }
}

export function ident(a, o) { a[o] = 1; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0; a[o + 4] = 1; a[o + 5] = 0; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = 1; }
/** C = A * B (all column-major 3x3, offsets into flat arrays). */
export function mulInto(A, ao, B, bo, C, co) {     // C = A * B (column-major 3x3); safe when C aliases A or B
  const a0 = A[ao], a1 = A[ao + 1], a2 = A[ao + 2], a3 = A[ao + 3], a4 = A[ao + 4], a5 = A[ao + 5], a6 = A[ao + 6], a7 = A[ao + 7], a8 = A[ao + 8];
  const b0 = B[bo], b1 = B[bo + 1], b2 = B[bo + 2], b3 = B[bo + 3], b4 = B[bo + 4], b5 = B[bo + 5], b6 = B[bo + 6], b7 = B[bo + 7], b8 = B[bo + 8];
  C[co] = a0 * b0 + a3 * b1 + a6 * b2; C[co + 1] = a1 * b0 + a4 * b1 + a7 * b2; C[co + 2] = a2 * b0 + a5 * b1 + a8 * b2;
  C[co + 3] = a0 * b3 + a3 * b4 + a6 * b5; C[co + 4] = a1 * b3 + a4 * b4 + a7 * b5; C[co + 5] = a2 * b3 + a5 * b4 + a8 * b5;
  C[co + 6] = a0 * b6 + a3 * b7 + a6 * b8; C[co + 7] = a1 * b6 + a4 * b7 + a7 * b8; C[co + 8] = a2 * b6 + a5 * b7 + a8 * b8;
}
/** C = A^T * B */
export function mulTN(A, ao, B, bo, C, co) {
  const a0 = A[ao], a1 = A[ao + 1], a2 = A[ao + 2], a3 = A[ao + 3], a4 = A[ao + 4], a5 = A[ao + 5], a6 = A[ao + 6], a7 = A[ao + 7], a8 = A[ao + 8];
  const b0 = B[bo], b1 = B[bo + 1], b2 = B[bo + 2], b3 = B[bo + 3], b4 = B[bo + 4], b5 = B[bo + 5], b6 = B[bo + 6], b7 = B[bo + 7], b8 = B[bo + 8];
  C[co] = a0 * b0 + a1 * b1 + a2 * b2; C[co + 1] = a3 * b0 + a4 * b1 + a5 * b2; C[co + 2] = a6 * b0 + a7 * b1 + a8 * b2;
  C[co + 3] = a0 * b3 + a1 * b4 + a2 * b5; C[co + 4] = a3 * b3 + a4 * b4 + a5 * b5; C[co + 5] = a6 * b3 + a7 * b4 + a8 * b5;
  C[co + 6] = a0 * b6 + a1 * b7 + a2 * b8; C[co + 7] = a3 * b6 + a4 * b7 + a5 * b8; C[co + 8] = a6 * b6 + a7 * b7 + a8 * b8;
}
/** C = A * B^T */
export function mulNT(A, ao, B, bo, C, co) {
  const a0 = A[ao], a1 = A[ao + 1], a2 = A[ao + 2], a3 = A[ao + 3], a4 = A[ao + 4], a5 = A[ao + 5], a6 = A[ao + 6], a7 = A[ao + 7], a8 = A[ao + 8];
  const b0 = B[bo], b1 = B[bo + 1], b2 = B[bo + 2], b3 = B[bo + 3], b4 = B[bo + 4], b5 = B[bo + 5], b6 = B[bo + 6], b7 = B[bo + 7], b8 = B[bo + 8];
  C[co] = a0 * b0 + a3 * b3 + a6 * b6; C[co + 1] = a1 * b0 + a4 * b3 + a7 * b6; C[co + 2] = a2 * b0 + a5 * b3 + a8 * b6;
  C[co + 3] = a0 * b1 + a3 * b4 + a6 * b7; C[co + 4] = a1 * b1 + a4 * b4 + a7 * b7; C[co + 5] = a2 * b1 + a5 * b4 + a8 * b7;
  C[co + 6] = a0 * b2 + a3 * b5 + a6 * b8; C[co + 7] = a1 * b2 + a4 * b5 + a7 * b8; C[co + 8] = a2 * b2 + a5 * b5 + a8 * b8;
}
export function eulerM(x, y, z, a, o) {
  // R = Rx * Ry * Rz (applied to a vector: z first)
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  a[o] = cy * cz; a[o + 1] = sx * sy * cz + cx * sz; a[o + 2] = -cx * sy * cz + sx * sz;
  a[o + 3] = -cy * sz; a[o + 4] = -sx * sy * sz + cx * cz; a[o + 5] = cx * sy * sz + sx * cz;
  a[o + 6] = sy; a[o + 7] = -sx * cy; a[o + 8] = cx * cy;
}
export function quatToM(q, a, o) {
  const [x, y, z, w] = q;
  a[o] = 1 - 2 * (y * y + z * z); a[o + 1] = 2 * (x * y + z * w); a[o + 2] = 2 * (x * z - y * w);
  a[o + 3] = 2 * (x * y - z * w); a[o + 4] = 1 - 2 * (x * x + z * z); a[o + 5] = 2 * (y * z + x * w);
  a[o + 6] = 2 * (x * z + y * w); a[o + 7] = 2 * (y * z - x * w); a[o + 8] = 1 - 2 * (x * x + y * y);
}
