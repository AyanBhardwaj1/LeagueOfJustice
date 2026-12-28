// League of Justice: every sound effect, synthesised from nothing (pure, Node and browser).
// buildSfx() returns { names, buffers } where buffers[i] is a mono Float32Array at SR.
// Impacts are layered from transient + body thump (by strength 0..4), cloth and room.

import {
  SR, makeRng, rnd, rndRange, buf, mixInto, scale, normalize, trim, drive, dcBlock, room,
  addTone, addNoise, addGrains, addPartials, addFM, filter, reverse, fadeEdges,
} from './dsp.js';

// Strength tables (0 light, 1 medium, 2 heavy, 3 special, 4 super).
const BODY_F = [165, 128, 98, 78, 60];
const BODY_D = [0.032, 0.05, 0.075, 0.105, 0.15];
const BODY_A = [0.55, 0.7, 0.85, 0.95, 1.0];
const ROOM_MIX = [0.10, 0.14, 0.2, 0.27, 0.36];
const ROOM_SIZE = [0.22, 0.3, 0.42, 0.52, 0.66];
const ROOM_TAIL = [0.16, 0.22, 0.34, 0.48, 0.75];
const DRIVE = [1.3, 1.6, 2.1, 2.6, 3.2];
const PEAK = [0.62, 0.72, 0.82, 0.9, 0.95];

export const VARIANTS = { impact: 3, block: 2, step: 4, whiff: 2 };

// ---- layers ---------------------------------------------------------------
function transient(out, s, r, t = 0) {
  // Short bright snap: skin/knuckle contact.
  addNoise(out, { t, dur: 0.02 + s * 0.004, amp: 0.55 + s * 0.08, d: 0.0025 + s * 0.0009, hp: 2600 - s * 250 }, r);
  // Knock: the hard part of the contact.
  const kf = rndRange(r, 520, 680) - s * 70;
  addTone(out, { t, dur: 0.05, f0: kf * 1.6, f1: kf, glide: 0.006, amp: 0.35, d: 0.008 + s * 0.002 });
}
function body(out, s, r, t = 0) {
  const f = BODY_F[s] * rndRange(r, 0.94, 1.06);
  // Pitch-dropping thump: the weight.
  addTone(out, { t, dur: BODY_D[s] * 6, f0: f * 2.3, f1: f, glide: 0.012 + s * 0.004, amp: BODY_A[s], a: 0.0015, d: BODY_D[s] });
  // Meat: low-passed noise punch.
  addNoise(out, { t, dur: BODY_D[s] * 4, amp: 0.5 + s * 0.06, a: 0.001, d: BODY_D[s] * 0.6, lp: 900 - s * 90, lpEnd: 250, sweep: 0.03 }, r);
  if (s >= 1) // Slap: flesh and fabric hit flat.
    addNoise(out, { t: t + 0.001, dur: 0.07, amp: 0.25 + s * 0.05, d: 0.012 + s * 0.003, bp: 1700 - s * 150, q: 0.8 }, r);
  if (s >= 3) // Sub: felt more than heard.
    addTone(out, { t, dur: 0.6 + (s - 3) * 0.3, f0: 70, f1: 38 + (4 - s) * 6, glide: 0.06, amp: 0.55 + (s - 3) * 0.2, a: 0.003, d: 0.12 + (s - 3) * 0.1 });
}
function cloth(out, s, r, t = 0) {
  // Fabric snap/flap around the hit (sleeve, coat, cape).
  addNoise(out, { t: t + 0.004, dur: 0.06 + s * 0.02, amp: 0.16 + s * 0.035, a: 0.004, d: 0.016 + s * 0.006, bp: 2200, bpEnd: 900, q: 0.9, sweep: 0.03 }, r);
}
function finish(b, s, { pk, roomMix, roomSize, roomTail, driveAmt, lp } = {}) {
  dcBlock(b);
  drive(b, driveAmt ?? DRIVE[s]);
  if (lp) filter(b, 'lp', lp, lp, 0.707);
  let out = room(b, { size: roomSize ?? ROOM_SIZE[s], damp: 0.45, mix: roomMix ?? ROOM_MIX[s], tail: roomTail ?? ROOM_TAIL[s] });
  normalize(out, pk ?? PEAK[s]);
  return trim(out);
}

// ---- recipes ------------------------------------------------------------
const R = {};

for (let s = 0; s <= 4; s++) for (let v = 0; v < VARIANTS.impact; v++) {
  R[`impact_${s}_${v}`] = (seed) => {
    const r = makeRng(seed);
    const b = buf(1.0);
    transient(b, s, r); body(b, s, r); cloth(b, s, r);
    if (s === 4) { // super: a second slam and an air shock
      addNoise(b, { t: 0.0, dur: 0.5, amp: 0.35, a: 0.002, d: 0.12, lp: 5000, lpEnd: 300, sweep: 0.15 }, r);
      addTone(b, { t: 0, dur: 0.9, f0: 55, f1: 32, glide: 0.2, amp: 0.4, d: 0.3 });
    }
    return finish(b, s);
  };
}
for (let s = 0; s <= 4; s++) for (let v = 0; v < VARIANTS.block; v++) {
  R[`block_${s}_${v}`] = (seed) => {
    const r = makeRng(seed);
    const b = buf(0.8);
    // Guard: forearm on fist. Duller, shorter, less low end than a hit, with a tight 'tock'.
    const kf = rndRange(r, 330, 380) - s * 25;
    addTone(b, { f0: kf * 1.4, f1: kf, glide: 0.005, dur: 0.12, amp: 0.6, d: 0.018 + s * 0.004 });
    addNoise(b, { dur: 0.08, amp: 0.45, d: 0.007 + s * 0.002, bp: 1400, q: 0.7 }, r);
    addNoise(b, { dur: 0.04, amp: 0.25, d: 0.003, hp: 4000 }, r);
    addTone(b, { f0: 150 - s * 12, f1: 110 - s * 10, glide: 0.02, dur: 0.2, amp: 0.25 + s * 0.06, d: 0.03 + s * 0.01 });
    if (s >= 2) // Guard energy shimmer, so heavier blocks feel held, not taken.
      addPartials(b, { t: 0.002, f: 900 + s * 60, dur: 0.35, amp: 0.05 + s * 0.015, d: 0.08, partials: [[1, 1], [2.32, 0.6, 0.7], [3.9, 0.35, 0.5]] });
    cloth(b, Math.max(0, s - 1), r, 0.002);
    return finish(b, s, { roomMix: ROOM_MIX[s] * 0.8, pk: PEAK[s] * 0.9, driveAmt: 1.4 });
  };
}
R.counter_crack = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.5);
  addNoise(b, { dur: 0.03, amp: 0.8, d: 0.004, hp: 3200 }, r);
  addTone(b, { f0: 3100, f1: 2300, glide: 0.01, dur: 0.12, amp: 0.3, d: 0.025 });
  addTone(b, { f0: 1550, f1: 1200, glide: 0.01, dur: 0.12, amp: 0.25, d: 0.03 });
  return finish(b, 2, { roomMix: 0.25, roomSize: 0.4, roomTail: 0.3, pk: 0.7, driveAmt: 1.8 });
};
R.perfect_guard = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  // Hard parry snap, then a bright rising crystal ring: you got the turn back.
  addNoise(b, { dur: 0.03, amp: 0.7, d: 0.004, hp: 2500 }, r);
  addTone(b, { f0: 600, f1: 420, glide: 0.006, dur: 0.06, amp: 0.4, d: 0.01 });
  addFM(b, { t: 0.004, f: 1320, f1: 1760, glide: 0.05, ratio: 3.51, index: 2.2, dur: 1.2, amp: 0.32, d: 0.3, indexDecay: 0.08 });
  addFM(b, { t: 0.06, f: 2640, f1: 2640, ratio: 1.41, index: 1.0, dur: 0.9, amp: 0.13, d: 0.22 });
  addNoise(b, { t: 0.01, dur: 0.4, amp: 0.08, a: 0.01, d: 0.1, hp: 7000 }, r);
  return finish(b, 1, { roomMix: 0.3, roomSize: 0.6, roomTail: 0.7, pk: 0.8, driveAmt: 1.1 });
};
R.throw_grab = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  // Two hands on collar: cloth bunch, then a body lurch.
  addNoise(b, { dur: 0.14, amp: 0.4, a: 0.006, d: 0.04, bp: 1800, bpEnd: 900, q: 0.8, sweep: 0.05 }, r);
  addNoise(b, { t: 0.05, dur: 0.12, amp: 0.3, a: 0.004, d: 0.03, bp: 2600, q: 1 }, r);
  addTone(b, { t: 0.02, f0: 180, f1: 95, glide: 0.02, dur: 0.25, amp: 0.55, d: 0.05 });
  addNoise(b, { t: 0.02, dur: 0.15, amp: 0.3, d: 0.03, lp: 600 }, r);
  return finish(b, 2, { pk: 0.75, roomMix: 0.16 });
};
R.throw_escape = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  // Hands slapped apart, both fighters pushed back.
  addNoise(b, { dur: 0.04, amp: 0.8, d: 0.006, bp: 2200, q: 0.6 }, r);
  addNoise(b, { t: 0.012, dur: 0.04, amp: 0.6, d: 0.006, bp: 1800, q: 0.6 }, r);
  addTone(b, { f0: 420, f1: 300, glide: 0.01, dur: 0.1, amp: 0.4, d: 0.02 });
  addNoise(b, { t: 0.03, dur: 0.3, amp: 0.3, a: 0.03, d: 0.08, bp: 700, bpEnd: 2400, q: 1.5, sweep: 0.1 }, r);
  return finish(b, 1, { pk: 0.72, roomMix: 0.2 });
};
R.unbind = (seed) => { // the 2-bar combo escape (sim event BREAKAWAY)
  const r = makeRng(seed);
  const b = buf(1.8);
  // Oath energy bursts out of the body: shockwave, sub, a rising tone that cuts off.
  addNoise(b, { dur: 0.9, amp: 0.75, a: 0.002, d: 0.22, lp: 9000, lpEnd: 220, sweep: 0.18 }, r);
  addTone(b, { f0: 90, f1: 36, glide: 0.12, dur: 1.2, amp: 0.8, a: 0.002, d: 0.35 });
  addTone(b, { f0: 220, f1: 880, glide: 0, dur: 0.45, amp: 0.15, a: 0.02, d: 0.25, type: 'saw' });
  addPartials(b, { t: 0.01, f: 440, dur: 1.4, amp: 0.12, d: 0.4, partials: [[1, 1], [1.5, 0.7], [2.0, 0.5], [3.01, 0.3, 0.6]] });
  addGrains(b, { t: 0.02, dur: 0.6, rate: 260, rateEnd: 20, amp: 0.15, tonal: true, fMin: 3000, fMax: 8000, grainDur: 0.02 }, r);
  return finish(b, 4, { pk: 0.92, roomMix: 0.32, roomTail: 0.8 });
};
R.wall_splat = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.3);
  body(b, 3, r); transient(b, 3, r); cloth(b, 2, r);
  // Wall gives a little: crunch and a few bits of plaster.
  addGrains(b, { t: 0.005, dur: 0.45, rate: 600, rateEnd: 30, amp: 0.3, lp: 3500, grainDur: 0.01 }, r);
  addNoise(b, { t: 0.0, dur: 0.3, amp: 0.4, d: 0.06, bp: 500, q: 0.7 }, r);
  return finish(b, 3, { pk: 0.92, roomMix: 0.3, roomSize: 0.55, roomTail: 0.7 });
};
function crash(seed, { len, fall }) {
  const r = makeRng(seed);
  const b = buf(len);
  body(b, 4, r); transient(b, 4, r);
  addTone(b, { f0: 80, f1: 28, glide: 0.25, dur: len * 0.8, amp: 0.8, a: 0.003, d: 0.5 }); // boom
  addNoise(b, { dur: len * 0.9, amp: 0.55, a: 0.004, d: 0.45, lp: 220 }, r);              // rumble
  addNoise(b, { dur: 0.5, amp: 0.5, a: 0.001, d: 0.1, lp: 6000, lpEnd: 600, sweep: 0.1 }, r); // crack
  addGrains(b, { t: 0.01, dur: len * 0.7, rate: 900, rateEnd: 15, amp: 0.4, lp: 4500, grainDur: 0.014 }, r); // rubble
  addGrains(b, { t: 0.15, dur: len * 0.6, rate: 60, rateEnd: 4, amp: 0.35, lp: 1800, grainDur: 0.03 }, r);  // chunks landing
  addGrains(b, { t: 0.0, dur: 0.7, rate: 140, rateEnd: 5, amp: 0.12, tonal: true, fMin: 2500, fMax: 7000, grainDur: 0.03 }, r); // glass and metal
  if (fall) addNoise(b, { t: 0.05, dur: 0.9, amp: 0.25, a: 0.2, d: 0.3, bp: 1800, bpEnd: 250, q: 0.9, sweep: 0.35 }, r);
  return finish(b, 4, { pk: 0.95, roomMix: 0.35, roomSize: 0.75, roomTail: 1.0, driveAmt: 2.2 });
}
R.wall_break = (seed) => crash(seed, { len: 2.4, fall: false });
R.floor_break = (seed) => crash(seed, { len: 2.6, fall: true });
R.ground_bounce = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  body(b, 3, r); cloth(b, 2, r);
  addNoise(b, { dur: 0.12, amp: 0.5, d: 0.02, bp: 900, q: 0.6 }, r); // floor slap
  addGrains(b, { t: 0.01, dur: 0.25, rate: 300, rateEnd: 20, amp: 0.15, lp: 2500 }, r);
  return finish(b, 3, { pk: 0.88, roomMix: 0.24 });
};
R.knockdown = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  // Shoulder, then hip, then a slide of cloth and dust.
  body(b, 2, r, 0); body(b, 1, r, 0.075);
  addNoise(b, { t: 0.06, dur: 0.35, amp: 0.25, a: 0.01, d: 0.1, bp: 1400, bpEnd: 600, q: 0.7, sweep: 0.2 }, r);
  addNoise(b, { t: 0.02, dur: 0.4, amp: 0.2, a: 0.02, d: 0.12, lp: 500 }, r);
  return finish(b, 2, { pk: 0.82, roomMix: 0.2 });
};
R.wakeup = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.4);
  addNoise(b, { dur: 0.25, amp: 0.3, a: 0.03, d: 0.06, bp: 1600, q: 0.8 }, r);
  addTone(b, { t: 0.12, f0: 120, f1: 90, glide: 0.01, dur: 0.1, amp: 0.25, d: 0.02 });
  return finish(b, 0, { pk: 0.4, roomMix: 0.1 });
};
R.land = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.4);
  addTone(b, { f0: 140, f1: 75, glide: 0.01, dur: 0.15, amp: 0.7, d: 0.03 });
  addNoise(b, { dur: 0.08, amp: 0.4, d: 0.015, lp: 700 }, r);
  addNoise(b, { t: 0.005, dur: 0.08, amp: 0.22, d: 0.015, bp: 2500, q: 0.8 }, r); // grit
  return finish(b, 0, { pk: 0.55, roomMix: 0.1 });
};
for (let v = 0; v < VARIANTS.step; v++) R[`step_${v}`] = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.25);
  addTone(b, { f0: rndRange(r, 110, 140), f1: 70, glide: 0.008, dur: 0.08, amp: 0.5, d: 0.015 });
  addNoise(b, { t: 0.004, dur: 0.07, amp: 0.3, d: 0.012, bp: rndRange(r, 1800, 3200), q: 0.9 }, r);
  return finish(b, 0, { pk: 0.32, roomMix: 0.06, driveAmt: 1 });
};
// Footsteps per surface family (hard = the step_* set above).
export const SURFACES = ['timber', 'water', 'metal', 'soft'];
for (let v = 0; v < VARIANTS.step; v++) {
  R[`step_timber_${v}`] = (seed) => {
    const r = makeRng(seed);
    const b = buf(0.3);
    addTone(b, { f0: rndRange(r, 190, 230), f1: 150, glide: 0.01, dur: 0.1, amp: 0.45, d: 0.02 });
    addNoise(b, { dur: 0.09, amp: 0.35, d: 0.015, bp: rndRange(r, 600, 800), q: 2.2 }, r); // hollow board
    addNoise(b, { t: 0.003, dur: 0.05, amp: 0.15, d: 0.008, bp: 2600, q: 1 }, r);
    if (rnd(r) < 0.5) addNoise(b, { t: 0.04, dur: 0.12, amp: 0.06, a: 0.02, d: 0.03, bp: 900, bpEnd: 1300, q: 6, sweep: 0.05 }, r); // creak
    return finish(b, 0, { pk: 0.32, roomMix: 0.08, driveAmt: 1 });
  };
  R[`step_water_${v}`] = (seed) => {
    const r = makeRng(seed);
    const b = buf(0.45);
    addTone(b, { f0: 120, f1: 70, glide: 0.01, dur: 0.08, amp: 0.3, d: 0.015 });
    addNoise(b, { dur: 0.2, amp: 0.5, a: 0.004, d: 0.05, bp: 1800, bpEnd: 900, q: 0.7, sweep: 0.08 }, r);
    addGrains(b, { t: 0.01, dur: 0.25, rate: 120, rateEnd: 20, amp: 0.12, tonal: true, fMin: 700, fMax: 2200, bend: 1.6, grainDur: 0.012 }, r);
    return finish(b, 0, { pk: 0.34, roomMix: 0.1, driveAmt: 1 });
  };
  R[`step_metal_${v}`] = (seed) => {
    const r = makeRng(seed);
    const b = buf(0.4);
    addTone(b, { f0: 130, f1: 80, glide: 0.008, dur: 0.08, amp: 0.4, d: 0.015 });
    addPartials(b, { f: rndRange(r, 560, 720), dur: 0.3, amp: 0.12, d: 0.05, partials: [[1, 1], [2.31, 0.7, 0.7], [3.7, 0.4, 0.5]] });
    addNoise(b, { dur: 0.05, amp: 0.25, d: 0.008, hp: 3000 }, r);
    return finish(b, 0, { pk: 0.32, roomMix: 0.1, driveAmt: 1 });
  };
  R[`step_soft_${v}`] = (seed) => {
    const r = makeRng(seed);
    const b = buf(0.3);
    addTone(b, { f0: 100, f1: 65, glide: 0.01, dur: 0.1, amp: 0.4, d: 0.02 });
    addNoise(b, { dur: 0.1, amp: 0.3, d: 0.02, lp: 700 }, r);
    addGrains(b, { t: 0.0, dur: 0.08, rate: 400, rateEnd: 100, amp: 0.1, lp: 3500, grainDur: 0.004 }, r);
    return finish(b, 0, { pk: 0.28, roomMix: 0.05, driveAmt: 1 });
  };
}
R.splash = (seed) => { // landing or falling into shallow water
  const r = makeRng(seed);
  const b = buf(1.2);
  addTone(b, { f0: 110, f1: 50, glide: 0.03, dur: 0.4, amp: 0.6, d: 0.08 });
  addNoise(b, { dur: 0.8, amp: 0.7, a: 0.004, d: 0.18, lp: 4500, lpEnd: 500, sweep: 0.3 }, r);
  addGrains(b, { t: 0.02, dur: 0.8, rate: 220, rateEnd: 10, amp: 0.18, tonal: true, fMin: 400, fMax: 1600, bend: 1.8, grainDur: 0.02 }, r);
  return finish(b, 2, { pk: 0.8, roomMix: 0.2 });
};
// Tidal Lock's floor break (docs/stages/tidal_lock_art.md section 6, 168 frames = 2.8 s):
// timber crack and iron shriek, rushing air and falling debris, a deep splash and the work
// lamp fizzing at 1.17 s, the second fighter's splash at 1.6 s.
R.tidal_lock_break = (seed) => {
  const r = makeRng(seed);
  const b = buf(3.4);
  // 0-0.4 s: the V snaps
  body(b, 4, r); transient(b, 4, r);
  addGrains(b, { dur: 0.45, rate: 1400, rateEnd: 80, amp: 0.45, lp: 5000, grainDur: 0.006 }, r);           // timber crackle
  addTone(b, { f0: 140, f1: 60, glide: 0.05, dur: 0.5, amp: 0.5, d: 0.12, type: 'saw' });                    // plank split
  addFM(b, { t: 0.05, f: 2300, f1: 1500, glide: 0.25, ratio: 1.414, index: 2.5, dur: 0.6, amp: 0.12, a: 0.03, d: 0.2 }); // iron shriek
  addFM(b, { t: 0.08, f: 3100, f1: 2600, glide: 0.2, ratio: 1.07, index: 1.5, dur: 0.5, amp: 0.08, a: 0.03, d: 0.15 });
  // 0.4-1.17 s: falling
  addNoise(b, { t: 0.35, dur: 0.85, amp: 0.4, a: 0.5, d: 0.15, bp: 500, bpEnd: 2200, q: 0.8 }, r);           // rushing air
  addGrains(b, { t: 0.4, dur: 0.8, rate: 30, rateEnd: 15, amp: 0.25, lp: 2500, grainDur: 0.03, fade: false }, r); // planks knocking
  // 1.17 s: deep splash, then the lamp
  const sp = buf(1.6);
  addTone(sp, { f0: 90, f1: 38, glide: 0.08, dur: 0.9, amp: 0.9, d: 0.2 });
  addNoise(sp, { dur: 1.2, amp: 0.8, a: 0.003, d: 0.3, lp: 6000, lpEnd: 400, sweep: 0.4 }, r);
  addGrains(sp, { t: 0.03, dur: 1.2, rate: 260, rateEnd: 8, amp: 0.22, tonal: true, fMin: 300, fMax: 1400, bend: 1.9, grainDur: 0.025 }, r);
  mixInto(b, sp, 1.17, 1);
  addGrains(b, { t: 1.3, dur: 0.6, rate: 90, rateEnd: 40, amp: 0.1, hp: 4000, grainDur: 0.004, fade: false }, r); // lamp fizz
  addTone(b, { t: 1.3, f0: 120, dur: 0.6, amp: 0.03, hold: true, a: 0.01, r: 0.2, type: 'square' });
  // 1.6 s: the second fighter lands in the water
  const sp2 = buf(1.2);
  addTone(sp2, { f0: 100, f1: 50, glide: 0.04, dur: 0.5, amp: 0.6, d: 0.1 });
  addNoise(sp2, { dur: 0.9, amp: 0.5, a: 0.003, d: 0.2, lp: 4500, lpEnd: 500, sweep: 0.3 }, r);
  mixInto(b, sp2, 1.6, 0.8);
  return finish(b, 4, { pk: 0.95, roomMix: 0.4, roomSize: 0.85, roomTail: 1.0, driveAmt: 1.8 });
};
function whoosh(b, r, { t = 0, dur, f0, f1, amp, q = 1.3, a }) {
  addNoise(b, { t, dur, amp, a: a ?? dur * 0.45, d: dur * 0.25, bp: f0, bpEnd: f1, q, sweep: 0 }, r);
}
R.dash_f = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.5);
  whoosh(b, r, { dur: 0.22, f0: 500, f1: 2400, amp: 0.9 });
  addNoise(b, { t: 0.0, dur: 0.12, amp: 0.25, d: 0.03, bp: 3500, q: 1.2 }, r); // shoe skid
  addTone(b, { f0: 130, f1: 80, glide: 0.01, dur: 0.1, amp: 0.3, d: 0.02 });
  return finish(b, 0, { pk: 0.5, roomMix: 0.08 });
};
R.dash_b = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.5);
  whoosh(b, r, { dur: 0.2, f0: 2000, f1: 600, amp: 0.9 });
  addNoise(b, { t: 0.12, dur: 0.1, amp: 0.25, d: 0.03, bp: 3200, q: 1.2 }, r);
  return finish(b, 0, { pk: 0.45, roomMix: 0.08 });
};
R.jump = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.4);
  addTone(b, { f0: 120, f1: 85, glide: 0.01, dur: 0.08, amp: 0.35, d: 0.015 });
  whoosh(b, r, { t: 0.01, dur: 0.18, f0: 600, f1: 1800, amp: 0.5 });
  return finish(b, 0, { pk: 0.4, roomMix: 0.06 });
};
for (let s = 0; s <= 4; s++) for (let v = 0; v < VARIANTS.whiff; v++) R[`whiff_${s}_${v}`] = (seed) => {
  const r = makeRng(seed);
  const dur = [0.12, 0.16, 0.22, 0.26, 0.34][s];
  const b = buf(dur + 0.3);
  whoosh(b, r, { dur, f0: [1600, 1300, 900, 800, 600][s] * rndRange(r, 0.9, 1.1), f1: [3400, 2800, 2200, 2400, 2000][s], amp: 1, q: 1.6 - s * 0.15 });
  if (s >= 2) whoosh(b, r, { t: dur * 0.3, dur: dur * 0.8, f0: 300, f1: 700, amp: 0.6, q: 0.9 });
  return finish(b, 0, { pk: [0.35, 0.42, 0.5, 0.55, 0.6][s], roomMix: 0.06, driveAmt: 1 });
};
R.super_flash = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.2);
  // Sharp sting: a struck metal chord, a drop, and a choir-like swell of saws.
  addNoise(b, { dur: 0.05, amp: 0.8, d: 0.008, hp: 2000 }, r);
  addPartials(b, { f: 196, dur: 2, amp: 0.3, d: 0.7, partials: [[1, 1], [2.0, 0.6], [2.76, 0.5, 0.8], [4.07, 0.35, 0.6], [5.4, 0.25, 0.5], [8.2, 0.12, 0.3]] });
  addTone(b, { f0: 110, f1: 30, glide: 0.25, dur: 1.4, amp: 0.8, a: 0.002, d: 0.45 });
  const chord = [55, 62, 67, 71]; // our own voicing
  for (let i = 0; i < chord.length; i++) {
    const f = 440 * Math.pow(2, (chord[i] - 69) / 12);
    addTone(b, { t: 0.02, f0: f, dur: 1.6, amp: 0.07, a: 0.04, hold: true, r: 0.9, type: 'saw', vib: 0.004, vibRate: 5 + i * 0.4 });
    addTone(b, { t: 0.02, f0: f * 1.005, dur: 1.6, amp: 0.06, a: 0.04, hold: true, r: 0.9, type: 'saw' });
  }
  const tail = b.subarray(Math.round(0.02 * SR));
  filter(tail, 'lp', 5000, 900, 0.8, 0.5);
  return finish(b, 4, { pk: 0.92, roomMix: 0.35, roomSize: 0.8, roomTail: 1.0, driveAmt: 1.6 });
};
R.ko_boom = (seed) => {
  const r = makeRng(seed);
  const b = buf(3.2);
  // The last hit: the heaviest impact, then the world slows down around it.
  transient(b, 4, r); body(b, 4, r); cloth(b, 4, r);
  addTone(b, { f0: 70, f1: 24, glide: 0.8, dur: 3.0, amp: 0.9, a: 0.003, d: 0.9 });
  addNoise(b, { dur: 2.5, amp: 0.4, a: 0.01, d: 0.7, lp: 2500, lpEnd: 120, sweep: 0.6 }, r);
  addPartials(b, { t: 0.0, f: 98, dur: 3, amp: 0.25, d: 1.1, bend: 0.94, glide: 1.2, partials: [[1, 1], [2.0, 0.5], [2.98, 0.35, 0.7], [4.2, 0.2, 0.5]] });
  return finish(b, 4, { pk: 0.95, roomMix: 0.4, roomSize: 0.85, roomTail: 1.4, driveAmt: 2.4 });
};
R.round_bell = (seed) => {
  const r = makeRng(seed);
  const b = buf(3.0);
  // Our arena bell: low struck bronze plus a drum hit.
  addPartials(b, { f: 130.8, dur: 2.8, amp: 0.35, d: 0.9, partials: [[1, 1], [2.01, 0.55, 0.8], [2.72, 0.45, 0.7], [3.96, 0.3, 0.55], [5.38, 0.2, 0.4], [6.9, 0.12, 0.3]] });
  addTone(b, { f0: 120, f1: 55, glide: 0.04, dur: 0.6, amp: 0.7, d: 0.14 });
  addNoise(b, { dur: 0.3, amp: 0.3, d: 0.05, lp: 1000 }, r);
  return finish(b, 3, { pk: 0.85, roomMix: 0.3, roomSize: 0.8, roomTail: 1.0, driveAmt: 1.3 });
};
R.fight_gong = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.6);
  addNoise(b, { dur: 0.04, amp: 0.7, d: 0.006, hp: 2500 }, r);
  addPartials(b, { f: 196, dur: 2.2, amp: 0.3, d: 0.7, partials: [[1, 1], [2.0, 0.6], [2.83, 0.5, 0.7], [4.1, 0.3, 0.5], [5.9, 0.18, 0.35]] });
  addTone(b, { f0: 160, f1: 45, glide: 0.05, dur: 0.8, amp: 0.85, d: 0.18 });
  whoosh(b, r, { t: 0.0, dur: 0.5, f0: 3000, f1: 500, amp: 0.3 });
  return finish(b, 3, { pk: 0.9, roomMix: 0.3, roomSize: 0.75, roomTail: 0.9, driveAmt: 1.5 });
};
R.announce_riser = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.1);
  // A short swell into the announcer's call (reversed noise and a low tone).
  addNoise(b, { dur: 0.9, amp: 0.5, a: 0.001, d: 0.25, bp: 1200, bpEnd: 300, q: 0.8, sweep: 0.3 }, r);
  addTone(b, { f0: 55, dur: 0.9, amp: 0.4, a: 0.001, d: 0.3 });
  reverse(b);
  return finish(b, 1, { pk: 0.5, roomMix: 0.1, driveAmt: 1 });
};
R.timeout = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.0);
  // Two falling bell strikes.
  addPartials(b, { f: 174.6, dur: 1.2, amp: 0.3, d: 0.4, partials: [[1, 1], [2.0, 0.5], [2.76, 0.4, 0.6], [4.07, 0.2, 0.4]] });
  addPartials(b, { t: 0.32, f: 130.8, dur: 1.6, amp: 0.34, d: 0.55, partials: [[1, 1], [2.0, 0.5], [2.76, 0.4, 0.6], [4.07, 0.2, 0.4]] });
  addNoise(b, { dur: 0.2, amp: 0.2, d: 0.04, lp: 1500 }, r);
  return finish(b, 2, { pk: 0.8, roomMix: 0.3, roomSize: 0.7, roomTail: 0.9, driveAmt: 1.2 });
};
R.vow_start = (seed) => {
  const r = makeRng(seed);
  const b = buf(3.0);
  // Heartbeat under a deep swelling drone: both sides stake their oath.
  addTone(b, { t: 0.0, f0: 75, f1: 50, glide: 0.02, dur: 0.25, amp: 0.8, d: 0.05 });
  addTone(b, { t: 0.22, f0: 70, f1: 48, glide: 0.02, dur: 0.25, amp: 0.6, d: 0.05 });
  addTone(b, { t: 1.0, f0: 75, f1: 50, glide: 0.02, dur: 0.25, amp: 0.8, d: 0.05 });
  addTone(b, { t: 1.22, f0: 70, f1: 48, glide: 0.02, dur: 0.25, amp: 0.6, d: 0.05 });
  const drone = buf(3.0);
  addTone(drone, { f0: 73.4, dur: 2.9, amp: 0.25, a: 1.2, hold: true, r: 0.8, type: 'saw' });
  addTone(drone, { f0: 110.0, dur: 2.9, amp: 0.18, a: 1.4, hold: true, r: 0.8, type: 'saw' });
  addTone(drone, { f0: 73.4 * 1.004, dur: 2.9, amp: 0.2, a: 1.2, hold: true, r: 0.8, type: 'saw' });
  filter(drone, 'lp', 300, 1800, 0.9);
  mixInto(b, drone);
  addNoise(b, { dur: 2.8, amp: 0.15, a: 1.5, hold: true, r: 0.5, bp: 900, bpEnd: 3500, q: 1.5 }, r);
  return finish(b, 2, { pk: 0.85, roomMix: 0.3, roomSize: 0.7, roomTail: 0.8, driveAmt: 1.2 });
};
R.vow_result = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.4);
  addNoise(b, { dur: 0.05, amp: 0.7, d: 0.01, hp: 1500 }, r);
  const chord = [50, 57, 62, 66, 69];
  for (let i = 0; i < chord.length; i++) {
    const f = 440 * Math.pow(2, (chord[i] - 69) / 12);
    addTone(b, { f0: f, dur: 1.8, amp: 0.09, a: 0.004, d: 0.6, type: 'saw' });
    addTone(b, { f0: f * 1.006, dur: 1.8, amp: 0.07, a: 0.004, d: 0.6, type: 'saw' });
  }
  filter(b, 'lp', 6000, 900, 0.8, 0.6);
  addTone(b, { f0: 110, f1: 40, glide: 0.1, dur: 0.8, amp: 0.7, d: 0.2 });
  return finish(b, 3, { pk: 0.88, roomMix: 0.32, roomSize: 0.75, roomTail: 0.9, driveAmt: 1.4 });
};
R.trait = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  // Rising three-note shimmer: something only this fighter can do.
  const notes = [76, 83, 88];
  for (let i = 0; i < 3; i++) addFM(b, { t: i * 0.045, f: 440 * Math.pow(2, (notes[i] - 69) / 12), ratio: 2.0, index: 1.5, dur: 0.6, amp: 0.2, d: 0.16 });
  addNoise(b, { dur: 0.4, amp: 0.15, a: 0.05, d: 0.1, hp: 6000 }, r);
  addTone(b, { f0: 180, f1: 90, glide: 0.03, dur: 0.2, amp: 0.3, d: 0.04 });
  return finish(b, 1, { pk: 0.6, roomMix: 0.28, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.1 });
};
R.interact = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  // Grabbing a piece of the stage: metal clank, scrape.
  addPartials(b, { f: 410, dur: 0.6, amp: 0.3, d: 0.12, partials: [[1, 1], [2.41, 0.7, 0.7], [3.87, 0.5, 0.5], [5.13, 0.3, 0.4]] });
  addNoise(b, { dur: 0.05, amp: 0.6, d: 0.006, bp: 3000, q: 0.7 }, r);
  addNoise(b, { t: 0.04, dur: 0.3, amp: 0.2, a: 0.02, d: 0.08, bp: 2500, bpEnd: 1200, q: 2, sweep: 0.2 }, r);
  return finish(b, 2, { pk: 0.7, roomMix: 0.2 });
};
R.proj_spawn = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  // Energy leaving the hand: tonal rush with a hot edge.
  addTone(b, { f0: 160, f1: 520, glide: 0, dur: 0.35, amp: 0.25, a: 0.01, d: 0.12, type: 'saw' });
  addTone(b, { f0: 162, f1: 530, glide: 0, dur: 0.35, amp: 0.2, a: 0.01, d: 0.12, type: 'saw' });
  filter(b, 'lp', 800, 4000, 1.2);
  whoosh(b, r, { dur: 0.3, f0: 700, f1: 3500, amp: 0.6 });
  addTone(b, { f0: 120, f1: 60, glide: 0.02, dur: 0.2, amp: 0.4, d: 0.04 });
  return finish(b, 2, { pk: 0.65, roomMix: 0.2 });
};
R.proj_hit = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  transient(b, 2, r); body(b, 2, r);
  addNoise(b, { dur: 0.35, amp: 0.4, a: 0.001, d: 0.08, lp: 7000, lpEnd: 400, sweep: 0.08 }, r);
  addFM(b, { f: 900, f1: 200, glide: 0.08, ratio: 1.5, index: 4, dur: 0.4, amp: 0.25, d: 0.1 });
  addGrains(b, { dur: 0.3, rate: 300, rateEnd: 20, amp: 0.12, tonal: true, fMin: 2500, fMax: 7000, grainDur: 0.015 }, r);
  return finish(b, 2, { pk: 0.8, roomMix: 0.22 });
};
R.stage_fall = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.6);
  // Falling to the second area: long rush, then the landing.
  addNoise(b, { dur: 1.1, amp: 0.5, a: 0.6, d: 0.2, bp: 600, bpEnd: 2400, q: 0.8, sweep: 0 }, r);
  const land = buf(1.5);
  body(land, 4, r); transient(land, 4, r);
  addNoise(land, { dur: 1.2, amp: 0.5, a: 0.004, d: 0.35, lp: 250 }, r);
  addGrains(land, { t: 0.01, dur: 1.0, rate: 700, rateEnd: 10, amp: 0.3, lp: 4000 }, r);
  mixInto(b, land, 1.05, 1.0);
  return finish(b, 4, { pk: 0.92, roomMix: 0.34, roomSize: 0.8, roomTail: 1.0, driveAmt: 2 });
};
R.chip = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.4);
  addNoise(b, { dur: 0.15, amp: 0.4, a: 0.002, d: 0.04, hp: 3500 }, r); // sizzle
  addFM(b, { f: 1800, f1: 900, glide: 0.04, ratio: 2.7, index: 3, dur: 0.15, amp: 0.15, d: 0.04 });
  return finish(b, 0, { pk: 0.4, roomMix: 0.1 });
};
R.ui_move = () => { const b = buf(0.12); addTone(b, { f0: 1320, dur: 0.1, amp: 0.4, d: 0.02, type: 'tri' }); return finish(b, 0, { pk: 0.25, roomMix: 0.05, driveAmt: 1 }); };
R.ui_ok = () => { const b = buf(0.3); addTone(b, { f0: 880, dur: 0.12, amp: 0.4, d: 0.04, type: 'tri' }); addTone(b, { t: 0.06, f0: 1320, dur: 0.2, amp: 0.4, d: 0.06, type: 'tri' }); return finish(b, 0, { pk: 0.32, roomMix: 0.1, driveAmt: 1 }); };
R.ui_back = () => { const b = buf(0.3); addTone(b, { f0: 990, dur: 0.1, amp: 0.4, d: 0.04, type: 'tri' }); addTone(b, { t: 0.06, f0: 660, dur: 0.2, amp: 0.4, d: 0.05, type: 'tri' }); return finish(b, 0, { pk: 0.28, roomMix: 0.1, driveAmt: 1 }); };
R.ui_start = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  addTone(b, { f0: 220, f1: 55, glide: 0.08, dur: 0.8, amp: 0.7, d: 0.2 });
  addPartials(b, { f: 262, dur: 1.2, amp: 0.25, d: 0.4, partials: [[1, 1], [2, 0.6], [3, 0.4], [4.01, 0.2]] });
  whoosh(b, r, { dur: 0.4, f0: 3000, f1: 600, amp: 0.3 });
  return finish(b, 2, { pk: 0.7, roomMix: 0.28, roomSize: 0.6, roomTail: 0.7, driveAmt: 1.3 });
};

export const SFX_NAMES = Object.keys(R);

// Build every effect (or `only` a list of names). seed keeps them reproducible.
export function buildSfx(only = null, seed = 1) {
  const names = only || SFX_NAMES;
  const buffers = new Array(names.length);
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    let h = seed >>> 0;
    for (let k = 0; k < n.length; k++) h = Math.imul(h ^ n.charCodeAt(k), 16777619) >>> 0;
    buffers[i] = R[n](h || 1);
  }
  return { names, buffers };
}
export function buildOne(name, seed = 1) { return buildSfx([name], seed).buffers[0]; }
