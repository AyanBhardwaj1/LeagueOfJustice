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
  W.set(w);
}

/** Adds a local rotation (degrees about local x, y, z, applied x then y then z) and translation to bone i, scaled by k. */
export function addLocal(sk, i, r, t, k) {
  if (r) { eulerM(r[0] * k * D2R, r[1] * k * D2R, r[2] * k * D2R, sk.tmp, 0); mulInto(sk.poseR, i * 9, sk.tmp, 0, sk.tmp, 9); sk.poseR.set(sk.tmp.subarray(9, 18), i * 9); }
  if (t) { sk.poseT[i * 3] += t[0] * k; sk.poseT[i * 3 + 1] += t[1] * k; sk.poseT[i * 3 + 2] += t[2] * k; }
}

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
  const { n, parent, locR, locT, poseR, poseT, G, P, tmp } = sk;
  for (let i = 0; i < n; i++) {
    const p = parent[i];
    if (p < 0) {
      mulInto(locR, i * 9, poseR, i * 9, G, i * 9);
      P[i * 3] = sk.rootP[0]; P[i * 3 + 1] = sk.rootP[1]; P[i * 3 + 2] = sk.rootP[2];
      continue;
    }
    const tx = locT[i * 3] + poseT[i * 3], ty = locT[i * 3 + 1] + poseT[i * 3 + 1], tz = locT[i * 3 + 2] + poseT[i * 3 + 2];
    const o = p * 9;
    P[i * 3] = P[p * 3] + G[o] * tx + G[o + 3] * ty + G[o + 6] * tz;
    P[i * 3 + 1] = P[p * 3 + 1] + G[o + 1] * tx + G[o + 4] * ty + G[o + 7] * tz;
    P[i * 3 + 2] = P[p * 3 + 2] + G[o + 2] * tx + G[o + 5] * ty + G[o + 8] * tz;
    if (sk.drive[i]) {
      mulInto(sk.driveR, i * 9, poseR, i * 9, G, i * 9);
    } else {
      mulInto(locR, i * 9, poseR, i * 9, tmp, 0);
      mulInto(G, o, tmp, 0, G, i * 9);
    }
  }
  // skin = W * [G B^T | P - G B^T b]
  const W = sk.world, S = sk.skin, bR = sk.bindR, bP = sk.bindP;
  for (let i = 0; i < n; i++) {
    mulNT(G, i * 9, bR, i * 9, tmp, 0);          // M = G * B^T
    const bx = bP[i * 3], by = bP[i * 3 + 1], bz = bP[i * 3 + 2];
    const mx = P[i * 3] - (tmp[0] * bx + tmp[3] * by + tmp[6] * bz);
    const my = P[i * 3 + 1] - (tmp[1] * bx + tmp[4] * by + tmp[7] * bz);
    const mz = P[i * 3 + 2] - (tmp[2] * bx + tmp[5] * by + tmp[8] * bz);
    mulInto(W, 0, tmp, 0, tmp, 9);                // W3 * M
    const tx = W[0] * mx + W[3] * my + W[6] * mz + W[9];
    const ty = W[1] * mx + W[4] * my + W[7] * mz + W[10];
    const tz = W[2] * mx + W[5] * my + W[8] * mz + W[11];
    const o = i * 12, m = tmp;
    // rows
    S[o] = m[9]; S[o + 1] = m[12]; S[o + 2] = m[15]; S[o + 3] = tx;
    S[o + 4] = m[10]; S[o + 5] = m[13]; S[o + 6] = m[16]; S[o + 7] = ty;
    S[o + 8] = m[11]; S[o + 9] = m[14]; S[o + 10] = m[17]; S[o + 11] = tz;
  }
}

// ---------------------------------------------------------------- 3x3 helpers (column-major, offsets into flat arrays)
export function ident(a, o) { a[o] = 1; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0; a[o + 4] = 1; a[o + 5] = 0; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = 1; }
const T9 = new Float32Array(9);
/** C = A * B (C may alias A or B). */
export function mulInto(A, ao, B, bo, C, co) {
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) T9[c * 3 + r] = A[ao + r] * B[bo + c * 3] + A[ao + 3 + r] * B[bo + c * 3 + 1] + A[ao + 6 + r] * B[bo + c * 3 + 2];
  for (let k = 0; k < 9; k++) C[co + k] = T9[k];
}
/** C = A^T * B */
export function mulTN(A, ao, B, bo, C, co) {
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) T9[c * 3 + r] = A[ao + r * 3] * B[bo + c * 3] + A[ao + r * 3 + 1] * B[bo + c * 3 + 1] + A[ao + r * 3 + 2] * B[bo + c * 3 + 2];
  for (let k = 0; k < 9; k++) C[co + k] = T9[k];
}
/** C = A * B^T */
export function mulNT(A, ao, B, bo, C, co) {
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) T9[c * 3 + r] = A[ao + r] * B[bo + c] + A[ao + 3 + r] * B[bo + 3 + c] + A[ao + 6 + r] * B[bo + 6 + c];
  for (let k = 0; k < 9; k++) C[co + k] = T9[k];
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
