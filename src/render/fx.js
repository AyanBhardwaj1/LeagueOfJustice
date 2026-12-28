// League of Justice: pooled effects. Owner: render.
// Billboard particles (sparks, glows, rings, dust, smoke, sweat, chips) in two pools (additive, alpha)
// and 3D debris chunks drawn as rounded boxes through the blob batch. Fixed-size pools allocated once;
// a full pool recycles its oldest slot. Nothing allocates after createFx().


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
    rng: 0x9e3779b9 | 0, ri: 0,
    floorY: 0,
    // per-frame inputs for updateFxQ (fields seeded with fractions stay unboxed doubles; arguments would be boxed)
    dtIn: 0.5, floorIn: 0.5,
  };
  F.dtIn = 0; F.floorIn = 0;
  return F;
}

export function rand(F) {
  let x = F.rng | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  F.rng = x;
  return ((x >>> 0) / 4294967296);
}
function rs(F) { return rand(F) * 2 - 1; }
// Random tables for the emitters: an int index walks them, so no double crosses a call (allocation-free in every JIT tier).
const RT = new Float32Array(1024), RS = new Float32Array(1024);
{ let x = 0x2545f491; for (let i = 0; i < 1024; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; RT[i] = (x >>> 0) / 4294967296; RS[i] = RT[i] * 2 - 1; } }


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

// reads the step from F.dtIn (a double argument to a call that is not inlined is boxed: one allocation a call)
function updatePool(P, F) {
  const dt = F.dtIn, floorY = F.floorY;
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
  F.dtIn = dt;
  updatePool(F.add, F);
  updatePool(F.alpha, F);
}
/** updateFx + updateDebris, reading F.dtIn and F.floorIn (no double crosses a call). */
export function updateFxQ(F, B) {
  updatePool(F.add, F);
  updatePool(F.alpha, F);
  debrisStep(F, B);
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
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.05; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.18 * k; SQ[7] = 1.6 * k; SQ[8] = r * 3 * red; SQ[9] = g * 3 * red; SQ[10] = b * 3 * red; SQ[11] = 1; SQ[12] = 0.09 + 0.02 * s; SQ[13] = SH_DISC; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1.5; spawnQ(A); }
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.06; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.32 * k; SQ[7] = 0.6 * k; SQ[8] = 2.4 * red; SQ[9] = 2.2 * red; SQ[10] = 2.0 * red; SQ[11] = 0.9; SQ[12] = 0.06 + 0.015 * s; SQ[13] = SH_GLOW; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  if (s >= 2 || counter) { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.07; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.45 * k; SQ[7] = 1.2; SQ[8] = r * 2.5 * red; SQ[9] = g * 2.5 * red; SQ[10] = b * 2.5 * red; SQ[11] = 1; SQ[12] = 0.12; SQ[13] = SH_STAR; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = RT[F.ri = (F.ri + 1) & 1023] * 3; SQ[18] = 0; SQ[19] = 1; SQ[20] = 2; spawnQ(A); }
  // shock ring
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.04; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.1 * k; SQ[7] = 4.5 * k; SQ[8] = r * 1.6; SQ[9] = g * 1.6; SQ[10] = b * 1.6; SQ[11] = 0.9; SQ[12] = 0.16 + 0.03 * s; SQ[13] = SH_RING; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1.2; spawnQ(A); }
  // streaks thrown along the attack direction
  const nS = 5 + s * 5 + (counter ? 6 : 0);
  for (let i = 0; i < nS; i++) {
    const ang = RS[F.ri = (F.ri + 1) & 1023] * (0.9 + 0.2 * s) + (RT[F.ri = (F.ri + 1) & 1023] < 0.25 ? Math.PI : 0) * 0.6;
    const sp = (3 + RT[F.ri = (F.ri + 1) & 1023] * 6) * (0.7 + 0.35 * s);
    const vx = Math.cos(ang) * sp * dir, vy = Math.sin(ang) * sp + 1.0;
    { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.05; SQ[3] = vx; SQ[4] = vy; SQ[5] = RS[F.ri = (F.ri + 1) & 1023] * 1.5; SQ[6] = 0.012 + 0.006 * s; SQ[7] = -0.01; SQ[8] = r * 2.2; SQ[9] = g * 2.2; SQ[10] = b * 2.2; SQ[11] = 1; SQ[12] = 0.12 + RT[F.ri = (F.ri + 1) & 1023] * 0.14 + s * 0.03; SQ[13] = SH_SPARK; SQ[14] = 0.016; SQ[15] = 6; SQ[16] = 2.5; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  }
  // hot embers that fall
  const nE = s * 3;
  for (let i = 0; i < nE; i++) {
    { SQ[0] = x; SQ[1] = y; SQ[2] = z; SQ[3] = RS[F.ri = (F.ri + 1) & 1023] * 3 * dir + dir * 2; SQ[4] = RT[F.ri = (F.ri + 1) & 1023] * 4; SQ[5] = RS[F.ri = (F.ri + 1) & 1023] * 2; SQ[6] = 0.02; SQ[7] = -0.02; SQ[8] = r * 1.5; SQ[9] = g * 1.2; SQ[10] = b * 0.8; SQ[11] = 1; SQ[12] = 0.4 + RT[F.ri = (F.ri + 1) & 1023] * 0.4; SQ[13] = SH_GLOW; SQ[14] = 0; SQ[15] = 9; SQ[16] = 1.0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  }
}

/** Blocked hit: blue-white flat flash and short sparks back toward the attacker. */
export function blockSpark(F, x, y, z, dir, strength, reduce) {
  const s = strength < 0 ? 0 : strength > 4 ? 4 : strength;
  const k = 0.6 + s * 0.25;
  const red = reduce ? 0.5 : 1;
  const A = F.add;
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.05; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.22 * k; SQ[7] = 0.8; SQ[8] = 0.9 * red; SQ[9] = 1.4 * red; SQ[10] = 2.4 * red; SQ[11] = 1; SQ[12] = 0.08; SQ[13] = SH_DISC; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 0.55; SQ[20] = 1.5; spawnQ(A); }
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.06; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.3 * k; SQ[7] = 0.4; SQ[8] = 0.8 * red; SQ[9] = 1.1 * red; SQ[10] = 1.8 * red; SQ[11] = 0.8; SQ[12] = 0.07; SQ[13] = SH_GLOW; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  const n = 4 + s * 3;
  for (let i = 0; i < n; i++) {
    const ang = RS[F.ri = (F.ri + 1) & 1023] * 1.3;
    const sp = 2.5 + RT[F.ri = (F.ri + 1) & 1023] * 4;
    { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.05; SQ[3] = -Math.cos(ang) * sp * dir; SQ[4] = Math.sin(ang) * sp; SQ[5] = RS[F.ri = (F.ri + 1) & 1023]; SQ[6] = 0.01; SQ[7] = 0; SQ[8] = 0.8; SQ[9] = 1.2; SQ[10] = 2.2; SQ[11] = 1; SQ[12] = 0.1 + RT[F.ri = (F.ri + 1) & 1023] * 0.1; SQ[13] = SH_SPARK; SQ[14] = 0.012; SQ[15] = 3; SQ[16] = 3; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  }
}

/** Perfect guard: crisp expanding double ring and a white star. */
export function perfectRing(F, x, y, z, reduce) {
  const A = F.add;
  const red = reduce ? 0.5 : 1;
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.08; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.15; SQ[7] = 7; SQ[8] = 1.6 * red; SQ[9] = 2.0 * red; SQ[10] = 2.6 * red; SQ[11] = 1; SQ[12] = 0.28; SQ[13] = SH_RING; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.08; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.1; SQ[7] = 4; SQ[8] = 2.5 * red; SQ[9] = 2.5 * red; SQ[10] = 2.5 * red; SQ[11] = 1; SQ[12] = 0.22; SQ[13] = SH_RING; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.1; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = 0.6; SQ[7] = 0.5; SQ[8] = 2.5 * red; SQ[9] = 2.6 * red; SQ[10] = 3.0 * red; SQ[11] = 1; SQ[12] = 0.16; SQ[13] = SH_STAR; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0.4; SQ[18] = 0; SQ[19] = 1; SQ[20] = 2; spawnQ(A); }
}

/** Dust puffs on the floor (landing, dash, knockdown). amount ~1 small .. 4 big. */
export function dust(F, x, y, z, amount, dir, r, g, b) {
  const P = F.alpha;
  if (amount > 1.6) amount = 1.6;
  const n = (3 + amount * 6) | 0;
  for (let i = 0; i < n; i++) {
    const side = RS[F.ri = (F.ri + 1) & 1023];
    { SQ[0] = x + side * 0.25 * amount; SQ[1] = y + 0.04; SQ[2] = z + RS[F.ri = (F.ri + 1) & 1023] * 0.25; SQ[3] = side * (0.8 + amount * 0.6) + dir * 0.8; SQ[4] = 0.3 + RT[F.ri = (F.ri + 1) & 1023] * 0.7; SQ[5] = RS[F.ri = (F.ri + 1) & 1023] * 0.4; SQ[6] = 0.08 + 0.05 * amount; SQ[7] = 0.5 + 0.25 * amount; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 0.35 + 0.08 * amount; SQ[12] = 0.5 + RT[F.ri = (F.ri + 1) & 1023] * 0.5 + amount * 0.1; SQ[13] = SH_SMOKE; SQ[14] = 0; SQ[15] = -0.15; SQ[16] = 2.2; SQ[17] = RT[F.ri = (F.ri + 1) & 1023] * 6; SQ[18] = RS[F.ri = (F.ri + 1) & 1023]; SQ[19] = 0.8; SQ[20] = 1.4; spawnQ(P); }
  }
}

/** Sweat drops flung from the head on hits. */
export function sweat(F, x, y, z, dir, n) {
  const P = F.alpha;
  for (let i = 0; i < n; i++) {
    { SQ[0] = x; SQ[1] = y; SQ[2] = z + RS[F.ri = (F.ri + 1) & 1023] * 0.1; SQ[3] = -dir * (1.0 + RT[F.ri = (F.ri + 1) & 1023] * 2.5); SQ[4] = 0.8 + RT[F.ri = (F.ri + 1) & 1023] * 2.2; SQ[5] = RS[F.ri = (F.ri + 1) & 1023] * 0.8; SQ[6] = 0.018 + RT[F.ri = (F.ri + 1) & 1023] * 0.012; SQ[7] = 0; SQ[8] = 0.75; SQ[9] = 0.82; SQ[10] = 0.9; SQ[11] = 0.85; SQ[12] = 0.45 + RT[F.ri = (F.ri + 1) & 1023] * 0.3; SQ[13] = SH_DROP; SQ[14] = 0; SQ[15] = 9.8; SQ[16] = 0.3; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1.3; SQ[20] = 2; spawnQ(P); }
  }
}

/** Generic glow burst (super flash, breakaway, energy). */
export function burst(F, x, y, z, r, g, b, size, n) {
  const A = F.add;
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.1; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = size * 0.4; SQ[7] = size * 4; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 1; SQ[12] = 0.3; SQ[13] = SH_RING; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  { SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.1; SQ[3] = 0; SQ[4] = 0; SQ[5] = 0; SQ[6] = size; SQ[7] = size * 0.5; SQ[8] = r * 0.8; SQ[9] = g * 0.8; SQ[10] = b * 0.8; SQ[11] = 0.9; SQ[12] = 0.35; SQ[13] = SH_GLOW; SQ[14] = 0; SQ[15] = 0; SQ[16] = 0; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1.5; spawnQ(A); }
  for (let i = 0; i < n; i++) {
    const a = RT[F.ri = (F.ri + 1) & 1023] * Math.PI * 2, sp = 2 + RT[F.ri = (F.ri + 1) & 1023] * 5;
    { SQ[0] = x; SQ[1] = y; SQ[2] = z; SQ[3] = Math.cos(a) * sp; SQ[4] = Math.sin(a) * sp; SQ[5] = RS[F.ri = (F.ri + 1) & 1023] * 2; SQ[6] = 0.015; SQ[7] = 0; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 1; SQ[12] = 0.25 + RT[F.ri = (F.ri + 1) & 1023] * 0.3; SQ[13] = SH_SPARK; SQ[14] = 0.014; SQ[15] = 2; SQ[16] = 2.5; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(A); }
  }
}

/** Energy trail particle (projectiles, glowing fists). */
export function trail(F, x, y, z, r, g, b, size) {
  { SQ[0] = x + RS[F.ri = (F.ri + 1) & 1023] * 0.03; SQ[1] = y + RS[F.ri = (F.ri + 1) & 1023] * 0.03; SQ[2] = z; SQ[3] = RS[F.ri = (F.ri + 1) & 1023] * 0.3; SQ[4] = RS[F.ri = (F.ri + 1) & 1023] * 0.3 + 0.2; SQ[5] = 0; SQ[6] = size; SQ[7] = -size * 1.5; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 0.8; SQ[12] = 0.3; SQ[13] = SH_GLOW; SQ[14] = 0; SQ[15] = 0; SQ[16] = 1; SQ[17] = 0; SQ[18] = 0; SQ[19] = 1; SQ[20] = 1; spawnQ(F.add); }
}

/** Stone chips + dust (wall break, floor crack, heavy impacts on the stage). */
export function chips(F, x, y, z, n, dir, r, g, b) {
  const P = F.alpha;
  for (let i = 0; i < n; i++) {
    { SQ[0] = x + RS[F.ri = (F.ri + 1) & 1023] * 0.2; SQ[1] = y + RS[F.ri = (F.ri + 1) & 1023] * 0.4; SQ[2] = z + RS[F.ri = (F.ri + 1) & 1023] * 0.3; SQ[3] = dir * (1 + RT[F.ri = (F.ri + 1) & 1023] * 4) + RS[F.ri = (F.ri + 1) & 1023]; SQ[4] = RT[F.ri = (F.ri + 1) & 1023] * 4; SQ[5] = RS[F.ri = (F.ri + 1) & 1023] * 2; SQ[6] = 0.02 + RT[F.ri = (F.ri + 1) & 1023] * 0.025; SQ[7] = 0; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 1; SQ[12] = 0.6 + RT[F.ri = (F.ri + 1) & 1023] * 0.6; SQ[13] = SH_CHIP; SQ[14] = 0; SQ[15] = 9.8; SQ[16] = 0.4; SQ[17] = RT[F.ri = (F.ri + 1) & 1023] * 6; SQ[18] = RS[F.ri = (F.ri + 1) & 1023] * 12; SQ[19] = 1; SQ[20] = 3; spawnQ(P); }
  }
}

// ---------------------------------------------------------------- 3D debris chunks

// layout (20 floats): 0-2 pos, 3-5 vel, 6-8 half size, 9-11 axis (unit), 12 angle, 13 angVel, 14-16 colour, 17 life, 18 bevel, 19 mat
/** debris() arguments for debrisQ: x y z, vx vy vz, hx hy hz, r g b, life (13 doubles would each be boxed). */
export const DQ = new Float64Array(13);
export function debris(F, x, y, z, vx, vy, vz, hx, hy, hz, r, g, b, life) {
  DQ[0] = x; DQ[1] = y; DQ[2] = z; DQ[3] = vx; DQ[4] = vy; DQ[5] = vz; DQ[6] = hx; DQ[7] = hy; DQ[8] = hz;
  DQ[9] = r; DQ[10] = g; DQ[11] = b; DQ[12] = life;
  debrisQ(F);
}
export function debrisQ(F) {
  const q = DQ, hx = q[6], hy = q[7], hz = q[8];
  const D = F.deb, d = D.d, o = D.next * 20;
  D.next = (D.next + 1) % D.max;
  d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[3]; d[o + 4] = q[4]; d[o + 5] = q[5];
  d[o + 6] = hx; d[o + 7] = hy; d[o + 8] = hz;
  let ax = RS[F.ri = (F.ri + 1) & 1023], ay = RS[F.ri = (F.ri + 1) & 1023], az = RS[F.ri = (F.ri + 1) & 1023]; const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
  d[o + 9] = ax / l; d[o + 10] = ay / l; d[o + 11] = az / l;
  d[o + 12] = RT[F.ri = (F.ri + 1) & 1023] * 6; d[o + 13] = RS[F.ri = (F.ri + 1) & 1023] * 9;
  d[o + 14] = q[9]; d[o + 15] = q[10]; d[o + 16] = q[11]; d[o + 17] = q[12]; d[o + 18] = (hx < hy ? (hx < hz ? hx : hz) : (hy < hz ? hy : hz)) * 0.35; d[o + 19] = 3;
}

/** Break pieces, flattened for piecesQ: PB floats each (side, x, y, z, hx, hy, hz, r, g, b). */
export const PB = 10;
export function packPieces(list) {
  const a = new Float64Array((list ? list.length : 0) * PB);
  for (let i = 0; i < a.length / PB; i++) {
    const p = list[i], o = i * PB;
    a[o] = p.side | 0; a[o + 1] = p.x; a[o + 2] = p.y; a[o + 3] = p.z; a[o + 4] = p.hx; a[o + 5] = p.hy; a[o + 6] = p.hz;
    a[o + 7] = p.c[0]; a[o + 8] = p.c[1]; a[o + 9] = p.c[2];
  }
  return a;
}
/**
 * A wall or floor breaks: the pieces on `side` (-1, 1; 0 = the floor) fly off whole (mode 0) or each shatters into
 * three chunks (mode 1). Here rather than in the renderer so warmFx gets it optimized: it runs once a match at
 * most, and unoptimized code boxes every double it works out.
 */
export function piecesQ(F, a, side, mode) {
  const n = (a.length / PB) | 0;
  for (let i = 0; i < n; i++) {
    const o = i * PB;
    if (a[o] !== side) continue;
    if (mode === 0) {
      DQ[0] = a[o + 1]; DQ[1] = a[o + 2]; DQ[2] = a[o + 3];
      DQ[3] = side * (2 + RT[F.ri = (F.ri + 1) & 1023] * 4) + RS[F.ri = (F.ri + 1) & 1023];
      DQ[4] = (side === 0 ? -1 : 1) * (0.5 + RT[F.ri = (F.ri + 1) & 1023] * 3); DQ[5] = (RT[F.ri = (F.ri + 1) & 1023] - 0.3) * 2.5;
      DQ[6] = a[o + 4]; DQ[7] = a[o + 5]; DQ[8] = a[o + 6]; DQ[9] = a[o + 7]; DQ[10] = a[o + 8]; DQ[11] = a[o + 9];
      DQ[12] = 4 + RT[F.ri = (F.ri + 1) & 1023] * 2;
      debrisQ(F);
      continue;
    }
    for (let k = 0; k < 3; k++) {
      DQ[0] = a[o + 1] + RS[F.ri = (F.ri + 1) & 1023] * 0.1; DQ[1] = a[o + 2] + RS[F.ri = (F.ri + 1) & 1023] * 0.5 * a[o + 5];
      DQ[2] = a[o + 3] + RS[F.ri = (F.ri + 1) & 1023] * 0.5 * a[o + 6];
      DQ[3] = side * (2 + RT[F.ri = (F.ri + 1) & 1023] * 5); DQ[4] = 1 + RT[F.ri = (F.ri + 1) & 1023] * 3.5; DQ[5] = (RT[F.ri = (F.ri + 1) & 1023] - 0.3) * 3;
      DQ[6] = a[o + 4] * (0.6 + RT[F.ri = (F.ri + 1) & 1023] * 0.5); DQ[7] = a[o + 5] * (0.3 + RT[F.ri = (F.ri + 1) & 1023] * 0.3);
      DQ[8] = a[o + 6] * (0.3 + RT[F.ri = (F.ri + 1) & 1023] * 0.3);
      DQ[9] = a[o + 7] * 1.3; DQ[10] = a[o + 8] * 1.3; DQ[11] = a[o + 9] * 1.3; DQ[12] = 4 + RT[F.ri = (F.ri + 1) & 1023] * 2;
      debrisQ(F);
    }
  }
}

/** Physics + emit the chunks into the blob batch. */
export function updateDebris(F, dt, floorY, B) { F.dtIn = dt; F.floorIn = floorY; debrisStep(F, B); }
function debrisStep(F, B) {
  const dt = F.dtIn, floorY = F.floorIn;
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
    // written in place (pushBlob's 22 double arguments would each be boxed)
    if (B.n >= B.max) continue;
    const q = B.data, b = B.n * 20, sx = d[o + 6] * k, sy = d[o + 7] * k, sz = d[o + 8] * k;
    q[b] = d[o]; q[b + 1] = d[o + 1]; q[b + 2] = d[o + 2]; q[b + 3] = d[o + 18] * k;
    q[b + 4] = m0 * sx; q[b + 5] = m1 * sx; q[b + 6] = m2 * sx; q[b + 7] = 3;
    q[b + 8] = m3 * sy; q[b + 9] = m4 * sy; q[b + 10] = m5 * sy; q[b + 11] = -1;
    q[b + 12] = m6 * sz; q[b + 13] = m7 * sz; q[b + 14] = m8 * sz; q[b + 15] = 0;
    q[b + 16] = d[o + 14]; q[b + 17] = d[o + 15]; q[b + 18] = d[o + 16]; q[b + 19] = 0.1;
    B.n++;
  }
}

/**
 * JIT warm-up (call once at start-up, about 10 ms): the emitters only run on events, so in a fight they would sit
 * in V8's baseline tiers for minutes, and those box every double temporary (a few KB a hit). Running each one a
 * few thousand times into a throwaway set of pools gets them optimized before the first fight. Varied arguments
 * so the optimized code does not bail out on the first real hit.
 */
const WB = { data: new Float32Array(128 * 20), n: 0, max: 128 };
export function warmFx() {
  const F = createFx();
  // debris spawns come in bursts on wall and floor breaks: too few for V8 to optimize debrisQ, which would then
  // box every double it works out (~8 B a frame averaged). 6000 calls get it compiled.
  for (let i = 0; i < 6000; i++) {
    DQ[0] = (i % 13) * 0.3; DQ[1] = 1 + (i % 5) * 0.1; DQ[2] = (i % 3) * 0.1; DQ[3] = (i & 1 ? 2 : -2) + (i % 7) * 0.1; DQ[4] = 3.5; DQ[5] = 0.25;
    DQ[6] = 0.1 + (i % 4) * 0.01; DQ[7] = 0.05; DQ[8] = 0.08; DQ[9] = 0.4; DQ[10] = 0.41; DQ[11] = 0.42; DQ[12] = 2.5;
    debrisQ(F);
  }
  const WP = packPieces([
    { side: -1, x: -6, y: 1, z: 0, hx: 0.2, hy: 0.5, hz: 0.6, c: [0.1, 0.11, 0.12] }, { side: 1, x: 6, y: 1.5, z: 0.3, hx: 0.21, hy: 0.52, hz: 0.58, c: [0.2, 0.19, 0.18] },
    { side: 0, x: 0.5, y: 0, z: -0.4, hx: 0.4, hy: 0.1, hz: 0.3, c: [0.3, 0.3, 0.31] }]);
  for (let i = 0; i < 3000; i++) piecesQ(F, WP, (i % 3) - 1, i & 1);
  for (let i = 0; i < 2500; i++) {
    const d = i & 1 ? 1 : -1, s = i % 5, c = (i & 4) !== 0, x = (i % 13) * 0.3 - 2, y = 0.5 + (i % 7) * 0.2;
    hitSpark(F, x, y, 0.1, d, s, c, 1.2, 0.9, 0.5, (i & 8) !== 0);
    blockSpark(F, x, y, 0.1, d, s, (i & 8) !== 0);
    dust(F, x, 0, 0.1, 0.3 + (i % 9) * 0.2, d, 0.3, 0.3, 0.3);
    if ((i & 3) === 0) { perfectRing(F, x, y, 0.1, c); sweat(F, x, y, 0.1, d, 4 + s); burst(F, x, y, 0.1, 1, 0.8, 0.5, 0.25, 8); chips(F, x, y, 0.1, 6, d, 0.5, 0.5, 0.5); }
    if ((i & 1) === 0) {
      DQ[0] = x; DQ[1] = y; DQ[2] = 0; DQ[3] = d * 2; DQ[4] = 3 + s * 0.3; DQ[5] = 0.5; DQ[6] = 0.1; DQ[7] = 0.05; DQ[8] = 0.08;
      DQ[9] = 0.4; DQ[10] = 0.4; DQ[11] = 0.4; DQ[12] = 2 + (i % 3) * 0.5;
      debrisQ(F);
    }
    trail(F, x, y, 0.1, 1, 1, 1, 0.1);
    // the chunks' physics too: it only does work after a wall or floor breaks, too rarely to get optimized
    if ((i & 3) === 0) { F.dtIn = 1 / 60 + (i & 1) * 0.001; F.floorIn = (i & 2) ? 0.5 : 0; WB.n = 0; updateFxQ(F, WB); }
  }
}
