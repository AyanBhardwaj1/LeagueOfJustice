// League of Justice: grey-box articulated puppet. Owner: render.
// Proportions from body.height / body.build, colours from body.colors. A pose vector (poses.js) drives
// a small skeleton: FK for pelvis/spine/head, two-bone IK for arms and legs (feet stay planted), then
// tapered capsules and oriented blobs are emitted into the shared instance batches.
//
// Body space: origin at the feet centre on the floor, +x forward (toward the opponent), +y up,
// +z toward the camera. The fighter's right side is +z (near), left is -z (far): orthodox stance leads
// with the far (left) side. Facing -1 mirrors x.

import { m3EulerA, m3Mul, clamp } from './mathx.js';
import { pushBlob, pushCapsule } from './inst.js';

// ---- pose vector layout (positions in metres for a 1.80 m fighter; scaled by height) ----
export const P_HX = 0, P_HY = 1, P_HZ = 2, P_HPITCH = 3, P_HYAW = 4, P_HROLL = 5;
export const P_CPITCH = 6, P_CYAW = 7, P_CROLL = 8, P_NPITCH = 9, P_NYAW = 10;
export const P_FLX = 11, P_FLY = 12, P_FLZ = 13, P_FLP = 14;   // left (lead) ankle target, foot pitch
export const P_FRX = 15, P_FRY = 16, P_FRZ = 17, P_FRP = 18;   // right (rear) ankle target
export const P_HLX = 19, P_HLY = 20, P_HLZ = 21;               // left wrist target (body space)
export const P_HRX = 22, P_HRY = 23, P_HRZ = 24;               // right wrist target
export const P_SHL = 25, P_SHR = 26;                           // shoulder protraction (forward along chest x), m
export const P_ELL = 27, P_ELR = 28;                           // elbow flare 0 down .. 1 out to the side
export const P_KNL = 29, P_KNR = 30;                           // knee flare outward
export const P_FISTL = 31, P_FISTR = 32;                       // 0 open hand .. 1 fist
export const P_FYL = 33, P_FYR = 34;                           // foot yaw
export const P_HFOL = 35;                                      // hands follow chest translation 0..1
export const P_FLOC = 36;                                      // feet targets in pelvis space (air) 0..1
export const P_ELUP = 37;                                      // elbows raised (hooks, elbow strikes) 0..1
export const P_GLOW = 38;                                      // energy glow on fists (supers, oath)
export const P_SQUASH = 39;                                    // squash/stretch of the torso (impact)
export const POSE_N = 40;

// Positional parameters (scaled by height/1.8)
export const POS_PARAMS = [P_HX, P_HY, P_HZ, P_FLX, P_FLY, P_FLZ, P_FRX, P_FRY, P_FRZ,
  P_HLX, P_HLY, P_HLZ, P_HRX, P_HRY, P_HRZ, P_SHL, P_SHR];

// joints
const J_ROOT = 0, J_PELVIS = 1, J_WAIST = 2, J_CHEST = 3, J_NECK = 4, J_HEAD = 5;
const J_SHL = 6, J_ELL = 7, J_WRL = 8, J_HANDL = 9, J_SHR = 10, J_ELR = 11, J_WRR = 12, J_HANDR = 13;
const J_HIPL = 14, J_KNL = 15, J_ANL = 16, J_TOEL = 17, J_HIPR = 18, J_KNR = 19, J_ANR = 20, J_TOER = 21;
const J_N = 22;
export const JOINTS = { J_ROOT, J_PELVIS, J_WAIST, J_CHEST, J_NECK, J_HEAD, J_SHL, J_ELL, J_WRL, J_HANDL, J_SHR, J_ELR, J_WRR, J_HANDR, J_HIPL, J_KNL, J_ANL, J_TOEL, J_HIPR, J_KNR, J_ANR, J_TOER, J_N };

const BUILDS = {
  slim: 0.88, lean: 0.92, wiry: 0.9, light: 0.92, average: 1, normal: 1, athletic: 1.02, medium: 1,
  broad: 1.12, strong: 1.12, stocky: 1.16, heavy: 1.24, big: 1.24, massive: 1.34, huge: 1.38, giant: 1.4,
};

function hexToLinear(hex, out, o) {
  let h = typeof hex === 'string' ? hex.replace('#', '') : '888888';
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const v = parseInt(h, 16) || 0;
  for (let i = 0; i < 3; i++) {
    const c = ((v >> (16 - 8 * i)) & 255) / 255;
    out[o + i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
}

/** Create a puppet for one fighter (call outside the round). */
export function createPuppet(body, slot) {
  const b = body || {};
  const H = clamp((b.height || 180) / 100, 1.2, 2.8);
  const W = BUILDS[b.build] || 1;
  const mass = b.mass || 1;
  const P = {
    slot, H, W, sc: H / 1.8, mass, drawScale: 1.5,   // (set to 1 below: seeded with a fraction so the field holds unboxed doubles)
    // segment lengths
    thigh: 0.245 * H, shin: 0.246 * H, upper: 0.172 * H, fore: 0.150 * H, foot: 0.14 * H, ankleH: 0.045 * H,
    pelvisY: 0.535 * H, hipW: 0.052 * H * (0.85 + 0.15 * W), shW: 0.112 * H * W,
    colors: new Float32Array(15),
    J: new Float32Array(J_N * 3),       // body space
    Wj: new Float32Array(J_N * 3),      // world
    Rp: new Float32Array(9), Rw: new Float32Array(9), Rc: new Float32Array(9), Rh: new Float32Array(9),
    Rf: new Float32Array(9), Rtmp: new Float32Array(9), Rtmp2: new Float32Array(9),
    tmp: new Float32Array(16),
    x: 0, y: 0, z: 0, facing: 1,
    hidden: false,
  };
  const cols = b.colors && b.colors.length ? b.colors : ['#c9a689', '#3d4b63', '#b7462e'];
  hexToLinear(cols[0] || '#c9a689', P.colors, 0);   // skin
  hexToLinear(cols[1] || cols[0], P.colors, 3);     // primary suit
  hexToLinear(cols[2] || cols[1] || cols[0], P.colors, 6); // accent (gloves, boots, belt)
  hexToLinear(cols[3] || cols[2] || '#e8f0ff', P.colors, 9); // visor/eyes
  // dark under-suit: primary darkened
  P.colors[12] = P.colors[3] * 0.35; P.colors[13] = P.colors[4] * 0.35; P.colors[14] = P.colors[5] * 0.38;
  P.drawScale = 1;
  return P;
}

// ---------------------------------------------------------------- solve

// scratch arguments: doubles passed through a typed array are not boxed by V8 (no per-frame garbage)
const tv = new Float64Array(16);

function setJ(J, j) { J[j * 3] = tv[8]; J[j * 3 + 1] = tv[9]; J[j * 3 + 2] = tv[10]; }

/** p = base + R * (x, y, z) */
function offs(J, j, base, R) {
  const b = base * 3, x = tv[8], y = tv[9], z = tv[10];
  J[j * 3] = J[b] + R[0] * x + R[3] * y + R[6] * z;
  J[j * 3 + 1] = J[b + 1] + R[1] * x + R[4] * y + R[7] * z;
  J[j * 3 + 2] = J[b + 2] + R[2] * x + R[5] * y + R[8] * z;
}

/**
 * Two-bone IK: root joint a, middle m, end e. Target (tx,ty,tz), lengths l1,l2, pole direction (px,py,pz).
 * Writes the middle and end joints. If out of reach, the chain straightens toward the target.
 */
function ik(J, a, m, e) {
  const tx = tv[0], ty = tv[1], tz = tv[2], l1 = tv[3], l2 = tv[4], px = tv[5], py = tv[6], pz = tv[7];
  const ax = J[a * 3], ay = J[a * 3 + 1], az = J[a * 3 + 2];
  let dx = tx - ax, dy = ty - ay, dz = tz - az;
  let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (d < 1e-5) { dx = 0; dy = -1; dz = 0; d = 1e-5; }
  const ux = dx / d, uy = dy / d, uz = dz / d;
  const dmax = (l1 + l2) * 0.9995, dmin = Math.abs(l1 - l2) + 1e-3;
  const dc = d > dmax ? dmax : d < dmin ? dmin : d;
  const ca = clamp((l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc), -1, 1);
  const sa = Math.sqrt(1 - ca * ca);
  // pole perpendicular to u
  const pd = px * ux + py * uy + pz * uz;
  let wx = px - ux * pd, wy = py - uy * pd, wz = pz - uz * pd;
  let wl = Math.sqrt(wx * wx + wy * wy + wz * wz);
  if (wl < 1e-5) { wx = -uy; wy = ux; wz = 0; wl = Math.sqrt(wx * wx + wy * wy) || 1; }
  wx /= wl; wy /= wl; wz /= wl;
  J[m * 3] = ax + l1 * (ux * ca + wx * sa);
  J[m * 3 + 1] = ay + l1 * (uy * ca + wy * sa);
  J[m * 3 + 2] = az + l1 * (uz * ca + wz * sa);
  J[e * 3] = ax + ux * dc; J[e * 3 + 1] = ay + uy * dc; J[e * 3 + 2] = az + uz * dc;
}

/** Solve body-space joints from pose vector Q (already height-scaled positions). */
export function solvePuppet(P, Q) {
  const J = P.J, H = P.H, sc = P.sc;
  tv[8] = 0; tv[9] = 0; tv[10] = 0; setJ(J, J_ROOT);
  // pelvis
  tv[12] = Q[P_HYAW]; tv[13] = Q[P_HPITCH]; tv[14] = Q[P_HROLL]; m3EulerA(P.Rp, tv, 12);
  tv[8] = Q[P_HX] * sc; tv[9] = P.pelvisY + Q[P_HY] * sc; tv[10] = Q[P_HZ] * sc; setJ(J, J_PELVIS);
  // spine: half of the chest rotation at the waist, all of it at the chest
  tv[12] = Q[P_CYAW] * 0.5; tv[13] = Q[P_CPITCH] * 0.5; tv[14] = Q[P_CROLL] * 0.5; m3EulerA(P.Rtmp, tv, 12);
  m3Mul(P.Rw, P.Rp, P.Rtmp);
  tv[8] = 0; tv[9] = 0.075 * H; tv[10] = 0; offs(J, J_WAIST, J_PELVIS, P.Rp);
  // the chest's half turn is the same matrix as the waist's (P.Rtmp still holds it)
  m3Mul(P.Rc, P.Rw, P.Rtmp);
  const sq = 1 + Q[P_SQUASH];
  tv[8] = 0.004 * H; tv[9] = 0.12 * H * sq; tv[10] = 0; offs(J, J_CHEST, J_WAIST, P.Rw);
  tv[8] = 0.008 * H; tv[9] = 0.115 * H * sq; tv[10] = 0; offs(J, J_NECK, J_CHEST, P.Rc);
  tv[12] = Q[P_NYAW]; tv[13] = Q[P_NPITCH]; tv[14] = 0; m3EulerA(P.Rtmp, tv, 12);
  m3Mul(P.Rh, P.Rc, P.Rtmp);
  tv[8] = 0.012 * H; tv[9] = 0.09 * H; tv[10] = 0; offs(J, J_HEAD, J_NECK, P.Rh);
  // shoulders (protraction moves them forward along the chest's x)
  tv[8] = Q[P_SHL] * sc; tv[9] = 0.085 * H; tv[10] = -P.shW; offs(J, J_SHL, J_CHEST, P.Rc);
  tv[8] = Q[P_SHR] * sc; tv[9] = 0.085 * H; tv[10] = P.shW; offs(J, J_SHR, J_CHEST, P.Rc);
  // hips
  tv[8] = 0; tv[9] = -0.035 * H; tv[10] = -P.hipW; offs(J, J_HIPL, J_PELVIS, P.Rp);
  tv[8] = 0; tv[9] = -0.035 * H; tv[10] = P.hipW; offs(J, J_HIPR, J_PELVIS, P.Rp);

  // ---- legs: targets in root space, or pelvis space when airborne (P_FLOC)
  const loc = Q[P_FLOC];
  for (let side = 0; side < 2; side++) {
    const ix = side === 0 ? P_FLX : P_FRX;
    let tx = Q[ix] * sc, ty = Q[ix + 1] * sc, tz = Q[ix + 2] * sc;
    if (loc > 0) {
      // pelvis-local: offset from the neutral pelvis height, rotated with the pelvis
      const R = P.Rp, lx = tx, ly = ty - P.pelvisY, lz = tz;
      const px = J[3] + R[0] * lx + R[3] * ly + R[6] * lz;
      const py = J[4] + R[1] * lx + R[4] * ly + R[7] * lz;
      const pz = J[5] + R[2] * lx + R[5] * ly + R[8] * lz;
      tx += (px - tx) * loc; ty += (py - ty) * loc; tz += (pz - tz) * loc;
    }
    const hip = side === 0 ? J_HIPL : J_HIPR, kn = hip + 1, an = hip + 2, toe = hip + 3;
    const fy = side === 0 ? Q[P_FYL] : Q[P_FYR];
    const flare = side === 0 ? Q[P_KNL] : Q[P_KNR];
    const zs = side === 0 ? -1 : 1;
    // knee pole: forward along the foot direction, out to the side by flare, blended with pelvis forward
    const cfy = Math.cos(fy), sfy = Math.sin(fy);
    const pfx = P.Rp[0], pfz = P.Rp[2];
    let polx = cfy * 0.6 + pfx * 0.4, poly = 0.15, polz = -sfy * 0.6 + pfz * 0.4 + zs * flare;
    if (loc > 0.5) { polx = P.Rp[0] + P.Rp[3] * 0.3; poly = P.Rp[1] + P.Rp[4] * 0.3; polz = P.Rp[2] + P.Rp[5] * 0.3 + zs * flare; }
    tv[0] = tx; tv[1] = ty; tv[2] = tz; tv[3] = P.thigh; tv[4] = P.shin; tv[5] = polx; tv[6] = poly; tv[7] = polz; ik(J, hip, kn, an);
    // toe: foot direction from yaw + pitch (pitch > 0 lifts the toe)
    const fp = side === 0 ? Q[P_FLP] : Q[P_FRP];
    const cp = Math.cos(fp);
    let dxf = cfy * cp, dyf = Math.sin(fp), dzf = -sfy * cp;
    if (loc > 0) {
      // airborne: point toes along the shin-perpendicular in the pelvis frame
      const R = P.Rp;
      const ax2 = R[0] * cp + R[3] * Math.sin(fp - 0.6), ay2 = R[1] * cp + R[4] * Math.sin(fp - 0.6), az2 = R[2] * cp + R[5] * Math.sin(fp - 0.6);
      dxf += (ax2 - dxf) * loc; dyf += (ay2 - dyf) * loc; dzf += (az2 - dzf) * loc;
    }
    const fl = Math.sqrt(dxf * dxf + dyf * dyf + dzf * dzf) || 1;
    tv[8] = J[an * 3] + dxf / fl * P.foot; tv[9] = J[an * 3 + 1] + dyf / fl * P.foot - P.ankleH * 0.55 * (1 - loc); tv[10] = J[an * 3 + 2] + dzf / fl * P.foot; setJ(J, toe);
  }

  // ---- arms: wrist targets in body space (+ chest translation if P_HFOL)
  const fol = Q[P_HFOL];
  // chest displacement from its neutral spot
  const cdx = (J[J_CHEST * 3] - 0.004 * H) * fol, cdy = (J[J_CHEST * 3 + 1] - (P.pelvisY + 0.195 * H)) * fol, cdz = J[J_CHEST * 3 + 2] * fol;
  for (let side = 0; side < 2; side++) {
    const ix = side === 0 ? P_HLX : P_HRX;
    const sh = side === 0 ? J_SHL : J_SHR, el = sh + 1, wr = sh + 2, hand = sh + 3;
    const tx = Q[ix] * sc + cdx, ty = Q[ix + 1] * sc + cdy, tz = Q[ix + 2] * sc + cdz;
    const flare = side === 0 ? Q[P_ELL] : Q[P_ELR];
    const zs = side === 0 ? -1 : 1;
    const up = Q[P_ELUP];
    // elbow pole: down and back, out to the side with flare, up for hooks
    const R = P.Rc;
    const lx = -0.45 + up * 0.2, ly = -1 + up * 1.6, lz = zs * (0.25 + flare * 0.9);
    const polx = R[0] * lx + R[3] * ly + R[6] * lz, poly = R[1] * lx + R[4] * ly + R[7] * lz, polz = R[2] * lx + R[5] * ly + R[8] * lz;
    tv[0] = tx; tv[1] = ty; tv[2] = tz; tv[3] = P.upper; tv[4] = P.fore; tv[5] = polx; tv[6] = poly; tv[7] = polz; ik(J, sh, el, wr);
    // hand centre continues along the forearm
    const ex = J[wr * 3] - J[el * 3], ey = J[wr * 3 + 1] - J[el * 3 + 1], ez = J[wr * 3 + 2] - J[el * 3 + 2];
    const el2 = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1;
    const hl = 0.042 * H;
    tv[8] = J[wr * 3] + ex / el2 * hl; tv[9] = J[wr * 3 + 1] + ey / el2 * hl; tv[10] = J[wr * 3 + 2] + ez / el2 * hl; setJ(J, hand);
  }
}

/** Body space -> world (mirror x by facing). Rotation frames are mirrored too (and kept right-handed). */
export function toWorld(P, x, y, z, facing) {
  const J = P.J, Wj = P.Wj;
  P.x = x; P.y = y; P.z = z; P.facing = facing;
  for (let j = 0; j < J_N; j++) {
    Wj[j * 3] = x + facing * J[j * 3];
    Wj[j * 3 + 1] = y + J[j * 3 + 1];
    Wj[j * 3 + 2] = z + J[j * 3 + 2];
  }
}

// ---------------------------------------------------------------- emit

const V = new Float32Array(9);   // scratch frame (x, y, z axes)
const ta = new Float64Array(16); // scratch arguments for the emit helpers (avoids boxed doubles)

/** World axis from a body-space rotation column c of R, mirrored. */
function wcol(P, R, c, o) {
  V[o] = R[c * 3] * P.facing; V[o + 1] = R[c * 3 + 1]; V[o + 2] = R[c * 3 + 2];
}
/** Build V from body frame R (mirrored); flips z if the mirror made it left-handed. */
function frameFrom(P, R) {
  wcol(P, R, 0, 0); wcol(P, R, 1, 3); wcol(P, R, 2, 6);
  if (P.facing < 0) { V[6] = -V[6]; V[7] = -V[7]; V[8] = -V[8]; }
}
/** Frame along a bone a->b (y axis), x toward ref (world), right-handed. */
function frameBone(Wj, a, b) {
  const rx = ta[12], ry = ta[13], rz = ta[14];
  let yx = Wj[b * 3] - Wj[a * 3], yy = Wj[b * 3 + 1] - Wj[a * 3 + 1], yz = Wj[b * 3 + 2] - Wj[a * 3 + 2];
  const l = Math.sqrt(yx * yx + yy * yy + yz * yz) || 1; yx /= l; yy /= l; yz /= l;
  const d = rx * yx + ry * yy + rz * yz;
  let xx = rx - yx * d, xy = ry - yy * d, xz = rz - yz * d;
  let xl = Math.sqrt(xx * xx + xy * xy + xz * xz);
  if (xl < 1e-4) { xx = yy; xy = -yx; xz = 0; xl = Math.sqrt(xx * xx + xy * xy) || 1; if (xl < 1e-4) { xx = 1; xy = 0; xz = 0; xl = 1; } }
  xx /= xl; xy /= xl; xz /= xl;
  V[0] = xx; V[1] = xy; V[2] = xz;
  V[3] = yx; V[4] = yy; V[5] = yz;
  // z = x cross y
  V[6] = xy * yz - xz * yy; V[7] = xz * yx - xx * yz; V[8] = xx * yy - xy * yx;
  return l;
}

/** Blob on the current frame V, centred at world (cx,cy,cz) + V * (ox, oy, oz). */
// (writes the instance in place rather than calling pushBlob: fewer boxed doubles crossing calls)
function blobV(B, mat, slot, C, ci) {
  if (B.n >= B.max) return;
  const cx = ta[0], cy = ta[1], cz = ta[2], ox = ta[3], oy = ta[4], oz = ta[5], sx = ta[6], sy = ta[7], sz = ta[8], bevel = ta[9], emi = ta[10], gloss = ta[11];
  const d = B.data, o = B.n * 20;
  d[o] = cx + V[0] * ox + V[3] * oy + V[6] * oz; d[o + 1] = cy + V[1] * ox + V[4] * oy + V[7] * oz; d[o + 2] = cz + V[2] * ox + V[5] * oy + V[8] * oz; d[o + 3] = bevel;
  d[o + 4] = V[0] * sx; d[o + 5] = V[1] * sx; d[o + 6] = V[2] * sx; d[o + 7] = mat;
  d[o + 8] = V[3] * sy; d[o + 9] = V[4] * sy; d[o + 10] = V[5] * sy; d[o + 11] = slot;
  d[o + 12] = V[6] * sz; d[o + 13] = V[7] * sz; d[o + 14] = V[8] * sz; d[o + 15] = emi;
  d[o + 16] = C[ci]; d[o + 17] = C[ci + 1]; d[o + 18] = C[ci + 2]; d[o + 19] = gloss;
  B.n++;
}

function cap(Cb, Wj, a, b, slot, C, ci, mat) {
  if (Cb.n >= Cb.max) return;
  const ra = ta[0], rb = ta[1], rx = ta[2], ry = ta[3], rz = ta[4], gloss = ta[5];
  const d = Cb.data, o = Cb.n * 20;
  d[o] = Wj[a * 3]; d[o + 1] = Wj[a * 3 + 1]; d[o + 2] = Wj[a * 3 + 2]; d[o + 3] = ra;
  d[o + 4] = Wj[b * 3]; d[o + 5] = Wj[b * 3 + 1]; d[o + 6] = Wj[b * 3 + 2]; d[o + 7] = rb;
  d[o + 8] = rx; d[o + 9] = ry; d[o + 10] = rz; d[o + 11] = slot;
  d[o + 12] = C[ci]; d[o + 13] = C[ci + 1]; d[o + 14] = C[ci + 2]; d[o + 15] = gloss;
  d[o + 16] = 0; d[o + 17] = mat; d[o + 18] = 0; d[o + 19] = 0;
  Cb.n++;
}

const MAT_SUIT = 0, MAT_SKIN = 1, MAT_ARMOR = 2, MAT_VISOR = 5;
const C_SKIN = 0, C_SUIT = 3, C_ACC = 6, C_VIS = 9, C_DARK = 12;

/**
 * Emit the puppet's parts. glow = energy on the fists (0..1), flash = white hit flash (0..1).
 * About 13 capsules and 27 blobs (~22k triangles).
 */
export function emitPuppet(P, Bb, Cb, glow, flash) {
  // drawScale: the animator's live body scale (setAnimatorScale), so radii grow with the joints
  const Wj = P.Wj, H = P.H * (P.drawScale > 0 ? P.drawScale : 1), Wd = P.W, s = P.slot, C = P.colors, f = P.facing;
  const fw = P.facing;
  const emi = flash;
  const fwdX = P.Rc[0] * fw, fwdY = P.Rc[1], fwdZ = P.Rc[2];   // chest forward (world)

  // ---------- legs
  // thigh: thick at the hip, tapering to the knee; shin with a calf blob
  for (let side = 0; side < 2; side++) {
    const hip = side === 0 ? J_HIPL : J_HIPR, kn = hip + 1, an = hip + 2, toe = hip + 3;
    const ka = 1 + 0.12 * (Wd - 1);
    (ta[0] = 0.060 * H * ka, ta[1] = 0.040 * H * ka, ta[2] = fwdX, ta[3] = fwdY, ta[4] = fwdZ, ta[5] = 0.22, cap(Cb, Wj, hip, kn, s, C, C_SUIT, MAT_SUIT));
    (ta[0] = 0.038 * H * ka, ta[1] = 0.024 * H, ta[2] = fwdX, ta[3] = fwdY, ta[4] = fwdZ, ta[5] = 0.22, cap(Cb, Wj, kn, an, s, C, C_SUIT, MAT_SUIT));
    // quad muscle (front of thigh)
    const tl = (ta[12] = fwdX, ta[13] = fwdY, ta[14] = fwdZ, frameBone(Wj, hip, kn));
    (ta[0] = Wj[hip * 3], ta[1] = Wj[hip * 3 + 1], ta[2] = Wj[hip * 3 + 2], ta[3] = 0.012 * H, ta[4] = tl * 0.45, ta[5] = 0, ta[6] = 0.05 * H * ka, ta[7] = tl * 0.42, ta[8] = 0.052 * H * ka, ta[9] = 0, ta[10] = emi, ta[11] = 0.22, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
    // calf (back of shin)
    const sl = (ta[12] = fwdX, ta[13] = fwdY, ta[14] = fwdZ, frameBone(Wj, kn, an));
    (ta[0] = Wj[kn * 3], ta[1] = Wj[kn * 3 + 1], ta[2] = Wj[kn * 3 + 2], ta[3] = -0.012 * H, ta[4] = sl * 0.3, ta[5] = 0, ta[6] = 0.038 * H * ka, ta[7] = sl * 0.28, ta[8] = 0.036 * H * ka, ta[9] = 0, ta[10] = emi, ta[11] = 0.22, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
    // knee pad (accent)
    (ta[0] = Wj[kn * 3], ta[1] = Wj[kn * 3 + 1], ta[2] = Wj[kn * 3 + 2], ta[3] = 0.026 * H, ta[4] = 0.0, ta[5] = 0, ta[6] = 0.022 * H, ta[7] = 0.03 * H, ta[8] = 0.03 * H, ta[9] = 0.012 * H, ta[10] = emi, ta[11] = 0.55, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
    // boot: shin cuff + foot box from ankle to toe
    (ta[0] = Wj[kn * 3], ta[1] = Wj[kn * 3 + 1], ta[2] = Wj[kn * 3 + 2], ta[3] = 0, ta[4] = sl * 0.82, ta[5] = 0, ta[6] = 0.034 * H, ta[7] = sl * 0.2, ta[8] = 0.033 * H, ta[9] = 0.012 * H, ta[10] = emi, ta[11] = 0.5, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
    const ux = Wj[toe * 3] - Wj[an * 3], uy = Wj[toe * 3 + 1] - Wj[an * 3 + 1], uz = Wj[toe * 3 + 2] - Wj[an * 3 + 2];
    (ta[12] = 0, ta[13] = 1, ta[14] = 0, frameBone(Wj, an, toe));
    // frameBone makes y along the foot; we want x along foot, y up: rotate axes (y->x, x->y, z->-z keeps handedness)
    const ax = V[3], ay = V[4], az = V[5], bx = V[0], by = V[1], bz = V[2];
    V[0] = ax; V[1] = ay; V[2] = az; V[3] = bx; V[4] = by; V[5] = bz; V[6] = -V[6]; V[7] = -V[7]; V[8] = -V[8];
    const flen = Math.sqrt(ux * ux + uy * uy + uz * uz);
    (ta[0] = Wj[an * 3], ta[1] = Wj[an * 3 + 1], ta[2] = Wj[an * 3 + 2], ta[3] = flen * 0.42, ta[4] = -0.012 * H, ta[5] = 0, ta[6] = flen * 0.62, ta[7] = 0.026 * H, ta[8] = 0.033 * H, ta[9] = 0.016 * H, ta[10] = emi, ta[11] = 0.45, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
  }

  // ---------- pelvis, waist, torso
  frameFrom(P, P.Rp);
  const px = Wj[J_PELVIS * 3], py = Wj[J_PELVIS * 3 + 1], pz = Wj[J_PELVIS * 3 + 2];
  (ta[0] = px, ta[1] = py, ta[2] = pz, ta[3] = -0.004 * H, ta[4] = 0.0, ta[5] = 0, ta[6] = 0.068 * H * (0.9 + 0.1 * Wd), ta[7] = 0.06 * H, ta[8] = 0.098 * H * (0.85 + 0.15 * Wd), ta[9] = 0, ta[10] = emi, ta[11] = 0.2, blobV(Bb, MAT_SUIT, s, C, C_DARK));
  // glutes
  (ta[0] = px, ta[1] = py, ta[2] = pz, ta[3] = -0.03 * H, ta[4] = -0.02 * H, ta[5] = 0, ta[6] = 0.05 * H, ta[7] = 0.055 * H, ta[8] = 0.09 * H * (0.85 + 0.15 * Wd), ta[9] = 0, ta[10] = emi, ta[11] = 0.2, blobV(Bb, MAT_SUIT, s, C, C_DARK));
  // belt (accent rounded box)
  (ta[0] = px, ta[1] = py, ta[2] = pz, ta[3] = 0.0, ta[4] = 0.045 * H, ta[5] = 0, ta[6] = 0.072 * H * (0.9 + 0.1 * Wd), ta[7] = 0.016 * H, ta[8] = 0.1 * H * (0.85 + 0.15 * Wd), ta[9] = 0.012 * H, ta[10] = emi, ta[11] = 0.6, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
  // belt buckle (glowing emblem)
  (ta[0] = px, ta[1] = py, ta[2] = pz, ta[3] = 0.07 * H * (0.9 + 0.1 * Wd), ta[4] = 0.045 * H, ta[5] = 0, ta[6] = 0.008 * H, ta[7] = 0.016 * H, ta[8] = 0.022 * H, ta[9] = 0.004 * H, ta[10] = emi + 0.3 + glow, ta[11] = 0.8, blobV(Bb, MAT_VISOR, s, C, C_VIS));
  // abdomen core capsule (waist to chest)
  (ta[0] = 0.075 * H * (0.85 + 0.15 * Wd), ta[1] = 0.085 * H * Wd, ta[2] = fwdX, ta[3] = fwdY, ta[4] = fwdZ, ta[5] = 0.25, cap(Cb, Wj, J_PELVIS, J_CHEST, s, C, C_SUIT, MAT_SUIT));
  // ribcage / chest (V taper with build)
  frameFrom(P, P.Rc);
  const cx = Wj[J_CHEST * 3], cy = Wj[J_CHEST * 3 + 1], cz = Wj[J_CHEST * 3 + 2];
  (ta[0] = cx, ta[1] = cy, ta[2] = cz, ta[3] = -0.004 * H, ta[4] = 0.012 * H, ta[5] = 0, ta[6] = 0.07 * H * (0.85 + 0.15 * Wd), ta[7] = 0.095 * H, ta[8] = 0.105 * H * Wd, ta[9] = 0, ta[10] = emi, ta[11] = 0.3, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
  // pecs
  (ta[0] = cx, ta[1] = cy, ta[2] = cz, ta[3] = 0.04 * H, ta[4] = 0.04 * H, ta[5] = -0.045 * H * Wd, ta[6] = 0.035 * H, ta[7] = 0.04 * H, ta[8] = 0.05 * H * Wd, ta[9] = 0, ta[10] = emi, ta[11] = 0.3, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
  (ta[0] = cx, ta[1] = cy, ta[2] = cz, ta[3] = 0.04 * H, ta[4] = 0.04 * H, ta[5] = 0.045 * H * Wd, ta[6] = 0.035 * H, ta[7] = 0.04 * H, ta[8] = 0.05 * H * Wd, ta[9] = 0, ta[10] = emi, ta[11] = 0.3, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
  // chest emblem plate (accent)
  (ta[0] = cx, ta[1] = cy, ta[2] = cz, ta[3] = 0.07 * H, ta[4] = 0.03 * H, ta[5] = 0, ta[6] = 0.01 * H, ta[7] = 0.03 * H, ta[8] = 0.03 * H, ta[9] = 0.008 * H, ta[10] = emi + glow * 0.5, ta[11] = 0.7, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
  // lats / upper back
  (ta[0] = cx, ta[1] = cy, ta[2] = cz, ta[3] = -0.03 * H, ta[4] = 0.03 * H, ta[5] = 0, ta[6] = 0.05 * H, ta[7] = 0.07 * H, ta[8] = 0.11 * H * Wd, ta[9] = 0, ta[10] = emi, ta[11] = 0.3, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
  // traps
  (ta[0] = cx, ta[1] = cy, ta[2] = cz, ta[3] = -0.012 * H, ta[4] = 0.085 * H, ta[5] = 0, ta[6] = 0.04 * H, ta[7] = 0.03 * H, ta[8] = 0.075 * H * Wd, ta[9] = 0, ta[10] = emi, ta[11] = 0.3, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
  // shoulder bar (clavicles)
  (ta[0] = 0.034 * H * Wd, ta[1] = 0.034 * H * Wd, ta[2] = fwdX, ta[3] = fwdY, ta[4] = fwdZ, ta[5] = 0.3, cap(Cb, Wj, J_SHL, J_SHR, s, C, C_SUIT, MAT_SUIT));

  // ---------- neck and head
  (ta[0] = 0.033 * H * (0.9 + 0.1 * Wd), ta[1] = 0.028 * H, ta[2] = fwdX, ta[3] = fwdY, ta[4] = fwdZ, ta[5] = 0.3, cap(Cb, Wj, J_NECK, J_HEAD, s, C, C_SKIN, MAT_SKIN));
  frameFrom(P, P.Rh);
  const hx = Wj[J_HEAD * 3], hy = Wj[J_HEAD * 3 + 1], hz = Wj[J_HEAD * 3 + 2];
  // cranium
  (ta[0] = hx, ta[1] = hy, ta[2] = hz, ta[3] = 0.0, ta[4] = 0.01 * H, ta[5] = 0, ta[6] = 0.058 * H, ta[7] = 0.066 * H, ta[8] = 0.05 * H, ta[9] = 0, ta[10] = emi, ta[11] = 0.35, blobV(Bb, MAT_SKIN, s, C, C_SKIN));
  // jaw / chin
  (ta[0] = hx, ta[1] = hy, ta[2] = hz, ta[3] = 0.022 * H, ta[4] = -0.03 * H, ta[5] = 0, ta[6] = 0.034 * H, ta[7] = 0.03 * H, ta[8] = 0.038 * H, ta[9] = 0, ta[10] = emi, ta[11] = 0.35, blobV(Bb, MAT_SKIN, s, C, C_SKIN));
  // nose ridge
  (ta[0] = hx, ta[1] = hy, ta[2] = hz, ta[3] = 0.056 * H, ta[4] = 0.002 * H, ta[5] = 0, ta[6] = 0.012 * H, ta[7] = 0.016 * H, ta[8] = 0.008 * H, ta[9] = 0, ta[10] = emi, ta[11] = 0.35, blobV(Bb, MAT_SKIN, s, C, C_SKIN));
  // hair / cowl cap (primary dark)
  (ta[0] = hx, ta[1] = hy, ta[2] = hz, ta[3] = -0.008 * H, ta[4] = 0.026 * H, ta[5] = 0, ta[6] = 0.06 * H, ta[7] = 0.054 * H, ta[8] = 0.052 * H, ta[9] = 0, ta[10] = emi, ta[11] = 0.45, blobV(Bb, MAT_SUIT, s, C, C_DARK));
  // visor band across the eyes (reads which way the fighter looks)
  (ta[0] = hx, ta[1] = hy, ta[2] = hz, ta[3] = 0.045 * H, ta[4] = 0.016 * H, ta[5] = 0, ta[6] = 0.016 * H, ta[7] = 0.009 * H, ta[8] = 0.04 * H, ta[9] = 0.004 * H, ta[10] = emi + 0.6 + glow, ta[11] = 0.9, blobV(Bb, MAT_VISOR, s, C, C_VIS));

  // ---------- arms
  for (let side = 0; side < 2; side++) {
    const sh = side === 0 ? J_SHL : J_SHR, el = sh + 1, wr = sh + 2, hand = sh + 3;
    // elbow plane normal as reference so muscles sit on the right side
    const ref = fwdX, refy = fwdY, refz = fwdZ;
    (ta[0] = 0.036 * H * (0.85 + 0.15 * Wd), ta[1] = 0.026 * H * (0.9 + 0.1 * Wd), ta[2] = ref, ta[3] = refy, ta[4] = refz, ta[5] = 0.25, cap(Cb, Wj, sh, el, s, C, C_SUIT, MAT_SUIT));
    (ta[0] = 0.028 * H * (0.9 + 0.1 * Wd), ta[1] = 0.019 * H, ta[2] = ref, ta[3] = refy, ta[4] = refz, ta[5] = 0.3, cap(Cb, Wj, el, wr, s, C, C_SKIN, MAT_SKIN));
    // deltoid (accent shoulder pad)
    const ul = (ta[12] = fwdX, ta[13] = fwdY, ta[14] = fwdZ, frameBone(Wj, sh, el));
    (ta[0] = Wj[sh * 3], ta[1] = Wj[sh * 3 + 1], ta[2] = Wj[sh * 3 + 2], ta[3] = 0, ta[4] = ul * 0.12, ta[5] = 0, ta[6] = 0.05 * H * (0.85 + 0.15 * Wd), ta[7] = 0.06 * H, ta[8] = 0.05 * H * (0.85 + 0.15 * Wd), ta[9] = 0, ta[10] = emi, ta[11] = 0.55, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
    // biceps
    (ta[0] = Wj[sh * 3], ta[1] = Wj[sh * 3 + 1], ta[2] = Wj[sh * 3 + 2], ta[3] = 0.012 * H, ta[4] = ul * 0.55, ta[5] = 0, ta[6] = 0.034 * H * Wd, ta[7] = ul * 0.36, ta[8] = 0.032 * H * Wd, ta[9] = 0, ta[10] = emi, ta[11] = 0.25, blobV(Bb, MAT_SUIT, s, C, C_SUIT));
    // forearm bulge + glove cuff
    const fl = (ta[12] = fwdX, ta[13] = fwdY, ta[14] = fwdZ, frameBone(Wj, el, wr));
    (ta[0] = Wj[el * 3], ta[1] = Wj[el * 3 + 1], ta[2] = Wj[el * 3 + 2], ta[3] = 0, ta[4] = fl * 0.3, ta[5] = 0, ta[6] = 0.032 * H * (0.9 + 0.1 * Wd), ta[7] = fl * 0.32, ta[8] = 0.03 * H * (0.9 + 0.1 * Wd), ta[9] = 0, ta[10] = emi, ta[11] = 0.3, blobV(Bb, MAT_SKIN, s, C, C_SKIN));
    (ta[0] = Wj[el * 3], ta[1] = Wj[el * 3 + 1], ta[2] = Wj[el * 3 + 2], ta[3] = 0, ta[4] = fl * 0.84, ta[5] = 0, ta[6] = 0.026 * H, ta[7] = fl * 0.2, ta[8] = 0.026 * H, ta[9] = 0.01 * H, ta[10] = emi, ta[11] = 0.5, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
    // fist: rounded box along the forearm direction
    (ta[12] = fwdX, ta[13] = fwdY, ta[14] = fwdZ, frameBone(Wj, wr, hand));
    (ta[0] = Wj[hand * 3], ta[1] = Wj[hand * 3 + 1], ta[2] = Wj[hand * 3 + 2], ta[3] = 0, ta[4] = 0, ta[5] = 0, ta[6] = 0.03 * H, ta[7] = 0.04 * H, ta[8] = 0.025 * H, ta[9] = 0.016 * H, ta[10] = emi + glow * 1.5, ta[11] = 0.5, blobV(Bb, MAT_ARMOR, s, C, C_ACC));
  }
}

export const PUPPET_PARTS = { capsules: 13, blobs: 31 };
