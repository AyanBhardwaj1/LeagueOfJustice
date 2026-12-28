// League of Justice: pooled effects. Owner: render.
// Billboard particles (sparks, glows, rings, dust, smoke, sweat, chips) in two pools (additive, alpha)
// and 3D debris chunks drawn as rounded boxes through the blob batch. Fixed-size pools allocated once;
// a full pool recycles its oldest slot. Nothing allocates after createFx().

import { pushBlob } from './inst.js';

const PF = 22; // floats per particle
// layout: 0-2 pos, 3-5 vel, 6 size, 7 grow, 8-11 rgba, 12 life, 13 maxLife, 14 shape, 15 rot, 16 rotVel,
//         17 stretch, 18 gravity, 19 drag, 20 aspect, 21 fadePow
export const FX_FLOATS = 16; // instance floats per particle

export const SH_GLOW = 0, SH_SPARK = 1, SH_SMOKE = 2, SH_RING = 3, SH_STAR = 4, SH_DROP = 5, SH_CHIP = 6, SH_DISC = 7;

function createPool(max) {
  return { d: new Float32Array(max * PF), max, next: 0, live: 0, inst: new Float32Array(max * FX_FLOATS), n: 0 };
}

export function createFx() {
  const F = {
    add: createPool(640),
    alpha: createPool(512),
    deb: { d: new Float32Array(128 * 20), max: 128, next: 0 },
    rng: 0x9e3779b9 | 0,
    floorY: 0,
  };
  return F;
}

export function rand(F) {
  let x = F.rng | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  F.rng = x;
  return ((x >>> 0) / 4294967296);
}
function rs(F) { return rand(F) * 2 - 1; }

/** Spawn one particle; returns its offset (always succeeds: recycles the oldest). */
export function spawn(P, x, y, z, vx, vy, vz, size, grow, r, g, b, a, life, shape, stretch, gravity, drag, rot, rotVel, aspect, fadePow) {
  const i = P.next;
  P.next = (P.next + 1) % P.max;
  const d = P.d, o = i * PF;
  d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
  d[o + 6] = size; d[o + 7] = grow; d[o + 8] = r; d[o + 9] = g; d[o + 10] = b; d[o + 11] = a;
  d[o + 12] = life; d[o + 13] = life; d[o + 14] = shape; d[o + 15] = rot; d[o + 16] = rotVel;
  d[o + 17] = stretch; d[o + 18] = gravity; d[o + 19] = drag; d[o + 20] = aspect || 1; d[o + 21] = fadePow || 1;
  return o;
}

/**
 * Allocation-free spawn for per-frame emitters: fill SQ (start from SQ.set(SQ_DEFAULT)), then spawnQ(pool).
 * SQ layout = spawn() argument order: 0-2 pos, 3-5 vel, 6 size, 7 grow, 8-11 rgba, 12 life, 13 shape, 14 stretch,
 * 15 gravity, 16 drag, 17 rot, 18 rotVel, 19 aspect, 20 fadePow.
 */
export const SQ = new Float64Array(21);
export const SQ_DEFAULT = new Float64Array([0, 0, 0, 0, 0, 0, 0.1, 0, 1, 1, 1, 1, 0.3, 0, 0, 0, 0, 0, 0, 1, 1]);
export function spawnQ(P) {
  const i = P.next;
  P.next = (P.next + 1) % P.max;
  const d = P.d, o = i * PF, q = SQ;
  d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[3]; d[o + 4] = q[4]; d[o + 5] = q[5];
  d[o + 6] = q[6]; d[o + 7] = q[7]; d[o + 8] = q[8]; d[o + 9] = q[9]; d[o + 10] = q[10]; d[o + 11] = q[11];
  d[o + 12] = q[12]; d[o + 13] = q[12]; d[o + 14] = q[13]; d[o + 15] = q[17]; d[o + 16] = q[18];
  d[o + 17] = q[14]; d[o + 18] = q[15]; d[o + 19] = q[16]; d[o + 20] = q[19] || 1; d[o + 21] = q[20] || 1;
}

function updatePool(P, dt, floorY) {
  const d = P.d;
  let n = 0;
  const inst = P.inst;
  for (let i = 0; i < P.max; i++) {
    const o = i * PF;
    if (d[o + 12] <= 0) continue;
    d[o + 12] -= dt;
    if (d[o + 12] <= 0) continue;
    const drag = Math.exp(-d[o + 19] * dt);
    d[o + 3] *= drag; d[o + 4] = d[o + 4] * drag - d[o + 18] * dt; d[o + 5] *= drag;
    d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
    if (d[o + 18] > 0 && d[o + 1] < floorY + 0.01) { d[o + 1] = floorY + 0.01; d[o + 4] *= -0.35; d[o + 3] *= 0.6; }
    d[o + 6] += d[o + 7] * dt;
    if (d[o + 6] < 0.001) d[o + 6] = 0.001;
    d[o + 15] += d[o + 16] * dt;
    const age = 1 - d[o + 12] / d[o + 13];
    const fade = Math.pow(1 - age, d[o + 21]);
    const q = n * FX_FLOATS;
    inst[q] = d[o]; inst[q + 1] = d[o + 1]; inst[q + 2] = d[o + 2]; inst[q + 3] = d[o + 6];
    inst[q + 4] = d[o + 8]; inst[q + 5] = d[o + 9]; inst[q + 6] = d[o + 10]; inst[q + 7] = d[o + 11] * fade;
    inst[q + 8] = d[o + 3]; inst[q + 9] = d[o + 4]; inst[q + 10] = d[o + 5]; inst[q + 11] = d[o + 14];
    inst[q + 12] = d[o + 15]; inst[q + 13] = d[o + 17]; inst[q + 14] = age; inst[q + 15] = d[o + 20];
    n++;
  }
  P.n = n;
}

export function updateFx(F, dt) {
  updatePool(F.add, dt, F.floorY);
  updatePool(F.alpha, dt, F.floorY);
}

export function clearFx(F) {
  F.add.d.fill(0); F.alpha.d.fill(0); F.deb.d.fill(0);
  F.add.n = 0; F.alpha.n = 0;
}

// ---------------------------------------------------------------- emitters
// colour arguments are linear intensities (can exceed 1 for hot additive light)

/**
 * Hit spark by strength 0..4 at (x,y,z) with the attack direction dir (+1 / -1).
 * counter: brighter, extra star. Light hits: small white pop; heavy: big flash disc, long streaks.
 */
export function hitSpark(F, x, y, z, dir, strength, counter, r, g, b, reduce) {
  const s = strength < 0 ? 0 : strength > 4 ? 4 : strength;
  const k = 0.55 + s * 0.35;
  const red = reduce ? 0.45 : 1;
  const A = F.add;
  // impact flash disc
  spawn(A, x, y, z + 0.05, 0, 0, 0, 0.18 * k, 1.6 * k, r * 3 * red, g * 3 * red, b * 3 * red, 1, 0.09 + 0.02 * s, SH_DISC, 0, 0, 0, 0, 0, 1, 1.5);
  spawn(A, x, y, z + 0.06, 0, 0, 0, 0.32 * k, 0.6 * k, 2.4 * red, 2.2 * red, 2.0 * red, 0.9, 0.06 + 0.015 * s, SH_GLOW, 0, 0, 0, 0, 0, 1, 1);
  if (s >= 2 || counter) spawn(A, x, y, z + 0.07, 0, 0, 0, 0.45 * k, 1.2, r * 2.5 * red, g * 2.5 * red, b * 2.5 * red, 1, 0.12, SH_STAR, 0, 0, 0, rand(F) * 3, 0, 1, 2);
  // shock ring
  spawn(A, x, y, z + 0.04, 0, 0, 0, 0.1 * k, 4.5 * k, r * 1.6, g * 1.6, b * 1.6, 0.9, 0.16 + 0.03 * s, SH_RING, 0, 0, 0, 0, 0, 1, 1.2);
  // streaks thrown along the attack direction
  const nS = 5 + s * 5 + (counter ? 6 : 0);
  for (let i = 0; i < nS; i++) {
    const ang = rs(F) * (0.9 + 0.2 * s) + (rand(F) < 0.25 ? Math.PI : 0) * 0.6;
    const sp = (3 + rand(F) * 6) * (0.7 + 0.35 * s);
    const vx = Math.cos(ang) * sp * dir, vy = Math.sin(ang) * sp + 1.0;
    spawn(A, x, y, z + 0.05, vx, vy, rs(F) * 1.5, 0.012 + 0.006 * s, -0.01, r * 2.2, g * 2.2, b * 2.2, 1,
      0.12 + rand(F) * 0.14 + s * 0.03, SH_SPARK, 0.016, 6, 2.5, 0, 0, 1, 1);
  }
  // hot embers that fall
  const nE = s * 3;
  for (let i = 0; i < nE; i++) {
    spawn(A, x, y, z, rs(F) * 3 * dir + dir * 2, rand(F) * 4, rs(F) * 2, 0.02, -0.02, r * 1.5, g * 1.2, b * 0.8, 1,
      0.4 + rand(F) * 0.4, SH_GLOW, 0, 9, 1.0, 0, 0, 1, 1);
  }
}

/** Blocked hit: blue-white flat flash and short sparks back toward the attacker. */
export function blockSpark(F, x, y, z, dir, strength, reduce) {
  const s = strength < 0 ? 0 : strength > 4 ? 4 : strength;
  const k = 0.6 + s * 0.25;
  const red = reduce ? 0.5 : 1;
  const A = F.add;
  spawn(A, x, y, z + 0.05, 0, 0, 0, 0.22 * k, 0.8, 0.9 * red, 1.4 * red, 2.4 * red, 1, 0.08, SH_DISC, 0, 0, 0, 0, 0, 0.55, 1.5);
  spawn(A, x, y, z + 0.06, 0, 0, 0, 0.3 * k, 0.4, 0.8 * red, 1.1 * red, 1.8 * red, 0.8, 0.07, SH_GLOW, 0, 0, 0, 0, 0, 1, 1);
  const n = 4 + s * 3;
  for (let i = 0; i < n; i++) {
    const ang = rs(F) * 1.3;
    const sp = 2.5 + rand(F) * 4;
    spawn(A, x, y, z + 0.05, -Math.cos(ang) * sp * dir, Math.sin(ang) * sp, rs(F), 0.01, 0, 0.8, 1.2, 2.2, 1,
      0.1 + rand(F) * 0.1, SH_SPARK, 0.012, 3, 3, 0, 0, 1, 1);
  }
}

/** Perfect guard: crisp expanding double ring and a white star. */
export function perfectRing(F, x, y, z, reduce) {
  const A = F.add;
  const red = reduce ? 0.5 : 1;
  spawn(A, x, y, z + 0.08, 0, 0, 0, 0.15, 7, 1.6 * red, 2.0 * red, 2.6 * red, 1, 0.28, SH_RING, 0, 0, 0, 0, 0, 1, 1);
  spawn(A, x, y, z + 0.08, 0, 0, 0, 0.1, 4, 2.5 * red, 2.5 * red, 2.5 * red, 1, 0.22, SH_RING, 0, 0, 0, 0, 0, 1, 1);
  spawn(A, x, y, z + 0.1, 0, 0, 0, 0.6, 0.5, 2.5 * red, 2.6 * red, 3.0 * red, 1, 0.16, SH_STAR, 0, 0, 0, 0.4, 0, 1, 2);
}

/** Dust puffs on the floor (landing, dash, knockdown). amount ~1 small .. 4 big. */
export function dust(F, x, y, z, amount, dir, r, g, b) {
  const P = F.alpha;
  if (amount > 1.6) amount = 1.6;
  const n = (3 + amount * 6) | 0;
  for (let i = 0; i < n; i++) {
    const side = rs(F);
    spawn(P, x + side * 0.25 * amount, y + 0.04, z + rs(F) * 0.25, side * (0.8 + amount * 0.6) + dir * 0.8, 0.3 + rand(F) * 0.7, rs(F) * 0.4,
      0.08 + 0.05 * amount, 0.5 + 0.25 * amount, r, g, b, 0.35 + 0.08 * amount, 0.5 + rand(F) * 0.5 + amount * 0.1, SH_SMOKE, 0, -0.15, 2.2, rand(F) * 6, rs(F), 0.8, 1.4);
  }
}

/** Sweat drops flung from the head on hits. */
export function sweat(F, x, y, z, dir, n) {
  const P = F.alpha;
  for (let i = 0; i < n; i++) {
    spawn(P, x, y, z + rs(F) * 0.1, -dir * (1.0 + rand(F) * 2.5), 0.8 + rand(F) * 2.2, rs(F) * 0.8, 0.018 + rand(F) * 0.012, 0,
      0.75, 0.82, 0.9, 0.85, 0.45 + rand(F) * 0.3, SH_DROP, 0, 9.8, 0.3, 0, 0, 1.3, 2);
  }
}

/** Generic glow burst (super flash, breakaway, energy). */
export function burst(F, x, y, z, r, g, b, size, n) {
  const A = F.add;
  spawn(A, x, y, z + 0.1, 0, 0, 0, size * 0.4, size * 4, r, g, b, 1, 0.3, SH_RING, 0, 0, 0, 0, 0, 1, 1);
  spawn(A, x, y, z + 0.1, 0, 0, 0, size, size * 0.5, r * 0.8, g * 0.8, b * 0.8, 0.9, 0.35, SH_GLOW, 0, 0, 0, 0, 0, 1, 1.5);
  for (let i = 0; i < n; i++) {
    const a = rand(F) * Math.PI * 2, sp = 2 + rand(F) * 5;
    spawn(A, x, y, z, Math.cos(a) * sp, Math.sin(a) * sp, rs(F) * 2, 0.015, 0, r, g, b, 1, 0.25 + rand(F) * 0.3, SH_SPARK, 0.014, 2, 2.5, 0, 0, 1, 1);
  }
}

/** Energy trail particle (projectiles, glowing fists). */
export function trail(F, x, y, z, r, g, b, size) {
  spawn(F.add, x + rs(F) * 0.03, y + rs(F) * 0.03, z, rs(F) * 0.3, rs(F) * 0.3 + 0.2, 0, size, -size * 1.5, r, g, b, 0.8, 0.3, SH_GLOW, 0, 0, 1, 0, 0, 1, 1);
}

/** Stone chips + dust (wall break, floor crack, heavy impacts on the stage). */
export function chips(F, x, y, z, n, dir, r, g, b) {
  const P = F.alpha;
  for (let i = 0; i < n; i++) {
    spawn(P, x + rs(F) * 0.2, y + rs(F) * 0.4, z + rs(F) * 0.3, dir * (1 + rand(F) * 4) + rs(F), rand(F) * 4, rs(F) * 2, 0.02 + rand(F) * 0.025, 0,
      r, g, b, 1, 0.6 + rand(F) * 0.6, SH_CHIP, 0, 9.8, 0.4, rand(F) * 6, rs(F) * 12, 1, 3);
  }
}

// ---------------------------------------------------------------- 3D debris chunks

// layout (20 floats): 0-2 pos, 3-5 vel, 6-8 half size, 9-11 axis (unit), 12 angle, 13 angVel, 14-16 colour, 17 life, 18 bevel, 19 mat
export function debris(F, x, y, z, vx, vy, vz, hx, hy, hz, r, g, b, life) {
  const D = F.deb, d = D.d, o = D.next * 20;
  D.next = (D.next + 1) % D.max;
  d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
  d[o + 6] = hx; d[o + 7] = hy; d[o + 8] = hz;
  let ax = rs(F), ay = rs(F), az = rs(F); const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
  d[o + 9] = ax / l; d[o + 10] = ay / l; d[o + 11] = az / l;
  d[o + 12] = rand(F) * 6; d[o + 13] = rs(F) * 9;
  d[o + 14] = r; d[o + 15] = g; d[o + 16] = b; d[o + 17] = life; d[o + 18] = Math.min(hx, hy, hz) * 0.35; d[o + 19] = 3;
}

/** Physics + emit the chunks into the blob batch. */
export function updateDebris(F, dt, floorY, B) {
  const D = F.deb, d = D.d;
  for (let i = 0; i < D.max; i++) {
    const o = i * 20;
    if (d[o + 17] <= 0) continue;
    d[o + 17] -= dt;
    d[o + 4] -= 9.8 * dt;
    d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
    const bottom = floorY + d[o + 7];
    if (d[o + 1] < bottom) {
      d[o + 1] = bottom;
      if (d[o + 4] < -1) { d[o + 4] *= -0.3; d[o + 3] *= 0.6; d[o + 5] *= 0.6; d[o + 13] *= 0.5; }
      else { d[o + 4] = 0; d[o + 3] *= 0.9; d[o + 5] *= 0.9; d[o + 13] *= 0.9; }
    }
    d[o + 12] += d[o + 13] * dt;
    // shrink away over the last half second
    const k = d[o + 17] < 0.5 ? d[o + 17] / 0.5 : 1;
    // rotation matrix from axis-angle (Rodrigues)
    const ax = d[o + 9], ay = d[o + 10], az = d[o + 11], c = Math.cos(d[o + 12]), s = Math.sin(d[o + 12]), t = 1 - c;
    const m0 = t * ax * ax + c, m1 = t * ax * ay + s * az, m2 = t * ax * az - s * ay;
    const m3 = t * ax * ay - s * az, m4 = t * ay * ay + c, m5 = t * ay * az + s * ax;
    const m6 = t * ax * az + s * ay, m7 = t * ay * az - s * ax, m8 = t * az * az + c;
    pushBlob(B, d[o], d[o + 1], d[o + 2], d[o + 18] * k,
      m0, m1, m2, d[o + 6] * k, m3, m4, m5, d[o + 7] * k, m6, m7, m8, d[o + 8] * k,
      3, -1, 0, d[o + 14], d[o + 15], d[o + 16], 0.1);
  }
}
