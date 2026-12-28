// League of Justice: render's puppet -> fighter skeleton. Owner: chartech. No GL, no allocation per call.
// Puppet body space (src/render/puppet.js): +x toward the opponent, +y up, +z the fighter's right. Model space: +z forward,
// +x the fighter's left. model = A * body, A = [[0,0,-1],[0,1,0],[1,0,0]]. Pelvis, spine, neck and head take the puppet's
// frames; arms and legs aim along the puppet's joints and bend in the plane they make; feet turn to the puppet's toe.
import { setWorld, resetPose, mulInto, solve } from './skeleton.js';

// render's puppet: body space +x toward the opponent, +y up, +z the fighter's right. Ours: +z forward, +x the fighter's left.
// model = A * body with A = [[0,0,-1],[0,1,0],[1,0,0]]
const FINGERS = ['index', 'middle', 'ring', 'pinky'];
/** Bone indices the retarget and the fist use; json (model.json) adds the fighter's posture. */
export function boneMap(sk, json) {
  const ix = (n) => sk.index[n];
  // posture: a stoop bends the waist and chest forward on top of the puppet's pose; the head stays level
  const st = ((json && json.posture && json.posture.stoop_deg) || 0) * Math.PI / 180;
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, c, s, 0, -s, c]); };
  return {
    stoop: st ? [rx(st * 0.35), rx(st)] : null,
    // arm bone lengths: the arms reach the puppet's wrists by two-bone IK, so long or short arms and a stoop keep the fists on the hit boxes
    armLen: Float64Array.from([['upperarm_L', 'forearm_L', 'hand_L'], ['upperarm_R', 'forearm_R', 'hand_R']].flatMap(([a, b, c]) => {
      const d = (i, j) => Math.sqrt((sk.bindP[j * 3] - sk.bindP[i * 3]) ** 2 + (sk.bindP[j * 3 + 1] - sk.bindP[i * 3 + 1]) ** 2 + (sk.bindP[j * 3 + 2] - sk.bindP[i * 3 + 2]) ** 2);
      return [d(ix(a), ix(b)), d(ix(b), ix(c))];
    })),
    pelvis: ix('pelvis'), spine1: ix('spine1'), spine2: ix('spine2'), spine3: ix('spine3'), neck: ix('neck'), neck2: ix('neck2'), head: ix('head'),
    arm: [[ix('upperarm_L'), ix('forearm_L'), ix('hand_L')], [ix('upperarm_R'), ix('forearm_R'), ix('hand_R')]],
    leg: [[ix('thigh_L'), ix('calf_L'), ix('foot_L'), ix('toe_L')], [ix('thigh_R'), ix('calf_R'), ix('foot_R'), ix('toe_R')]],
    fingers: ['L', 'R'].map((s) => FINGERS.map((f) => [1, 2, 3].map((k) => ix(`${f}${k}_${s}`)))),
    thumb: ['L', 'R'].map((s) => [1, 2, 3].map((k) => ix(`thumb${k}_${s}`))),
  };
}

const Wt = new Float32Array(12), T = new Float32Array(9 * 6), D = new Float32Array(3 * 8);
function bodyFrame(R, out, o) {         // out = A R A^T: column j is A applied to R's column (-z, y, x)[j]; A v = (-v.z, v.y, v.x)
  out[o] = R[8]; out[o + 1] = -R[7]; out[o + 2] = -R[6];
  out[o + 3] = -R[5]; out[o + 4] = R[4]; out[o + 5] = R[3];
  out[o + 6] = -R[2]; out[o + 7] = R[1]; out[o + 8] = R[0];
}
function jdir(J, a, b, out, o) {        // model-space unit direction from joint a to joint b
  const bx = J[b * 3] - J[a * 3], by = J[b * 3 + 1] - J[a * 3 + 1], bz = J[b * 3 + 2] - J[a * 3 + 2];
  const x = -bz, y = by, z = bx, l = Math.sqrt(x * x + y * y + z * z) || 1; out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l;
}
function frameXZ(x, xo, zf, zo, out, o) { // x exact, z as close to zf as possible, y = z cross x
  const d = zf[zo] * x[xo] + zf[zo + 1] * x[xo + 1] + zf[zo + 2] * x[xo + 2];
  let zx = zf[zo] - x[xo] * d, zy = zf[zo + 1] - x[xo + 1] * d, zz = zf[zo + 2] - x[xo + 2] * d; const l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= l; zy /= l; zz /= l;
  out[o] = x[xo]; out[o + 1] = x[xo + 1]; out[o + 2] = x[xo + 2];
  out[o + 3] = zy * x[xo + 2] - zz * x[xo + 1]; out[o + 4] = zz * x[xo] - zx * x[xo + 2]; out[o + 5] = zx * x[xo + 1] - zy * x[xo];
  out[o + 6] = zx; out[o + 7] = zy; out[o + 8] = zz;
}
function bendAxis(D, a, b, fb, fo, out, o) {   // normalize(a x b) leaning on a fallback when the limb is straight
  let cx = D[a + 1] * D[b + 2] - D[a + 2] * D[b + 1], cy = D[a + 2] * D[b] - D[a] * D[b + 2], cz = D[a] * D[b + 1] - D[a + 1] * D[b];
  const s = Math.sqrt(cx * cx + cy * cy + cz * cz), w = Math.max(0, 0.25 - s) * 2;
  cx += fb[fo] * w; cy += fb[fo + 1] * w; cz += fb[fo + 2] * w; const l = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
  out[o] = cx / l; out[o + 1] = cy / l; out[o + 2] = cz / l;
}
export function retargetPuppet(inst, P, Q) {
  // anim may scale the solved joints about the floor (P.scale, Caber's temper): retarget at the unscaled size, scale the world
  const ps = typeof P.scale === 'number' && P.scale > 0 ? P.scale : 1, sc = ps * (inst.look ? inst.look[0] : 1);
  const sk = inst.sk, J = P.J, m = inst.map, H = inst.model.json.height, k = H / (P.H || H) / ps;
  resetPose(sk);
  // root: pelvis displacement from the puppet's neutral height
      sk.rootP[0] = 0; sk.rootP[1] = 0; sk.rootP[2] = 0;
  bodyFrame(P.Rp, T, 0); bodyFrame(P.Rw, T, 9); bodyFrame(P.Rc, T, 18); bodyFrame(P.Rh, T, 27);
  if (m.stoop) { mulInto(T, 9, m.stoop[0], 0, T, 9); mulInto(T, 18, m.stoop[1], 0, T, 18); }
  // pelvis is a child of root: offset root so the pelvis lands where the puppet's is
  const px = -J[5] * k, py = (J[4] - (P.pelvisY || 0.535 * P.H)) * k, pz = J[3] * k;
  sk.rootP[0] = px; sk.rootP[1] = py; sk.rootP[2] = pz;
  drive(sk, m.pelvis, T, 0); drive(sk, m.spine1, T, 9); drive(sk, m.spine2, T, 18); drive(sk, m.spine3, T, 18); drive(sk, m.neck, T, 18); drive(sk, m.neck2, T, 27); drive(sk, m.head, T, 27);
  // the pelvis rotation also turns its own offset from the root: keep the pelvis joint itself in place
  // (the root is identity, so the pelvis position = root + bind offset; the drive only rotates it)
  solve(sk);                                              // the spine is set: where our shoulders and pelvis are now
  const pp = m.pelvis * 3;
  for (let s = 0; s < 2; s++) {
    const sh = s === 0 ? 6 : 10, hip = s === 0 ? 14 : 18;
    // arms: the puppet's bend plane, then two-bone IK to the puppet's wrist (relative to the pelvis, scaled by height)
    jdir(J, sh, sh + 1, D, 0); jdir(J, sh + 1, sh + 2, D, 3);
    const ua = m.arm[s][0], fa = m.arm[s][1];
    mulInto(T, 18, sk.bindR, ua * 9, T, 36);               // fallback bend axis: the bind one turned with the chest
    bendAxis(D, 0, 3, T, 36 + 6, D, 6);
    KS[0] = k; armIK(sk, J, sh, ua, m.armLen, s * 2, pp);
    frameXZ(D, 0, D, 6, sk.driveR, ua * 9); sk.drive[ua] = 1;
    frameXZ(D, 3, D, 6, sk.driveR, fa * 9); sk.drive[fa] = 1;
    // legs
    jdir(J, hip, hip + 1, D, 9); jdir(J, hip + 1, hip + 2, D, 12);
    const th = m.leg[s][0], ca = m.leg[s][1], ft = m.leg[s][2];
    mulInto(T, 0, sk.bindR, th * 9, T, 36);
    bendAxis(D, 9, 12, T, 36 + 6, D, 15);
    frameXZ(D, 9, D, 15, sk.driveR, th * 9); sk.drive[th] = 1;
    frameXZ(D, 12, D, 15, sk.driveR, ca * 9); sk.drive[ca] = 1;
    // foot: turn the bind foot by the smallest rotation from its bind ankle->toe direction to the puppet's
    jdir(J, hip + 2, hip + 3, D, 18);
    const tb = inst.map.leg[s][3], fbp = ft * 3, tbp = tb * 3;
    let ax = sk.bindP[tbp] - sk.bindP[fbp], ay = sk.bindP[tbp + 1] - sk.bindP[fbp + 1], az = sk.bindP[tbp + 2] - sk.bindP[fbp + 2]; const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= al; ay /= al; az /= al;
    D[21] = ax; D[22] = ay; D[23] = az; minRot(D, 21, 18, T, 45);   // vectors go by array: float arguments would be boxed
    mulInto(T, 45, sk.bindR, ft * 9, sk.driveR, ft * 9); sk.drive[ft] = 1;
  }
  // limb lengths differ a little from the puppet's: put the lower ankle where the puppet's lower ankle is
  solve(sk);
  const a0 = m.leg[0][2] * 3 + 1, a1 = m.leg[1][2] * 3 + 1;
  const mine = Math.min(sk.P[a0], sk.P[a1]), theirs = Math.min(J[16 * 3 + 1], J[20 * 3 + 1]) * k;
  sk.rootP[1] += theirs - mine;
  inst.fist[0] = Q ? Q[31] || 0 : 0; inst.fist[1] = Q ? Q[32] || 0 : 0;
  // world: O + Mf * A^T * model
  const f = P.facing < 0 ? -1 : 1;
  Wt[0] = 0; Wt[1] = 0; Wt[2] = -sc; Wt[3] = 0; Wt[4] = sc; Wt[5] = 0; Wt[6] = f * sc; Wt[7] = 0; Wt[8] = 0; Wt[9] = P.x || 0; Wt[10] = P.y || 0; Wt[11] = P.z || 0;
  setWorld(sk, Wt); inst.flip = f < 0;
}
// D[0..2] upper-arm direction, D[3..5] forearm direction, D[6..8] bend axis, all model space; rewritten in place
const KS = new Float64Array(1);     // the height ratio, read from here (a float argument would be boxed)
function armIK(sk, J, sh, ua, LA, li, pp) {
  const L1 = LA[li], L2 = LA[li + 1], k = KS[0];
  const wj = (sh + 2) * 3, sj = sh * 3;
  const tx = sk.P[pp] - (J[wj + 2] - J[5]) * k, ty = sk.P[pp + 1] + (J[wj + 1] - J[4]) * k, tz = sk.P[pp + 2] + (J[wj] - J[3]) * k;
  const Sx = sk.P[ua * 3], Sy = sk.P[ua * 3 + 1], Sz = sk.P[ua * 3 + 2];
  let ux = tx - Sx, uy = ty - Sy, uz = tz - Sz; const d = Math.sqrt(ux * ux + uy * uy + uz * uz);
  if (d < 1e-5) return;
  ux /= d; uy /= d; uz /= d;
  const dc = Math.min(Math.max(d, Math.abs(L1 - L2) + 1e-3), (L1 + L2) * 0.9995);
  let nx = D[6], ny = D[7], nz = D[8]; const nd = nx * ux + ny * uy + nz * uz; nx -= ux * nd; ny -= uy * nd; nz -= uz * nd;
  const nl = Math.sqrt(nx * nx + ny * ny + nz * nz); if (nl < 1e-4) return; nx /= nl; ny /= nl; nz /= nl;
  // the elbow goes to the side the puppet's upper arm leans from its own shoulder->wrist line
  const px = -(J[wj + 2] - J[sj + 2]), py = J[wj + 1] - J[sj + 1], pz = J[wj] - J[sj];
  const side = ((py * D[2] - pz * D[1]) * nx + (pz * D[0] - px * D[2]) * ny + (px * D[1] - py * D[0]) * nz) >= 0 ? 1 : -1;
  const a = Math.acos(Math.min(1, Math.max(-1, (L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc)))) * side, c = Math.cos(a), sn = Math.sin(a);
  const cx = ny * uz - nz * uy, cy = nz * ux - nx * uz, cz = nx * uy - ny * ux;      // n x u
  const d1x = ux * c + cx * sn, d1y = uy * c + cy * sn, d1z = uz * c + cz * sn;
  let fx = ux * dc - d1x * L1, fy = uy * dc - d1y * L1, fz = uz * dc - d1z * L1; const fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1;
  D[0] = d1x; D[1] = d1y; D[2] = d1z; D[3] = fx / fl; D[4] = fy / fl; D[5] = fz / fl; D[6] = nx; D[7] = ny; D[8] = nz;
}
function drive(sk, b, R, o) { mulInto(R, o, sk.bindR, b * 9, sk.driveR, b * 9); sk.drive[b] = 1; }
function minRot(V, ai, bi, out, o) {
  const ax = V[ai], ay = V[ai + 1], az = V[ai + 2], bx = V[bi], by = V[bi + 1], bz = V[bi + 2];
  const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, c = ax * bx + ay * by + az * bz;
  const h = 1 / Math.max(1 + c, 1e-4);
  out[o] = 1 - (vy * vy + vz * vz) * h; out[o + 1] = vz + vx * vy * h; out[o + 2] = -vy + vx * vz * h;
  out[o + 3] = -vz + vx * vy * h; out[o + 4] = 1 - (vx * vx + vz * vz) * h; out[o + 5] = vx + vy * vz * h;
  out[o + 6] = vy + vx * vz * h; out[o + 7] = -vx + vy * vz * h; out[o + 8] = 1 - (vx * vx + vy * vy) * h;
}
