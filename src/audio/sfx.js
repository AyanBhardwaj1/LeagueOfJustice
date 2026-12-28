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
const DRIVE = [1.4, 1.8, 2.4, 2.9, 3.4];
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
  else if (s === 2) // a shorter sub kick under heavies
    addTone(out, { t, dur: 0.3, f0: 75, f1: 46, glide: 0.03, amp: 0.45, a: 0.002, d: 0.07 });
  if (s >= 2) { // Crunch: a dense burst in the upper mids, the sound of it really connecting
    addGrains(out, { t: t + 0.002, dur: 0.035 + s * 0.008, rate: 2600, rateEnd: 900, amp: 0.22 + s * 0.04, grainDur: 0.0015, fade: true }, r);
    addNoise(out, { t, dur: 0.05, amp: 0.25 + s * 0.05, d: 0.009, bp: 1150 - s * 80, q: 1.6 }, r);
  }
  if (s >= 3) // Air crack: a hard first edge
    addNoise(out, { t, dur: 0.006, amp: 0.7, d: 0.0012, hp: 7000 }, r);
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
// ---- menus and select screens ---------------------------------------------
// Short, warm and expensive-feeling: a soft mallet on glass, a felt thud for weight, a breath
// of air. ui_move / ui_hover: cursor; ui_ok, ui_back; ui_tab: page; ui_toggle; ui_tick: a
// slider step; ui_error; ui_lock: a fighter locked in; ui_ready: both sides ready; ui_vs: the
// VS screen slam; ui_stage: a stage chosen; ui_pause / ui_resume; ui_start: the title's start.
function mallet(b, t, f, amp, len = 0.25) {
  addPartials(b, { t, f, dur: len, amp, d: len * 0.35, partials: [[1, 1], [2.01, 0.25, 0.6], [3.99, 0.08, 0.35]] });
  addTone(b, { t, f0: f * 0.5, dur: 0.04, amp: amp * 0.4, d: 0.008 }); // the felt
}
R.ui_move = () => { const b = buf(0.22); mallet(b, 0, 1568, 0.35, 0.18); return finish(b, 0, { pk: 0.22, roomMix: 0.12, roomSize: 0.3, roomTail: 0.25, driveAmt: 1 }); };
R.ui_hover = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.25);
  mallet(b, 0, 1175, 0.3, 0.2);
  addNoise(b, { dur: 0.08, amp: 0.08, a: 0.01, d: 0.02, hp: 6000 }, r);
  return finish(b, 0, { pk: 0.2, roomMix: 0.14, roomSize: 0.32, roomTail: 0.25, driveAmt: 1 });
};
R.ui_ok = () => {
  const b = buf(0.5);
  mallet(b, 0, 1046.5, 0.35, 0.3); mallet(b, 0.055, 1568, 0.35, 0.35);
  addTone(b, { f0: 130.8, f1: 98, glide: 0.04, dur: 0.15, amp: 0.3, d: 0.04 });
  return finish(b, 0, { pk: 0.34, roomMix: 0.16, roomSize: 0.4, roomTail: 0.35, driveAmt: 1.05 });
};
R.ui_back = () => {
  const b = buf(0.45);
  mallet(b, 0, 1318.5, 0.3, 0.25); mallet(b, 0.06, 880, 0.3, 0.3);
  return finish(b, 0, { pk: 0.28, roomMix: 0.14, roomSize: 0.35, roomTail: 0.3, driveAmt: 1 });
};
R.ui_tab = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.3);
  addNoise(b, { dur: 0.14, amp: 0.4, a: 0.03, d: 0.04, bp: 2500, bpEnd: 900, q: 1.2, sweep: 0.06 }, r);
  mallet(b, 0.03, 987.8, 0.2, 0.18);
  return finish(b, 0, { pk: 0.26, roomMix: 0.12, roomSize: 0.3, roomTail: 0.25, driveAmt: 1 });
};
R.ui_toggle = () => { const b = buf(0.18); addTone(b, { f0: 2200, dur: 0.03, amp: 0.4, d: 0.006 }); addTone(b, { t: 0.035, f0: 1650, dur: 0.04, amp: 0.3, d: 0.008 }); return finish(b, 0, { pk: 0.22, roomMix: 0.08, driveAmt: 1 }); };
R.ui_tick = () => { const b = buf(0.08); addTone(b, { f0: 2637, dur: 0.03, amp: 0.4, d: 0.005 }); return finish(b, 0, { pk: 0.16, roomMix: 0.05, driveAmt: 1 }); };
R.ui_error = () => {
  const b = buf(0.35);
  addTone(b, { f0: 233, dur: 0.12, amp: 0.4, d: 0.05, type: 'square', pw: 0.4 });
  addTone(b, { t: 0.11, f0: 220, dur: 0.16, amp: 0.4, d: 0.06, type: 'square', pw: 0.4 });
  filter(b, 'lp', 1500, 1500, 0.7);
  return finish(b, 0, { pk: 0.22, roomMix: 0.08, driveAmt: 1 });
};
R.ui_lock = (seed) => { // a fighter locked in: a felt-wrapped thud, a metal shimmer, a breath in reverse
  const r = makeRng(seed);
  const b = buf(1.3);
  addNoise(b, { dur: 0.25, amp: 0.4, a: 0.2, d: 0.02, hp: 3000, hpEnd: 900 }, r);                       // breath in
  addTone(b, { t: 0.2, f0: 150, f1: 52, glide: 0.04, dur: 0.6, amp: 0.9, a: 0.001, d: 0.16 });             // thud
  addNoise(b, { t: 0.2, dur: 0.05, amp: 0.5, d: 0.01, bp: 900, q: 1 }, r);
  addPartials(b, { t: 0.2, f: 523.25, dur: 1.0, amp: 0.2, d: 0.35, partials: [[1, 1], [1.5, 0.6], [2, 0.5], [3.01, 0.25], [4.2, 0.12]] }); // shimmer
  return finish(b, 3, { pk: 0.62, roomMix: 0.3, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.4 });
};
R.ui_ready = () => {
  const b = buf(1.0);
  for (const [t, m] of [[0, 64], [0.07, 69], [0.14, 76]]) mallet(b, t, 440 * Math.pow(2, (m - 69) / 12), 0.3, 0.6);
  return finish(b, 1, { pk: 0.4, roomMix: 0.25, roomSize: 0.5, roomTail: 0.5, driveAmt: 1.05 });
};
R.ui_vs = (seed) => { // the VS screen: two plates slammed together, a long low ring
  const r = makeRng(seed);
  const b = buf(2.2);
  addNoise(b, { dur: 0.35, amp: 0.5, a: 0.3, d: 0.02, lp: 800, lpEnd: 6000 }, r);                         // the rush in
  const t = 0.32;
  addTone(b, { t, f0: 120, f1: 36, glide: 0.1, dur: 1.6, amp: 1, a: 0.001, d: 0.4 });
  addNoise(b, { t, dur: 0.08, amp: 0.8, d: 0.012, hp: 1800 }, r);
  addPartials(b, { t, f: 196, dur: 1.8, amp: 0.25, d: 0.6, partials: [[1, 1], [2.38, 0.5, 0.6], [3.71, 0.3, 0.4], [5.2, 0.15, 0.3]] });
  addNoise(b, { t, dur: 1.2, amp: 0.3, a: 0.002, d: 0.3, lp: 4000, lpEnd: 300, sweep: 0.3 }, r);
  return finish(b, 4, { pk: 0.85, roomMix: 0.32, roomSize: 0.75, roomTail: 0.9, driveAmt: 2.2 });
};
R.ui_stage = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  whoosh(b, r, { dur: 0.45, f0: 500, f1: 3500, amp: 0.35 });
  mallet(b, 0.38, 784, 0.3, 0.5); mallet(b, 0.38, 1174.7, 0.2, 0.5);
  return finish(b, 1, { pk: 0.42, roomMix: 0.25, roomSize: 0.5, roomTail: 0.5, driveAmt: 1.1 });
};
R.ui_pause = () => { const b = buf(0.5); mallet(b, 0, 783.99, 0.3, 0.35); mallet(b, 0.08, 587.33, 0.3, 0.4); filter(b, 'lp', 2500, 2500, 0.7); return finish(b, 0, { pk: 0.3, roomMix: 0.2, roomSize: 0.4, roomTail: 0.4, driveAmt: 1 }); };
R.ui_resume = () => { const b = buf(0.5); mallet(b, 0, 587.33, 0.3, 0.3); mallet(b, 0.07, 880, 0.3, 0.35); return finish(b, 0, { pk: 0.3, roomMix: 0.18, roomSize: 0.4, roomTail: 0.35, driveAmt: 1 }); };
R.ui_start = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  addTone(b, { f0: 220, f1: 55, glide: 0.08, dur: 0.8, amp: 0.7, d: 0.2 });
  addPartials(b, { f: 262, dur: 1.2, amp: 0.25, d: 0.4, partials: [[1, 1], [2, 0.6], [3, 0.4], [4.01, 0.2]] });
  whoosh(b, r, { dur: 0.4, f0: 3000, f1: 600, amp: 0.3 });
  return finish(b, 2, { pk: 0.7, roomMix: 0.28, roomSize: 0.6, roomTail: 0.7, driveAmt: 1.3 });
};

// ---- fighter traits ------------------------------------------------------
// Meridian's Undertow. tide_draw: the tide gathering as she starts to pull (a deep suck of
// water drawn back over stones). tide_loop: the pull itself, a seamless loop held as long as
// the tide drains. tide_ebb: the Ebb push (a wave thrown out, with a bright glint).
R.tide_draw = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.1);
  addNoise(b, { dur: 0.9, amp: 0.8, a: 0.25, d: 0.25, lp: 300, lpEnd: 1800, sweep: 0.35 }, r);            // water rushing in
  addTone(b, { f0: 55, f1: 110, glide: 0.3, dur: 0.8, amp: 0.5, a: 0.15, d: 0.25 });                        // the swell
  addGrains(b, { t: 0.1, dur: 0.8, rate: 40, rateEnd: 160, amp: 0.12, tonal: true, fMin: 300, fMax: 900, bend: 0.55, grainDur: 0.03, fade: false }, r); // pebbles dragged
  return finish(b, 2, { pk: 0.6, roomMix: 0.25, roomSize: 0.6, roomTail: 0.5, driveAmt: 1.2 });
};
R.tide_loop = (seed) => {
  const r = makeRng(seed);
  const LOOP = 2.4, F = 0.4, n = Math.round(LOOP * SR), f = Math.round(F * SR);
  const b = buf(LOOP + F);
  const sea = new Float32Array(b.length); for (let i = 0; i < sea.length; i++) sea[i] = rnd(r) * 2 - 1;
  filter(sea, 'bp', 420, 420, 0.8, 0, SR);
  const hiss = new Float32Array(b.length); for (let i = 0; i < hiss.length; i++) hiss[i] = rnd(r) * 2 - 1;
  filter(hiss, 'bp', 2400, 2400, 1.5, 0, SR);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, w = 0.6 + 0.4 * Math.sin(2 * Math.PI * t / 1.2); // two surges a loop
    b[i] = sea[i] * 0.6 * w + hiss[i] * 0.12 * (1.2 - w) + 0.25 * Math.sin(2 * Math.PI * 50 * t) * w; // 50 Hz: whole cycles in the loop
  }
  addGrains(b, { dur: LOOP + F - 0.05, rate: 60, rateEnd: 60, amp: 0.1, tonal: true, fMin: 250, fMax: 700, bend: 0.6, grainDur: 0.03, fade: false }, r);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = b[i];
  for (let i = 0; i < f; i++) { const k = i / f; out[i] = b[n + i] * (1 - k) + b[i] * k; }
  dcBlock(out); normalize(out, 0.5);
  return out;
};
// Breaker Nine's floor line while it is live: a mains buzz with a crackle (a seamless loop)
R.line_buzz = (seed) => {
  const r = makeRng(seed);
  const LOOP = 1.2, F = 0.3, n = Math.round(LOOP * SR), f = Math.round(F * SR);
  const b = buf(LOOP + F);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR, w = 0.8 + 0.2 * Math.sin(2 * Math.PI * t / 0.6); // two swells a loop
    let v = 0;
    for (let h = 1; h <= 7; h++) v += Math.sin(2 * Math.PI * 100 * h * t) / (h * (h & 1 ? 1 : 1.8)); // 100 Hz: whole cycles in the loop
    b[i] = Math.tanh(v * 1.6) * 0.3 * w;
  }
  addGrains(b, { dur: LOOP + F - 0.02, rate: 40, rateEnd: 40, amp: 0.28, grainDur: 0.0015, hp: 2500, fade: false }, r); // the crackle
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = b[i];
  for (let i = 0; i < f; i++) { const k = i / f; out[i] = b[n + i] * (1 - k) + b[i] * k; }
  dcBlock(out); normalize(out, 0.45);
  return out;
};
R.tide_ebb = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addNoise(b, { dur: 0.7, amp: 0.9, a: 0.01, d: 0.2, lp: 3500, lpEnd: 400, sweep: 0.25 }, r);   // the wave thrown out
  addTone(b, { f0: 140, f1: 60, glide: 0.08, dur: 0.4, amp: 0.5, d: 0.1 });
  addFM(b, { t: 0.04, f: 1760, ratio: 1.5, index: 1.2, dur: 0.7, amp: 0.12, d: 0.25 });             // the glint: her next shot is fast
  addFM(b, { t: 0.09, f: 2637, ratio: 1.5, index: 1, dur: 0.6, amp: 0.08, d: 0.2 });
  return finish(b, 2, { pk: 0.65, roomMix: 0.25, roomSize: 0.55, roomTail: 0.5, driveAmt: 1.2 });
};
// Gravel Saint's Slate layers. slate_gain: a plate of slate settles onto his skin (stone
// crackle and a dull knock; played faster for each plate he already has). slate_crack: a plate
// breaks off as it soaks up a hit. slate_quake: a throw spends every plate (the bigger the
// stack, the longer the rumble).
R.slate_gain = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addGrains(b, { dur: 0.3, rate: 700, rateEnd: 60, amp: 0.4, lp: 4500, grainDur: 0.004 }, r);      // crackle
  addTone(b, { t: 0.02, f0: 260, f1: 170, glide: 0.02, dur: 0.18, amp: 0.55, d: 0.04 });             // the plate settling
  addPartials(b, { t: 0.02, f: 820, dur: 0.3, amp: 0.12, d: 0.06, partials: [[1, 1], [2.3, 0.6], [3.9, 0.3]] }); // slate rings a little
  addNoise(b, { t: 0.02, dur: 0.08, amp: 0.3, d: 0.015, bp: 1300, q: 1.2 }, r);
  return finish(b, 1, { pk: 0.6, roomMix: 0.15, roomSize: 0.4, roomTail: 0.3, driveAmt: 1.3 });
};
R.slate_crack = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addNoise(b, { dur: 0.03, amp: 1, d: 0.006, hp: 2000 }, r);                                       // the snap
  addTone(b, { f0: 420, f1: 200, glide: 0.015, dur: 0.12, amp: 0.5, d: 0.03, type: 'tri' });
  addGrains(b, { t: 0.02, dur: 0.5, rate: 220, rateEnd: 20, amp: 0.35, lp: 5000, grainDur: 0.006 }, r); // chips falling
  addGrains(b, { t: 0.15, dur: 0.5, rate: 18, rateEnd: 6, amp: 0.25, tonal: true, fMin: 700, fMax: 1500, grainDur: 0.02 }, r); // chips landing
  return finish(b, 3, { pk: 0.7, roomMix: 0.2, roomSize: 0.45, roomTail: 0.35, driveAmt: 1.5 });
};
R.slate_quake = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.2);
  addTone(b, { f0: 70, f1: 34, glide: 0.4, dur: 1.8, amp: 0.8, a: 0.01, d: 0.5 });
  addNoise(b, { dur: 1.8, amp: 0.7, a: 0.02, d: 0.5, lp: 600, lpEnd: 120, sweep: 0.6 }, r);
  addGrains(b, { dur: 1.6, rate: 500, rateEnd: 30, amp: 0.4, lp: 3500, grainDur: 0.008 }, r);           // the stone coming off all at once
  addGrains(b, { t: 0.2, dur: 1.4, rate: 25, rateEnd: 5, amp: 0.3, tonal: true, fMin: 500, fMax: 1100, grainDur: 0.025 }, r);
  return finish(b, 4, { pk: 0.85, roomMix: 0.3, roomSize: 0.7, roomTail: 0.8, driveAmt: 1.7 });
};

// Re-cast slots 3 to 8 (docs/RECAST.md): each type's trait has its own sound.
// The Curfew, night detective: a grapple line fired and reeled, smoke, a trap snapping shut.
R.gadget_grapple = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  addNoise(b, { dur: 0.05, amp: 0.8, d: 0.01, bp: 2500, q: 1 }, r);                                      // the launcher
  addNoise(b, { t: 0.01, dur: 0.3, amp: 0.5, a: 0.005, d: 0.1, bp: 3500, bpEnd: 1200, q: 3, sweep: 0.12 }, r); // line whipping out
  addPartials(b, { t: 0.3, f: 1900, dur: 0.3, amp: 0.25, d: 0.05, partials: [[1, 1], [2.7, 0.6], [4.1, 0.3]] }); // the hook bites
  for (let k = 0; k < 7; k++) addNoise(b, { t: 0.4 + k * 0.045, dur: 0.012, amp: 0.25, d: 0.003, bp: 4200, q: 3 }, r); // reel clicks
  return finish(b, 1, { pk: 0.6, roomMix: 0.18, roomSize: 0.45, roomTail: 0.35, driveAmt: 1.2 });
};
R.gadget_snap = (seed) => { // a trap or caltrops going off
  const r = makeRng(seed);
  const b = buf(0.7);
  addNoise(b, { dur: 0.02, amp: 1, d: 0.004, hp: 2500 }, r);
  addGrains(b, { t: 0.01, dur: 0.35, rate: 120, rateEnd: 20, amp: 0.3, tonal: true, fMin: 2500, fMax: 5200, grainDur: 0.02 }, r); // scattering metal
  addNoise(b, { t: 0.02, dur: 0.4, amp: 0.35, a: 0.02, d: 0.12, lp: 1800, lpEnd: 500, sweep: 0.2 }, r);  // a puff of smoke
  return finish(b, 2, { pk: 0.6, roomMix: 0.16, roomSize: 0.4, roomTail: 0.3, driveAmt: 1.3 });
};
// Staccato, stick acrobat: both sticks twirled, then knocked together.
R.sticks_twirl = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  for (let k = 0; k < 5; k++) addNoise(b, { t: k * 0.06, dur: 0.07, amp: 0.25 + k * 0.04, a: 0.02, d: 0.02, bp: 900 + k * 180, q: 2.5 }, r); // whirr
  for (const t of [0.32, 0.4]) {
    addTone(b, { t, f0: 1250, f1: 1100, glide: 0.01, dur: 0.06, amp: 0.4, d: 0.012 });
    addNoise(b, { t, dur: 0.03, amp: 0.4, d: 0.005, bp: 3000, q: 1.5 }, r);
  }
  return finish(b, 1, { pk: 0.55, roomMix: 0.15, roomSize: 0.35, roomTail: 0.3, driveAmt: 1.1 });
};
R.tempo_tick = (seed) => { // a click on the beat
  const b = buf(0.25);
  addTone(b, { f0: 2093, dur: 0.06, amp: 0.4, d: 0.012 });
  addTone(b, { f0: 1046.5, dur: 0.08, amp: 0.25, d: 0.02 });
  return finish(b, 0, { pk: 0.4, roomMix: 0.1, roomSize: 0.3, roomTail: 0.2, driveAmt: 1 });
};
// Kiln, golden hero with a dark half: radiant (a bright major swell rising) and void (the
// light sucked out: a falling sub and a reversed rush).
R.radiant_rise = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  for (const [k, m] of [[0, 72], [1, 76], [2, 79], [3, 84]]) addFM(b, { t: k * 0.06, f: 440 * Math.pow(2, (m - 69) / 12), ratio: 2.0, index: 0.8, indexDecay: 0.4, dur: 1.0, amp: 0.16, a: 0.12, d: 0.35 });
  addNoise(b, { dur: 0.9, amp: 0.25, a: 0.3, d: 0.25, hp: 5000, hpEnd: 9000 }, r);
  addTone(b, { f0: 130.8, f1: 261.6, glide: 0.3, dur: 0.8, amp: 0.25, a: 0.1, d: 0.3 });
  return finish(b, 2, { pk: 0.6, roomMix: 0.32, roomSize: 0.65, roomTail: 0.7, driveAmt: 1.05 });
};
R.void_pull = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  addNoise(b, { dur: 1.0, amp: 0.7, a: 0.7, d: 0.1, lp: 300, lpEnd: 3000, sweep: 0 }, r); // a rush that swells to a stop (reversed)
  addTone(b, { f0: 110, f1: 36, glide: 0.4, dur: 1.2, amp: 0.6, a: 0.05, d: 0.45 });
  addTone(b, { f0: 116.5, f1: 38, glide: 0.4, dur: 1.2, amp: 0.3, a: 0.05, d: 0.45 });     // a beating second voice: dread
  addFM(b, { t: 0.05, f: 233, ratio: 1.414, index: 2, dur: 0.9, amp: 0.1, a: 0.3, d: 0.3 });
  return finish(b, 3, { pk: 0.65, roomMix: 0.28, roomSize: 0.7, roomTail: 0.7, driveAmt: 1.4 });
};
// Breaker Nine, magnetism master: the field hums up, loose metal rattles toward him.
R.magnet_hum = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addTone(b, { f0: 55, dur: 1.0, amp: 0.5, a: 0.25, d: 0.35, type: 'square', pw: 0.3 });
  addTone(b, { f0: 110, f1: 330, glide: 0.5, dur: 1.0, amp: 0.15, a: 0.2, d: 0.3, type: 'saw' });  // the whine rising
  addGrains(b, { t: 0.15, dur: 0.8, rate: 30, rateEnd: 180, amp: 0.2, tonal: true, fMin: 1800, fMax: 4500, grainDur: 0.015, fade: false }, r); // scrap metal rattling
  filter(b, 'lp', 4000, 4000, 0.7);
  return finish(b, 2, { pk: 0.6, roomMix: 0.2, roomSize: 0.5, roomTail: 0.45, driveAmt: 1.6 });
};
R.field_pulse = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  addTone(b, { f0: 220, f1: 60, glide: 0.06, dur: 0.4, amp: 0.5, d: 0.1, type: 'square', pw: 0.4 });
  addNoise(b, { dur: 0.15, amp: 0.3, d: 0.03, bp: 1500, q: 2 }, r);
  return finish(b, 2, { pk: 0.55, roomMix: 0.2, roomSize: 0.4, roomTail: 0.35, driveAmt: 1.5 });
};
// Understory, plant controller: vines creak as they grow; spores puff out.
R.vine_creak = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  // creak: a slow train of friction pulses through a woody resonance
  let t = 0.02;
  while (t < 0.7) { addNoise(b, { t, dur: 0.012, amp: 0.5, d: 0.004, bp: 700, q: 6 }, r); t += 0.012 + 0.02 * t; }
  addNoise(b, { t: 0.1, dur: 0.6, amp: 0.25, a: 0.1, d: 0.2, bp: 5000, q: 0.8 }, r);                  // leaves
  addTone(b, { f0: 90, f1: 70, dur: 0.6, amp: 0.3, a: 0.05, d: 0.2 });
  return finish(b, 1, { pk: 0.55, roomMix: 0.18, roomSize: 0.45, roomTail: 0.4, driveAmt: 1.1 });
};
R.spore_puff = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addNoise(b, { dur: 0.5, amp: 0.6, a: 0.01, d: 0.15, lp: 2500, lpEnd: 600, sweep: 0.2 }, r);
  addGrains(b, { t: 0.05, dur: 0.6, rate: 60, rateEnd: 10, amp: 0.08, tonal: true, fMin: 3000, fMax: 6000, grainDur: 0.01 }, r); // drifting sparkle
  return finish(b, 1, { pk: 0.45, roomMix: 0.2, roomSize: 0.45, roomTail: 0.4, driveAmt: 1 });
};
// Paper Tiger, chaos trickster: a gag popping open with a slide whistle and a hiss of gas.
R.gag_pop = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addTone(b, { f0: 900, f1: 300, glide: 0.006, dur: 0.05, amp: 0.6, d: 0.015 });                     // pop
  addNoise(b, { dur: 0.03, amp: 0.5, d: 0.006, bp: 1800, q: 1 }, r);
  addTone(b, { t: 0.05, f0: 600, f1: 1800, dur: 0.35, amp: 0.25, a: 0.02, d: 0.2, vib: 0.02, vibRate: 7 }); // slide whistle up
  addNoise(b, { t: 0.1, dur: 0.7, amp: 0.3, a: 0.05, d: 0.25, hp: 3000 }, r);                          // gas
  return finish(b, 1, { pk: 0.55, roomMix: 0.15, roomSize: 0.4, roomTail: 0.35, driveAmt: 1.1 });
};
R.decoy_pop = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  addTone(b, { f0: 520, f1: 180, glide: 0.01, dur: 0.1, amp: 0.5, d: 0.03 });
  addNoise(b, { dur: 0.3, amp: 0.35, a: 0.005, d: 0.08, bp: 2500, bpEnd: 6000, q: 0.8, sweep: 0.1 }, r);
  addGrains(b, { t: 0.02, dur: 0.3, rate: 200, rateEnd: 30, amp: 0.15, lp: 6000, grainDur: 0.004 }, r); // confetti
  return finish(b, 1, { pk: 0.5, roomMix: 0.15, roomSize: 0.35, roomTail: 0.3, driveAmt: 1 });
};

// ---- tag team (2v2, docs/CONTRACT.md section 11) ----------------------------------
// tag_out: a hand slap and the outgoing fighter's rush away; tag_in: the partner's run-in and a
// landing hit; assist_in / assist_out: a quicker call and leap; partner_ko: a deep fall and a
// low, sad bell under it.
R.tag_out = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  addNoise(b, { dur: 0.03, amp: 0.9, d: 0.006, bp: 1600, q: 0.8 }, r);                 // the slap of hands
  addTone(b, { f0: 300, f1: 180, glide: 0.01, dur: 0.06, amp: 0.4, d: 0.015 });
  whoosh(b, r, { t: 0.03, dur: 0.35, f0: 1800, f1: 400, amp: 0.4 });
  return finish(b, 2, { pk: 0.6, roomMix: 0.15, roomSize: 0.4, roomTail: 0.3, driveAmt: 1.4 });
};
R.tag_in = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  whoosh(b, r, { dur: 0.3, f0: 400, f1: 2600, amp: 0.45 });
  addFM(b, { t: 0.02, f: 659.25, ratio: 2, index: 1, dur: 0.4, amp: 0.12, d: 0.12 });   // a bright call
  const t = 0.28;                                                                           // the landing
  addTone(b, { t, f0: 140, f1: 48, glide: 0.03, dur: 0.5, amp: 0.9, d: 0.11 });
  addNoise(b, { t, dur: 0.12, amp: 0.5, d: 0.025, lp: 1200 }, r);
  addGrains(b, { t: t + 0.01, dur: 0.3, rate: 300, rateEnd: 30, amp: 0.15, lp: 4000, grainDur: 0.005 }, r); // grit kicked up
  return finish(b, 3, { pk: 0.75, roomMix: 0.22, roomSize: 0.5, roomTail: 0.45, driveAmt: 1.8 });
};
R.assist_in = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  addFM(b, { f: 987.77, ratio: 2, index: 1.2, dur: 0.25, amp: 0.15, d: 0.07 });
  addFM(b, { t: 0.05, f: 1318.5, ratio: 2, index: 1, dur: 0.3, amp: 0.12, d: 0.08 });
  whoosh(b, r, { t: 0.02, dur: 0.3, f0: 600, f1: 3200, amp: 0.35 });
  return finish(b, 1, { pk: 0.5, roomMix: 0.18, roomSize: 0.4, roomTail: 0.35, driveAmt: 1.2 });
};
R.assist_out = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.5);
  whoosh(b, r, { dur: 0.3, f0: 2500, f1: 500, amp: 0.3 });
  return finish(b, 1, { pk: 0.38, roomMix: 0.12, roomSize: 0.35, roomTail: 0.3, driveAmt: 1.1 });
};
R.partner_ko = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.6);
  addTone(b, { f0: 90, f1: 30, glide: 0.25, dur: 1.6, amp: 0.9, d: 0.4 });
  addNoise(b, { dur: 0.8, amp: 0.5, d: 0.2, lp: 700, lpEnd: 150, sweep: 0.3 }, r);
  addPartials(b, { t: 0.1, f: 146.83, dur: 2.4, amp: 0.3, d: 0.9, partials: [[0.5, 0.4, 1.2], [1, 1], [1.19, 0.4, 0.6], [1.5, 0.3, 0.7], [2.0, 0.2, 0.5]] }); // the low bell
  return finish(b, 4, { pk: 0.8, roomMix: 0.32, roomSize: 0.75, roomTail: 1.0, driveAmt: 1.6 });
};

// ---- move cues for the re-cast fighters (combat desk's list) ------------------------
// Played on top of the shared impact and whoosh sounds, by move id (see MOVE_CUES in
// audio.js). Short, so they layer under combos without smearing.
function ping(b, t, f, amp, len) { addPartials(b, { t, f, dur: len, amp, d: len * 0.3, partials: [[1, 1], [2.76, 0.4, 0.5], [5.4, 0.2, 0.3]] }); }
// shared
R.anchor_thunk = (seed) => { // a heavy stake driven into the floor, then a cable twang
  const r = makeRng(seed);
  const b = buf(1.1);
  addTone(b, { f0: 160, f1: 55, glide: 0.02, dur: 0.4, amp: 0.9, d: 0.08 });
  addNoise(b, { dur: 0.06, amp: 0.6, d: 0.012, bp: 1400, q: 1.2 }, r);
  addTone(b, { t: 0.05, f0: 196, dur: 0.8, amp: 0.25, d: 0.25, type: 'saw', vib: 0.03, vibRate: 11 }); // twang
  filter(b, 'lp', 2400, 900, 0.9);
  return finish(b, 2, { pk: 0.7, roomMix: 0.15, driveAmt: 1.8 });
};
R.metal_clang = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  addPartials(b, { f: rndRange(r, 420, 520), dur: 0.5, amp: 0.35, d: 0.12, partials: [[1, 1], [2.32, 0.7, 0.7], [3.87, 0.5, 0.5], [5.61, 0.3, 0.3]] });
  addNoise(b, { dur: 0.2, amp: 0.25, d: 0.05, hp: 3500 }, r); // the scrape
  return finish(b, 2, { pk: 0.5, roomMix: 0.1, driveAmt: 1.3 });
};
R.stick_clack = (seed) => { // two hard sticks
  const r = makeRng(seed);
  const b = buf(0.2);
  addTone(b, { f0: rndRange(r, 1700, 1900), f1: 1500, glide: 0.01, dur: 0.05, amp: 0.7, d: 0.01 });
  addNoise(b, { dur: 0.02, amp: 0.6, d: 0.004, bp: 3200, q: 2 }, r);
  return finish(b, 0, { pk: 0.5, roomMix: 0.08, driveAmt: 1.2 });
};
R.cloth_flip = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  whoosh(b, r, { dur: 0.4, f0: 700, f1: 1800, amp: 0.5, q: 0.9 });
  addGrains(b, { dur: 0.35, rate: 120, rateEnd: 40, amp: 0.12, grainDur: 0.008, lp: 3000 }, r); // flutter
  return finish(b, 1, { pk: 0.45, roomMix: 0.06, driveAmt: 1 });
};
// The Curfew: gadgets
R.flare_pop = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.1);
  addNoise(b, { dur: 0.03, amp: 0.9, d: 0.006, bp: 900, q: 0.8 }, r);
  addNoise(b, { t: 0.02, dur: 0.9, amp: 0.3, a: 0.02, d: 0.5, hp: 2500, hpEnd: 5000, sweep: 0.4 }, r); // fizz
  addGrains(b, { t: 0.02, dur: 0.8, rate: 300, rateEnd: 80, amp: 0.14, grainDur: 0.002, hp: 3000 }, r);
  return finish(b, 1, { pk: 0.55, roomMix: 0.12, driveAmt: 1.2 });
};
R.caltrop_scatter = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  for (let k = 0; k < 9; k++) ping(b, rndRange(r, 0, 0.45), rndRange(r, 2400, 4200), 0.12, 0.12);
  addGrains(b, { dur: 0.5, rate: 60, rateEnd: 10, amp: 0.2, grainDur: 0.003, hp: 2500 }, r);
  return finish(b, 1, { pk: 0.45, roomMix: 0.1, driveAmt: 1 });
};
R.canister_roll = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  addGrains(b, { dur: 0.5, rate: 40, rateEnd: 25, amp: 0.35, grainDur: 0.01, lp: 1800, fade: false }, r); // the roll
  addNoise(b, { t: 0.45, dur: 0.9, amp: 0.4, a: 0.03, d: 0.6, bp: 4500, bpEnd: 2500, q: 0.7, sweep: 0.5 }, r); // hiss
  return finish(b, 1, { pk: 0.5, roomMix: 0.12, driveAmt: 1 });
};
R.cable_thrum = (seed) => { // the cordon line taking a hit
  const r = makeRng(seed);
  const b = buf(0.9);
  addTone(b, { f0: 98, dur: 0.8, amp: 0.6, d: 0.25, type: 'saw', vib: 0.05, vibRate: 14 });
  addTone(b, { f0: 147, dur: 0.6, amp: 0.25, d: 0.18, type: 'saw', vib: 0.04, vibRate: 17 });
  addNoise(b, { dur: 0.03, amp: 0.4, d: 0.006, hp: 2000 }, r);
  filter(b, 'lp', 1800, 500, 0.9);
  return finish(b, 2, { pk: 0.6, roomMix: 0.12, driveAmt: 1.6 });
};
R.leather_slap = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.3);
  addNoise(b, { dur: 0.04, amp: 0.9, d: 0.007, bp: 1300, q: 1 }, r);
  addTone(b, { f0: 220, f1: 120, glide: 0.008, dur: 0.06, amp: 0.4, d: 0.015 });
  return finish(b, 1, { pk: 0.55, roomMix: 0.1, driveAmt: 1.4 });
};
R.lights_out = (seed) => { // The long night: a breaker thrown, the hum dies, a lamp clicks
  const r = makeRng(seed);
  const b = buf(1.8);
  addTone(b, { f0: 120, f1: 30, glide: 0.4, dur: 0.9, amp: 0.4, d: 0.5, type: 'saw' }); // the hum dying
  addTone(b, { t: 0.0, f0: 80, f1: 40, glide: 0.02, dur: 0.3, amp: 0.9, d: 0.06 }); // clunk
  addNoise(b, { dur: 0.05, amp: 0.7, d: 0.01, bp: 700, q: 1 }, r);
  addTone(b, { t: 1.0, f0: 3200, dur: 0.02, amp: 0.5, d: 0.003 }); addNoise(b, { t: 1.0, dur: 0.015, amp: 0.4, d: 0.003, hp: 4000 }, r); // lamp click
  filter(b, 'lp', 3000, 3000, 0.7);
  return finish(b, 3, { pk: 0.7, roomMix: 0.25, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.6 });
};
// Staccato
R.curtain_crash = (seed) => { // the last hit of Curtain call: a crash cymbal and a floor tom
  const r = makeRng(seed);
  const b = buf(2.0);
  addNoise(b, { dur: 1.8, amp: 0.6, a: 0.001, d: 0.6, hp: 3000, hpEnd: 6000, sweep: 1 }, r);
  addPartials(b, { f: 420, dur: 1.4, amp: 0.15, d: 0.4, partials: [[1, 1], [1.47, 0.8], [2.09, 0.6], [2.56, 0.5], [3.1, 0.4]] });
  addTone(b, { f0: 110, f1: 70, glide: 0.04, dur: 0.6, amp: 0.8, d: 0.15 });
  return finish(b, 3, { pk: 0.75, roomMix: 0.25, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.4 });
};
// Kiln
R.sun_orb = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addFM(b, { f: 440, f1: 660, glide: 0.2, ratio: 1.5, index: 2, dur: 0.8, amp: 0.25, d: 0.3 });
  addPartials(b, { f: 880, dur: 0.8, amp: 0.12, a: 0.05, d: 0.3, partials: [[1, 1], [1.5, 0.6], [2, 0.4]] });
  whoosh(b, r, { dur: 0.5, f0: 900, f1: 2600, amp: 0.3 });
  return finish(b, 2, { pk: 0.55, roomMix: 0.2, driveAmt: 1.2 });
};
R.prism_chime = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  const notes = [0, 4, 7, 11, 14, 19];
  notes.forEach((st, k) => ping(b, k * 0.035 + rndRange(r, 0, 0.01), 1046.5 * Math.pow(2, st / 12), 0.16, 0.6));
  return finish(b, 1, { pk: 0.5, roomMix: 0.3, roomSize: 0.5, roomTail: 0.6, driveAmt: 1 });
};
R.tether_snap = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addTone(b, { f0: 80, f1: 400, glide: 0.08, dur: 0.25, amp: 0.4, d: 0.1, type: 'saw' });
  filter(b, 'lp', 600, 3000, 0.8);
  addNoise(b, { t: 0.22, dur: 0.04, amp: 0.9, d: 0.008, hp: 1500 }, r); // the snap
  addTone(b, { t: 0.22, f0: 60, f1: 35, glide: 0.05, dur: 0.4, amp: 0.6, d: 0.1 });
  return finish(b, 2, { pk: 0.6, roomMix: 0.15, driveAmt: 1.6 });
};
R.void_bubble = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.5);
  for (let k = 0; k < 10; k++) { const f = rndRange(r, 70, 160), t = rndRange(r, 0, 1.1); addTone(b, { t, f0: f, f1: f * 1.8, glide: 0.05, dur: 0.12, amp: 0.35, d: 0.04 }); }
  addTone(b, { f0: 45, dur: 1.4, amp: 0.35, a: 0.2, d: 0.6, type: 'tri' });
  filter(b, 'lp', 900, 900, 0.7);
  return finish(b, 2, { pk: 0.55, roomMix: 0.2, driveAmt: 1.4 });
};
// Breaker Nine
R.mag_whine = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.3);
  addTone(b, { f0: 180, f1: 1400, glide: 0.5, dur: 1.2, amp: 0.25, a: 0.05, d: 0.6, type: 'square', pw: 0.3, vib: 0.01, vibRate: 30 });
  filter(b, 'bp', 600, 2500, 2);
  addTone(b, { f0: 50, dur: 1.2, amp: 0.3, a: 0.1, d: 0.5, type: 'saw' });
  addNoise(b, { dur: 1.2, amp: 0.08, a: 0.3, d: 0.5, hp: 5000 }, r);
  return finish(b, 1, { pk: 0.5, roomMix: 0.1, driveAmt: 1.6 });
};
R.live_zap = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.5);
  addGrains(b, { dur: 0.25, rate: 900, rateEnd: 200, amp: 0.5, grainDur: 0.0015, hp: 1200 }, r);
  addTone(b, { f0: 100, dur: 0.3, amp: 0.4, d: 0.12, type: 'square', pw: 0.2 });
  filter(b, 'lp', 7000, 2000, 0.8);
  return finish(b, 2, { pk: 0.6, roomMix: 0.08, driveAmt: 2 });
};
R.scrap_storm = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.4);
  for (let k = 0; k < 22; k++) addPartials(b, { t: rndRange(r, 0, 1.8), f: rndRange(r, 300, 1400), dur: 0.3, amp: 0.08, d: 0.07, partials: [[1, 1], [2.4, 0.6, 0.6], [3.9, 0.4, 0.4]] });
  addNoise(b, { dur: 2.2, amp: 0.4, a: 0.3, d: 0.8, bp: 500, bpEnd: 1500, q: 0.6, sweep: 1.2 }, r);
  addTone(b, { f0: 55, dur: 2.0, amp: 0.4, a: 0.2, d: 0.8, type: 'saw' });
  filter(b, 'lp', 5000, 5000, 0.7);
  return finish(b, 3, { pk: 0.7, roomMix: 0.2, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.8 });
};
// Understory
R.wet_pop = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  addTone(b, { f0: 220, f1: 700, glide: 0.015, dur: 0.06, amp: 0.7, d: 0.02 });
  addNoise(b, { t: 0.02, dur: 0.3, amp: 0.4, d: 0.07, lp: 2500, lpEnd: 600 }, r);
  addGrains(b, { t: 0.03, dur: 0.3, rate: 150, rateEnd: 20, amp: 0.15, grainDur: 0.004, lp: 3000 }, r); // drips
  return finish(b, 1, { pk: 0.55, roomMix: 0.1, driveAmt: 1.2 });
};
R.charm_chime = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.6);
  for (const [t, st] of [[0, 0], [0.12, 7], [0.24, 12], [0.36, 16]]) ping(b, t, 659.25 * Math.pow(2, st / 12), 0.14, 0.9);
  whoosh(b, r, { dur: 1.0, f0: 400, f1: 1600, amp: 0.25, q: 0.7 });
  return finish(b, 1, { pk: 0.45, roomMix: 0.35, roomSize: 0.6, roomTail: 0.8, driveAmt: 1 });
};
R.soil_churn = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addGrains(b, { dur: 1.0, rate: 200, rateEnd: 60, amp: 0.3, grainDur: 0.006, lp: 1500 }, r);
  addNoise(b, { dur: 1.0, amp: 0.35, a: 0.1, d: 0.5, lp: 500 }, r);
  addTone(b, { f0: 60, f1: 45, dur: 1.0, amp: 0.3, a: 0.05, d: 0.4 });
  return finish(b, 2, { pk: 0.5, roomMix: 0.1, driveAmt: 1.3 });
};
// Paper Tiger: gags
R.party_popper = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  addNoise(b, { dur: 0.025, amp: 1, d: 0.005, bp: 1800, q: 0.7 }, r);
  addGrains(b, { t: 0.02, dur: 0.6, rate: 200, rateEnd: 30, amp: 0.12, grainDur: 0.004, hp: 2500 }, r); // confetti
  return finish(b, 1, { pk: 0.55, roomMix: 0.12, driveAmt: 1.3 });
};
R.rubber_squeak = () => {
  const b = buf(0.4);
  addTone(b, { f0: 900, f1: 1500, glide: 0.08, dur: 0.25, amp: 0.4, a: 0.01, d: 0.1, type: 'square', pw: 0.35, vib: 0.04, vibRate: 25 });
  filter(b, 'bp', 1400, 1400, 1.5);
  return finish(b, 0, { pk: 0.4, roomMix: 0.06, driveAmt: 1 });
};
R.mallet_bonk = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.5);
  addTone(b, { f0: 520, f1: 260, glide: 0.04, dur: 0.3, amp: 0.7, d: 0.08 });
  addNoise(b, { dur: 0.02, amp: 0.4, d: 0.004, bp: 1500, q: 1 }, r);
  return finish(b, 1, { pk: 0.5, roomMix: 0.08, driveAmt: 1.1 });
};
R.kazoo = () => {
  const b = buf(0.7);
  addTone(b, { f0: 330, f1: 392, glide: 0.2, dur: 0.6, amp: 0.4, a: 0.02, d: 0.3, type: 'saw', vib: 0.03, vibRate: 7 });
  filter(b, 'peak', 1200, 1200, 3, 0, SR, 10);
  filter(b, 'peak', 2600, 2600, 4, 0, SR, 8);
  return finish(b, 0, { pk: 0.4, roomMix: 0.06, driveAmt: 1.8 });
};
R.gas_hiss = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.3);
  addNoise(b, { dur: 1.2, amp: 0.5, a: 0.02, d: 0.7, bp: 5000, bpEnd: 3000, q: 0.6, sweep: 0.8 }, r);
  return finish(b, 1, { pk: 0.4, roomMix: 0.1, driveAmt: 1 });
};
R.dud_pfft = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.4);
  addNoise(b, { dur: 0.25, amp: 0.5, a: 0.01, d: 0.08, bp: 900, bpEnd: 400, q: 1, sweep: 0.2 }, r);
  addTone(b, { f0: 200, f1: 110, glide: 0.1, dur: 0.2, amp: 0.2, d: 0.08, type: 'square', pw: 0.3 });
  return finish(b, 0, { pk: 0.3, roomMix: 0.05, driveAmt: 1 });
};
R.balloon_inflate = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  for (let k = 0; k < 3; k++) addNoise(b, { t: k * 0.25, dur: 0.2, amp: 0.4, a: 0.05, d: 0.08, bp: 700 + k * 300, q: 1.4 }, r);
  addTone(b, { t: 0.7, f0: 1200, f1: 1600, glide: 0.05, dur: 0.12, amp: 0.2, d: 0.05, type: 'square', pw: 0.4 }); // rubber stretch
  return finish(b, 0, { pk: 0.4, roomMix: 0.08, driveAmt: 1 });
};
R.balloon_deflate = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addTone(b, { f0: 900, f1: 250, glide: 0.4, dur: 0.9, amp: 0.35, a: 0.01, d: 0.6, type: 'square', pw: 0.3, vib: 0.08, vibRate: 18 });
  filter(b, 'bp', 1000, 600, 1.2);
  addNoise(b, { dur: 0.9, amp: 0.15, d: 0.5, hp: 2000 }, r);
  return finish(b, 0, { pk: 0.45, roomMix: 0.08, driveAmt: 1.2 });
};
R.cake_boom = (seed) => { // Party's over: a cake going off
  const r = makeRng(seed);
  const b = buf(1.8);
  addTone(b, { f0: 110, f1: 35, glide: 0.08, dur: 0.9, amp: 1, d: 0.2 });
  addNoise(b, { dur: 0.6, amp: 0.6, d: 0.12, lp: 2000, lpEnd: 300, sweep: 0.3 }, r);
  addNoise(b, { t: 0.05, dur: 0.8, amp: 0.3, d: 0.2, lp: 1200 }, r); // the splat
  addGrains(b, { t: 0.03, dur: 1.2, rate: 260, rateEnd: 20, amp: 0.14, grainDur: 0.004, hp: 2500 }, r); // confetti rain
  return finish(b, 4, { pk: 0.8, roomMix: 0.22, roomSize: 0.6, roomTail: 0.6, driveAmt: 2 });
};

// ---- slots 9 to 16 (combat2's kits) ---------------------------------------------------
// Ninefold: the mind's hand (telekinesis) and the echo nine beats behind.
R.tk_lift = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addFM(b, { f: 110, f1: 220, glide: 0.3, ratio: 1.01, index: 1.5, dur: 0.9, amp: 0.35, a: 0.05, d: 0.4 }); // a beating hum
  addFM(b, { f: 660, f1: 990, glide: 0.4, ratio: 2.01, index: 0.8, dur: 0.8, amp: 0.1, a: 0.1, d: 0.3 });
  addNoise(b, { dur: 0.8, amp: 0.12, a: 0.2, d: 0.3, bp: 1200, bpEnd: 3000, q: 2, sweep: 0.5 }, r);
  return finish(b, 1, { pk: 0.5, roomMix: 0.22, roomSize: 0.5, roomTail: 0.5, driveAmt: 1.1 });
};
R.tk_throw = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addTone(b, { f0: 300, f1: 60, glide: 0.06, dur: 0.3, amp: 0.6, d: 0.08 }); // the push
  whoosh(b, r, { dur: 0.35, f0: 2500, f1: 500, amp: 0.45 });
  addFM(b, { f: 880, f1: 440, glide: 0.1, ratio: 1.5, index: 1, dur: 0.4, amp: 0.1, d: 0.15 });
  return finish(b, 2, { pk: 0.6, roomMix: 0.18, driveAmt: 1.4 });
};
R.echo_ghost = (seed) => { // the echo moves: a breath of the move, thin and a little late
  const r = makeRng(seed);
  const b = buf(1.0);
  addPartials(b, { f: 523.25, dur: 0.8, amp: 0.18, a: 0.15, d: 0.25, partials: [[1, 1], [1.007, 0.8], [2.01, 0.3]] });
  addNoise(b, { dur: 0.6, amp: 0.15, a: 0.25, d: 0.15, hp: 3000 }, r);
  const out = reverse(b);
  return finish(out, 1, { pk: 0.4, roomMix: 0.35, roomSize: 0.6, roomTail: 0.7, driveAmt: 1 });
};
R.ninth_beat = (seed) => { // The ninth beat: nine beats closing in, then the strike
  const r = makeRng(seed);
  const b = buf(2.4);
  let t = 0;
  for (let k = 0; k < 9; k++) { addTone(b, { t, f0: 70, f1: 50, glide: 0.02, dur: 0.15, amp: 0.4 + k * 0.05, d: 0.05 }); t += 0.22 - k * 0.018; }
  addNoise(b, { t, dur: 0.6, amp: 0.6, d: 0.15, lp: 6000, lpEnd: 500, sweep: 0.3 }, r);
  addTone(b, { t, f0: 120, f1: 40, glide: 0.08, dur: 0.7, amp: 0.9, d: 0.2 });
  return finish(b, 3, { pk: 0.75, roomMix: 0.25, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.6 });
};
// Drydock: the hook and chain, the cold green mast-fire (a dry crackle, no roar), the Gull.
R.chain_rattle = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  for (let k = 0; k < 14; k++) addPartials(b, { t: rndRange(r, 0, 0.45), f: rndRange(r, 1800, 3400), dur: 0.08, amp: 0.1, d: 0.02, partials: [[1, 1], [2.3, 0.5]] });
  addNoise(b, { dur: 0.5, amp: 0.2, a: 0.02, d: 0.15, bp: 2500, q: 1 }, r);
  return finish(b, 1, { pk: 0.5, roomMix: 0.1, driveAmt: 1.2 });
};
R.green_fire = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addGrains(b, { dur: 1.0, rate: 500, rateEnd: 150, amp: 0.25, grainDur: 0.0015, hp: 1500 }, r);
  addTone(b, { f0: 1760, f1: 1500, dur: 0.8, amp: 0.04, a: 0.1, d: 0.3, vib: 0.01, vibRate: 9 }); // a cold whine
  return finish(b, 1, { pk: 0.45, roomMix: 0.12, driveAmt: 1.1 });
};
R.bike_rev = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  addTone(b, { f0: 45, f1: 120, glide: 0.4, dur: 1.2, amp: 0.5, a: 0.03, d: 0.6, type: 'saw' });
  addTone(b, { f0: 90, f1: 240, glide: 0.4, dur: 1.2, amp: 0.25, a: 0.03, d: 0.6, type: 'square', pw: 0.3 });
  filter(b, 'lp', 900, 2200, 0.9);
  addNoise(b, { dur: 1.2, amp: 0.15, a: 0.05, d: 0.6, lp: 1200 }, r);
  return finish(b, 2, { pk: 0.6, roomMix: 0.08, driveAmt: 2.2 });
};
// Sable Choir: the spear, the bracers, the organ-pipe war horns.
R.spear_whoosh = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.5);
  whoosh(b, r, { dur: 0.22, f0: 1200, f1: 4000, amp: 0.7, q: 2 });
  addTone(b, { t: 0.15, f0: 2400, dur: 0.15, amp: 0.06, d: 0.05 }); // the blade's glint
  return finish(b, 1, { pk: 0.5, roomMix: 0.06, driveAmt: 1 });
};
R.bracer_clang = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addPartials(b, { f: rndRange(r, 760, 840), dur: 0.7, amp: 0.4, d: 0.18, partials: [[1, 1], [2.11, 0.6, 0.7], [3.48, 0.4, 0.5], [5.1, 0.2, 0.3]] });
  addNoise(b, { dur: 0.02, amp: 0.6, d: 0.004, hp: 3000 }, r);
  return finish(b, 2, { pk: 0.55, roomMix: 0.15, driveAmt: 1.2 });
};
R.war_horn = () => { // organ-pipe war horns: an open fifth with a rising call on top
  const b = buf(2.2);
  for (const [f, amp] of [[98, 0.35], [146.8, 0.3], [196, 0.22]]) addTone(b, { f0: f * 0.97, f1: f, glide: 0.08, dur: 1.8, amp, a: 0.12, d: 0.9, type: 'saw', vib: 0.006, vibRate: 5 });
  addTone(b, { t: 0.6, f0: 293.7, f1: 392, glide: 0.25, dur: 1.2, amp: 0.15, a: 0.1, d: 0.6, type: 'saw' });
  filter(b, 'lp', 600, 1800, 0.8);
  return finish(b, 3, { pk: 0.65, roomMix: 0.32, roomSize: 0.8, roomTail: 0.9, driveAmt: 1.6 });
};
// Ledger: the vault door as a shield (thrown out, ringing home), its dial, its bolts.
R.vault_clunk = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  for (const [t, f] of [[0, 140], [0.09, 110], [0.18, 90]]) { addTone(b, { t, f0: f * 1.5, f1: f, glide: 0.01, dur: 0.2, amp: 0.7, d: 0.05 }); addNoise(b, { t, dur: 0.03, amp: 0.4, d: 0.006, bp: 1200, q: 1 }, r); }
  return finish(b, 2, { pk: 0.65, roomMix: 0.15, driveAmt: 1.6 });
};
R.dial_click = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.4);
  for (let k = 0; k < 4; k++) { addTone(b, { t: k * 0.045, f0: 3200 - k * 200, dur: 0.012, amp: 0.4, d: 0.003 }); addNoise(b, { t: k * 0.045, dur: 0.008, amp: 0.3, d: 0.002, hp: 5000 }, r); }
  addTone(b, { t: 0.2, f0: 220, f1: 160, glide: 0.01, dur: 0.1, amp: 0.5, d: 0.03 }); // the catch
  return finish(b, 0, { pk: 0.45, roomMix: 0.06, driveAmt: 1.1 });
};
R.door_whoosh = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  whoosh(b, r, { dur: 0.5, f0: 300, f1: 1100, amp: 0.7, q: 0.8 });
  addTone(b, { f0: 55, f1: 70, dur: 0.5, amp: 0.25, a: 0.1, d: 0.2, type: 'tri' }); // the weight going by
  return finish(b, 2, { pk: 0.55, roomMix: 0.1, driveAmt: 1.2 });
};
R.door_ring = (seed) => { // the door striking: a deep plate ring
  const r = makeRng(seed);
  const b = buf(1.6);
  addPartials(b, { f: 180, dur: 1.4, amp: 0.4, d: 0.35, partials: [[1, 1], [1.59, 0.7, 0.8], [2.14, 0.5, 0.6], [2.65, 0.4, 0.5], [3.7, 0.2, 0.3]] });
  addTone(b, { f0: 90, f1: 50, glide: 0.03, dur: 0.4, amp: 0.7, d: 0.1 });
  addNoise(b, { dur: 0.04, amp: 0.5, d: 0.008, hp: 2000 }, r);
  return finish(b, 3, { pk: 0.7, roomMix: 0.2, roomSize: 0.5, roomTail: 0.5, driveAmt: 1.5 });
};
// Tangent: chalk, then the drawing snapping into being; glass.
R.chalk_scratch = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  addGrains(b, { dur: 0.45, rate: 900, rateEnd: 600, amp: 0.25, grainDur: 0.001, hp: 2500, fade: false }, r);
  addNoise(b, { dur: 0.45, amp: 0.12, a: 0.02, d: 0.2, bp: 4500, q: 3 }, r);
  return finish(b, 0, { pk: 0.4, roomMix: 0.05, driveAmt: 1 });
};
R.pane_break = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addNoise(b, { dur: 0.05, amp: 0.9, d: 0.01, hp: 2500 }, r);
  for (let k = 0; k < 16; k++) ping(b, rndRange(r, 0, 0.6), rndRange(r, 2500, 7000), 0.1, 0.15); // shards
  addGrains(b, { dur: 0.7, rate: 120, rateEnd: 15, amp: 0.2, grainDur: 0.003, hp: 3000 }, r);
  return finish(b, 2, { pk: 0.6, roomMix: 0.15, driveAmt: 1.2 });
};
R.ruler_snap = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.4);
  addNoise(b, { dur: 0.02, amp: 0.9, d: 0.004, bp: 2200, q: 1.2 }, r);
  addTone(b, { f0: 420, dur: 0.25, amp: 0.3, d: 0.06, type: 'tri', vib: 0.08, vibRate: 40 }); // the wobble
  return finish(b, 1, { pk: 0.5, roomMix: 0.06, driveAmt: 1.2 });
};
R.door_slam = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  addNoise(b, { dur: 0.15, amp: 0.3, a: 0.05, d: 0.04, bp: 800, q: 1 }, r); // swing
  addTone(b, { t: 0.14, f0: 160, f1: 70, glide: 0.015, dur: 0.3, amp: 0.8, d: 0.06 });
  addNoise(b, { t: 0.14, dur: 0.05, amp: 0.5, d: 0.01, bp: 1500, q: 1 }, r);
  return finish(b, 2, { pk: 0.6, roomMix: 0.15, driveAmt: 1.4 });
};
// Caber: logs, stones and the floor giving way.
R.log_thump = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addTone(b, { f0: 180, f1: 70, glide: 0.02, dur: 0.4, amp: 0.9, d: 0.09 });
  addPartials(b, { f: 240, dur: 0.3, amp: 0.2, d: 0.06, partials: [[1, 1], [2.7, 0.5], [4.1, 0.3]] }); // wood
  addNoise(b, { dur: 0.06, amp: 0.4, d: 0.012, bp: 900, q: 1 }, r);
  return finish(b, 3, { pk: 0.7, roomMix: 0.15, driveAmt: 1.8 });
};
R.stone_thud = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addTone(b, { f0: 110, f1: 45, glide: 0.02, dur: 0.5, amp: 1, d: 0.1 });
  addGrains(b, { t: 0.01, dur: 0.4, rate: 200, rateEnd: 20, amp: 0.2, grainDur: 0.004, lp: 3000 }, r); // grit
  return finish(b, 3, { pk: 0.75, roomMix: 0.15, driveAmt: 2 });
};
R.floor_crack = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addNoise(b, { dur: 0.04, amp: 1, d: 0.008, bp: 1800, q: 0.8 }, r);
  addGrains(b, { dur: 0.9, rate: 300, rateEnd: 20, amp: 0.3, grainDur: 0.004, lp: 4000 }, r);
  addTone(b, { f0: 70, f1: 35, glide: 0.1, dur: 0.9, amp: 0.7, d: 0.25 });
  return finish(b, 3, { pk: 0.75, roomMix: 0.2, roomSize: 0.5, roomTail: 0.5, driveAmt: 1.8 });
};
// Carillon (glasswing): brass hand bells on lines; the rope.
R.hand_bell = () => { // played at a different pitch on each hit (audio.js picks the note)
  const b = buf(1.6);
  addPartials(b, { f: 880, dur: 1.5, amp: 0.3, a: 0.0005, d: 0.4, partials: [[1, 1], [2.0, 0.5, 0.7], [2.91, 0.35, 0.5], [4.16, 0.2, 0.35], [5.43, 0.12, 0.25]] });
  addTone(b, { f0: 2600, dur: 0.01, amp: 0.3, d: 0.002 }); // the clapper
  return finish(b, 1, { pk: 0.45, roomMix: 0.25, roomSize: 0.5, roomTail: 0.6, driveAmt: 1 });
};
R.rope_whirr = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addNoise(b, { dur: 0.6, amp: 0.4, a: 0.1, d: 0.25, bp: 700, bpEnd: 1400, q: 2, sweep: 0.4 }, r);
  addTone(b, { f0: 30, dur: 0.6, amp: 0.25, a: 0.1, d: 0.25, type: 'square', pw: 0.5 }); // the flutter
  filter(b, 'lp', 2500, 2500, 0.7);
  return finish(b, 1, { pk: 0.45, roomMix: 0.06, driveAmt: 1 });
};
// Velvet Hammer: the steam-piston maul, claret lightning and thunder, the ring's bell.
R.steam_vent = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  addTone(b, { f0: 80, f1: 50, glide: 0.02, dur: 0.15, amp: 0.7, d: 0.04 }); // the piston
  addNoise(b, { t: 0.03, dur: 0.7, amp: 0.5, a: 0.01, d: 0.3, hp: 2500, hpEnd: 5000, sweep: 0.4 }, r);
  return finish(b, 2, { pk: 0.55, roomMix: 0.1, driveAmt: 1.3 });
};
R.claret_thunder = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.0);
  addGrains(b, { dur: 0.12, rate: 1500, rateEnd: 500, amp: 0.6, grainDur: 0.001, hp: 2000 }, r); // the strike
  addNoise(b, { t: 0.05, dur: 1.8, amp: 0.7, a: 0.05, d: 0.6, lp: 400, lpEnd: 120, sweep: 1 }, r); // the roll
  addTone(b, { t: 0.05, f0: 60, f1: 35, glide: 0.4, dur: 1.4, amp: 0.5, d: 0.5 });
  return finish(b, 3, { pk: 0.75, roomMix: 0.25, roomSize: 0.7, roomTail: 0.8, driveAmt: 1.8 });
};
R.boxing_bell = () => {
  const b = buf(2.0);
  for (const t of [0, 0.35]) addPartials(b, { t, f: 1180, dur: 1.5, amp: 0.3, d: 0.4, partials: [[1, 1], [2.32, 0.5, 0.7], [3.9, 0.3, 0.5], [5.2, 0.15, 0.3]] });
  return finish(b, 2, { pk: 0.6, roomMix: 0.22, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.1 });
};

// ---- slots 17 to 24 (combat's kits) --------------------------------------------------
// Ossuary: bone claws, deep water, wounds closing.
R.claw_rake = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  for (let k = 0; k < 3; k++) addNoise(b, { t: k * 0.025, dur: 0.12, amp: 0.5, a: 0.005, d: 0.03, bp: 2600 + k * 700, q: 3 }, r); // three tines
  addPartials(b, { t: 0.01, f: 1300, dur: 0.15, amp: 0.12, d: 0.03, partials: [[1, 1], [2.9, 0.6], [4.7, 0.3]] }); // bone, dry
  return finish(b, 1, { pk: 0.5, roomMix: 0.06, driveAmt: 1.3 });
};
R.water_rush = (seed) => { // a deep breath, then the water closes over
  const r = makeRng(seed);
  const b = buf(1.8);
  addNoise(b, { dur: 0.5, amp: 0.25, a: 0.3, d: 0.05, bp: 900, q: 0.7 }, r);                         // the breath in
  addNoise(b, { t: 0.5, dur: 1.1, amp: 0.8, a: 0.04, d: 0.5, lp: 2500, lpEnd: 300, sweep: 0.8 }, r); // the rush
  addGrains(b, { t: 0.55, dur: 0.9, rate: 70, rateEnd: 10, amp: 0.2, tonal: true, fMin: 300, fMax: 900, bend: 0.6, grainDur: 0.03 }, r); // bubbles
  addTone(b, { t: 0.5, f0: 70, f1: 40, glide: 0.5, dur: 1.0, amp: 0.5, a: 0.05, d: 0.4 });
  return finish(b, 3, { pk: 0.7, roomMix: 0.3, roomSize: 0.6, roomTail: 0.7, driveAmt: 1.4 });
};
R.heal_hum = (seed) => { // wounds closing: a low hum with a slow beat
  const r = makeRng(seed);
  const b = buf(1.4);
  addPartials(b, { f: 98, dur: 1.2, amp: 0.4, a: 0.25, d: 0.4, partials: [[1, 1], [1.006, 0.9], [2, 0.3], [3, 0.12]] });
  addNoise(b, { dur: 1.1, amp: 0.06, a: 0.3, d: 0.4, lp: 600 }, r);
  return finish(b, 1, { pk: 0.45, roomMix: 0.25, roomSize: 0.5, roomTail: 0.6, driveAmt: 1.1 });
};
// Redline: tyres, the engine, burning rubber, and time stopping.
R.tyre_screech = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addTone(b, { f0: 1500, f1: 1100, glide: 0.5, dur: 0.6, amp: 0.25, a: 0.02, d: 0.2, type: 'saw', vib: 0.03, vibRate: 23 });
  filter(b, 'bp', 1600, 1300, 2);
  addNoise(b, { dur: 0.6, amp: 0.35, a: 0.02, d: 0.2, bp: 2200, q: 2 }, r);
  return finish(b, 1, { pk: 0.45, roomMix: 0.05, driveAmt: 1.6 });
};
R.engine_rev = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addTone(b, { f0: 70, f1: 230, glide: 0.45, dur: 1.0, amp: 0.55, a: 0.03, d: 0.4, type: 'saw' });
  addTone(b, { f0: 140, f1: 460, glide: 0.45, dur: 1.0, amp: 0.25, a: 0.03, d: 0.4, type: 'square', pw: 0.25 });
  filter(b, 'lp', 1200, 3500, 0.9);
  addNoise(b, { dur: 0.9, amp: 0.12, a: 0.05, d: 0.4, hp: 2000 }, r);
  return finish(b, 2, { pk: 0.6, roomMix: 0.06, driveAmt: 2.4 });
};
R.rubber_burn = (seed) => { // a burning-rubber streak along the floor
  const r = makeRng(seed);
  const b = buf(0.9);
  addNoise(b, { dur: 0.7, amp: 0.5, a: 0.02, d: 0.25, bp: 1200, bpEnd: 600, q: 1.5, sweep: 0.6 }, r);
  addGrains(b, { dur: 0.7, rate: 300, rateEnd: 120, amp: 0.2, grainDur: 0.002, hp: 1800 }, r); // sizzle
  return finish(b, 2, { pk: 0.5, roomMix: 0.06, driveAmt: 1.5 });
};
R.time_whoomp = (seed) => { // time starts again: a reversed swell into a thump
  const r = makeRng(seed);
  const pre = buf(0.6);
  addNoise(pre, { dur: 0.5, amp: 0.6, a: 0.01, d: 0.35, lp: 2500, lpEnd: 300, sweep: 0.5 }, r);
  addTone(pre, { f0: 90, f1: 300, glide: 0.4, dur: 0.5, amp: 0.4, d: 0.3 });
  reverse(pre);
  const b = buf(1.4);
  for (let i = 0; i < pre.length; i++) b[i] += pre[i];
  addTone(b, { t: 0.58, f0: 90, f1: 35, glide: 0.1, dur: 0.6, amp: 1, d: 0.15 });
  addNoise(b, { t: 0.58, dur: 0.4, amp: 0.4, d: 0.1, lp: 900 }, r);
  return finish(b, 3, { pk: 0.75, roomMix: 0.22, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.6 });
};
// Tremolo: the tuning fork.
R.fork_hum = () => { // the held note while flying
  const b = buf(1.4);
  addPartials(b, { f: 440, dur: 1.3, amp: 0.35, a: 0.08, d: 0.5, partials: [[1, 1], [1.003, 0.6], [6.27, 0.05, 0.3]] });
  addTone(b, { f0: 220, dur: 1.2, amp: 0.08, a: 0.1, d: 0.5, vib: 0.004, vibRate: 5 });
  return finish(b, 1, { pk: 0.4, roomMix: 0.2, roomSize: 0.5, roomTail: 0.6, driveAmt: 1 });
};
R.fork_ring = () => { // a bright strike: the echo, or the fork flicked
  const b = buf(1.4);
  addPartials(b, { f: 880, dur: 1.3, amp: 0.35, a: 0.001, d: 0.45, partials: [[1, 1], [6.27, 0.25, 0.15], [17.6, 0.06, 0.05]] });
  addTone(b, { f0: 4000, dur: 0.008, amp: 0.2, d: 0.002 });
  return finish(b, 1, { pk: 0.45, roomMix: 0.22, roomSize: 0.5, roomTail: 0.6, driveAmt: 1 });
};
R.heat_beam = (seed) => { // two hot pulses
  const r = makeRng(seed);
  const b = buf(0.9);
  for (const t of [0, 0.22]) {
    addFM(b, { t, f: 660, f1: 990, glide: 0.1, ratio: 1.5, index: 3, dur: 0.25, amp: 0.3, d: 0.06 });
    addNoise(b, { t, dur: 0.2, amp: 0.25, d: 0.05, bp: 3000, q: 1 }, r);
  }
  return finish(b, 2, { pk: 0.55, roomMix: 0.1, driveAmt: 1.6 });
};
R.frost_crackle = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  addGrains(b, { dur: 0.7, rate: 260, rateEnd: 60, amp: 0.3, grainDur: 0.0012, hp: 3500 }, r);
  for (let k = 0; k < 8; k++) ping(b, rndRange(r, 0, 0.5), rndRange(r, 3000, 6500), 0.06, 0.08);
  addNoise(b, { dur: 0.6, amp: 0.1, a: 0.05, d: 0.2, hp: 5000 }, r);
  return finish(b, 1, { pk: 0.45, roomMix: 0.1, driveAmt: 1.1 });
};
R.stone_note = (seed) => { // Every stone: one huge note, then the break
  const r = makeRng(seed);
  const b = buf(3.0);
  addPartials(b, { f: 110, dur: 1.8, amp: 0.5, a: 0.05, d: 0.6, partials: [[1, 1], [2, 0.5], [3, 0.35], [4, 0.2], [6.27, 0.08]] });
  addTone(b, { f0: 55, dur: 1.6, amp: 0.4, a: 0.1, d: 0.5, vib: 0.01, vibRate: 7 });
  addNoise(b, { t: 1.7, dur: 0.06, amp: 1, d: 0.012, bp: 1500, q: 0.8 }, r);
  addGrains(b, { t: 1.7, dur: 1.1, rate: 300, rateEnd: 15, amp: 0.35, grainDur: 0.004, lp: 4000 }, r);
  addTone(b, { t: 1.7, f0: 80, f1: 30, glide: 0.2, dur: 1.0, amp: 0.8, d: 0.25 });
  return finish(b, 3, { pk: 0.75, roomMix: 0.28, roomSize: 0.8, roomTail: 0.8, driveAmt: 1.7 });
};
// Tin Prophet: bells, bellows and clockwork.
R.toll_bell = (seed) => { // a deep bell with a floor shake
  const r = makeRng(seed);
  const b = buf(2.6);
  bell(b, 0, 130.8, 0.5, 2.4);
  addTone(b, { f0: 60, f1: 40, glide: 0.2, dur: 0.6, amp: 0.6, d: 0.15 });
  addGrains(b, { t: 0.02, dur: 0.5, rate: 150, rateEnd: 20, amp: 0.15, grainDur: 0.004, lp: 2500 }, r);
  return finish(b, 3, { pk: 0.7, roomMix: 0.32, roomSize: 0.8, roomTail: 0.9, driveAmt: 1.3 });
};
R.clapper_bong = () => {
  const b = buf(1.6);
  bell(b, 0, 261.6, 0.5, 1.5);
  addTone(b, { f0: 180, f1: 90, glide: 0.02, dur: 0.15, amp: 0.5, d: 0.04 }); // the clapper
  return finish(b, 2, { pk: 0.6, roomMix: 0.25, roomSize: 0.6, roomTail: 0.7, driveAmt: 1.3 });
};
R.bellows_roar = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addNoise(b, { dur: 0.8, amp: 0.8, a: 0.08, d: 0.35, lp: 900, lpEnd: 2500, sweep: 0.4 }, r);
  addGrains(b, { dur: 0.7, rate: 200, rateEnd: 80, amp: 0.15, grainDur: 0.002, hp: 1500 }, r); // the flame
  addTone(b, { f0: 50, f1: 70, dur: 0.7, amp: 0.25, a: 0.08, d: 0.3, type: 'tri' });
  return finish(b, 2, { pk: 0.6, roomMix: 0.1, driveAmt: 1.6 });
};
R.lamp_whoosh = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  whoosh(b, r, { dur: 0.4, f0: 500, f1: 2500, amp: 0.6, q: 0.9 });
  addGrains(b, { t: 0.1, dur: 0.4, rate: 250, rateEnd: 60, amp: 0.15, grainDur: 0.0015, hp: 2000 }, r);
  return finish(b, 1, { pk: 0.5, roomMix: 0.08, driveAmt: 1.3 });
};
R.clockwork = (seed) => { // a slow clockwork sweep, or the arms changing: clank, turn, lock
  const r = makeRng(seed);
  const b = buf(1.0);
  for (let k = 0; k < 8; k++) { const t = k * 0.09; addTone(b, { t, f0: k & 1 ? 2400 : 1900, dur: 0.01, amp: 0.3, d: 0.003 }); addNoise(b, { t, dur: 0.01, amp: 0.2, d: 0.002, bp: 3000, q: 2 }, r); }
  addPartials(b, { t: 0.74, f: 520, dur: 0.25, amp: 0.4, d: 0.05, partials: [[1, 1], [2.4, 0.6], [3.9, 0.3]] }); // the lock
  addTone(b, { t: 0.74, f0: 140, f1: 90, glide: 0.02, dur: 0.12, amp: 0.5, d: 0.03 });
  return finish(b, 1, { pk: 0.5, roomMix: 0.1, driveAmt: 1.3 });
};
// Svalla: ice.
R.ice_burst = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  addNoise(b, { dur: 0.05, amp: 1, d: 0.01, hp: 2000 }, r);
  for (let k = 0; k < 10; k++) ping(b, rndRange(r, 0, 0.25), rndRange(r, 1800, 5000), 0.12, 0.2);
  addTone(b, { f0: 200, f1: 90, glide: 0.02, dur: 0.2, amp: 0.4, d: 0.05 });
  return finish(b, 2, { pk: 0.6, roomMix: 0.15, driveAmt: 1.3 });
};
R.ice_skid = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addNoise(b, { dur: 0.8, amp: 0.5, a: 0.02, d: 0.3, bp: 3500, bpEnd: 2200, q: 2.5, sweep: 0.7 }, r);
  addTone(b, { f0: 2800, f1: 2300, dur: 0.6, amp: 0.05, a: 0.05, d: 0.25 });
  return finish(b, 1, { pk: 0.45, roomMix: 0.08, driveAmt: 1 });
};
R.ice_calve = (seed) => { // a block of ice breaking off and rising
  const r = makeRng(seed);
  const b = buf(1.4);
  addNoise(b, { dur: 0.04, amp: 1, d: 0.008, bp: 1500, q: 0.8 }, r);
  addTone(b, { f0: 60, f1: 120, glide: 0.4, dur: 0.6, amp: 0.7, d: 0.2 });
  addGrains(b, { dur: 1.0, rate: 200, rateEnd: 20, amp: 0.25, grainDur: 0.003, hp: 1200 }, r);
  for (let k = 0; k < 6; k++) ping(b, rndRange(r, 0.05, 0.6), rndRange(r, 1500, 4000), 0.08, 0.2);
  return finish(b, 3, { pk: 0.7, roomMix: 0.22, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.6 });
};
R.frost_breath = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  addNoise(b, { dur: 0.6, amp: 0.45, a: 0.08, d: 0.25, bp: 1800, bpEnd: 4000, q: 1, sweep: 0.5 }, r);
  addGrains(b, { t: 0.15, dur: 0.4, rate: 120, rateEnd: 40, amp: 0.12, grainDur: 0.0012, hp: 4000 }, r);
  return finish(b, 1, { pk: 0.4, roomMix: 0.1, driveAmt: 1 });
};
R.ice_crack = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  for (let k = 0; k < 4; k++) addNoise(b, { t: k * 0.06 + rndRange(r, 0, 0.02), dur: 0.03, amp: 0.8 - k * 0.12, d: 0.006, bp: rndRange(r, 900, 2200), q: 1 }, r);
  addTone(b, { f0: 300, f1: 1200, glide: 0.25, dur: 0.3, amp: 0.15, d: 0.08, type: 'tri' }); // the crack running
  addTone(b, { f0: 70, f1: 40, glide: 0.1, dur: 0.4, amp: 0.4, d: 0.1 });
  return finish(b, 2, { pk: 0.6, roomMix: 0.14, driveAmt: 1.4 });
};
R.axe_chop = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  whoosh(b, r, { dur: 0.18, f0: 800, f1: 2500, amp: 0.5 });
  addNoise(b, { t: 0.17, dur: 0.05, amp: 1, d: 0.01, bp: 1800, q: 1 }, r);
  addTone(b, { t: 0.17, f0: 160, f1: 70, glide: 0.02, dur: 0.25, amp: 0.8, d: 0.06 });
  for (let k = 0; k < 4; k++) ping(b, 0.18 + rndRange(r, 0, 0.1), rndRange(r, 2500, 5000), 0.08, 0.15);
  return finish(b, 3, { pk: 0.7, roomMix: 0.12, driveAmt: 1.8 });
};
R.ice_spread = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  addGrains(b, { dur: 0.8, rate: 80, rateEnd: 400, amp: 0.2, grainDur: 0.0012, hp: 3000 }, r);
  addNoise(b, { dur: 0.8, amp: 0.2, a: 0.1, d: 0.3, bp: 5000, q: 2 }, r);
  return finish(b, 1, { pk: 0.4, roomMix: 0.12, driveAmt: 1 });
};
R.ice_shatter = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addNoise(b, { dur: 0.06, amp: 1, d: 0.012, hp: 1800 }, r);
  for (let k = 0; k < 20; k++) ping(b, rndRange(r, 0, 0.7), rndRange(r, 1500, 6500), 0.09, 0.18);
  addTone(b, { f0: 120, f1: 50, glide: 0.04, dur: 0.3, amp: 0.5, d: 0.07 });
  return finish(b, 2, { pk: 0.6, roomMix: 0.16, driveAmt: 1.3 });
};
R.wind_rise = (seed) => { // Whiteout: the wind rising
  const r = makeRng(seed);
  const b = buf(2.0);
  addNoise(b, { dur: 1.9, amp: 0.7, a: 1.3, d: 0.4, bp: 500, bpEnd: 1800, q: 1.4, sweep: 1.5 }, r);
  addNoise(b, { dur: 1.9, amp: 0.3, a: 1.2, d: 0.4, bp: 2500, bpEnd: 4500, q: 4, sweep: 1.5 }, r); // the whistle
  return finish(b, 2, { pk: 0.6, roomMix: 0.2, roomSize: 0.7, roomTail: 0.6, driveAmt: 1.1 });
};
// Mirrorjack: steel scales and stage magic.
R.stretch_snap = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.7);
  addTone(b, { f0: 300, f1: 900, glide: 0.25, dur: 0.3, amp: 0.3, a: 0.02, d: 0.08, type: 'tri', vib: 0.02, vibRate: 30 });
  addNoise(b, { t: 0.28, dur: 0.03, amp: 0.8, d: 0.006, bp: 2500, q: 1 }, r);
  addTone(b, { t: 0.28, f0: 900, f1: 200, glide: 0.08, dur: 0.15, amp: 0.3, d: 0.04 });
  return finish(b, 1, { pk: 0.5, roomMix: 0.08, driveAmt: 1.3 });
};
R.scale_shimmer = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  for (let k = 0; k < 18; k++) addPartials(b, { t: k * 0.03 + rndRange(r, 0, 0.01), f: rndRange(r, 3000, 6000), dur: 0.12, amp: 0.08, d: 0.03, partials: [[1, 1], [1.5, 0.4]] });
  addNoise(b, { dur: 0.6, amp: 0.1, a: 0.1, d: 0.2, hp: 6000 }, r);
  return finish(b, 1, { pk: 0.4, roomMix: 0.2, roomSize: 0.4, roomTail: 0.5, driveAmt: 1 });
};
R.coin_jingle = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.8);
  for (let k = 0; k < 9; k++) addPartials(b, { t: rndRange(r, 0, 0.35), f: rndRange(r, 2200, 4200), dur: 0.2, amp: 0.15, d: 0.05, partials: [[1, 1], [2.4, 0.5, 0.6], [4.1, 0.3, 0.4]] });
  return finish(b, 1, { pk: 0.45, roomMix: 0.1, driveAmt: 1 });
};
R.mirror_chime = () => {
  const b = buf(1.4);
  for (const [t, f] of [[0, 1318.5], [0.07, 1760], [0.14, 2637]]) addPartials(b, { t, f, dur: 1.1, amp: 0.2, a: 0.002, d: 0.35, partials: [[1, 1], [2.0, 0.3, 0.6], [3.01, 0.12, 0.4]] });
  return finish(b, 1, { pk: 0.4, roomMix: 0.3, roomSize: 0.5, roomTail: 0.7, driveAmt: 1 });
};
R.glass_rise = (seed) => { // Hall of mirrors: glass rising
  const r = makeRng(seed);
  const b = buf(1.6);
  addTone(b, { f0: 600, f1: 2400, glide: 1.2, dur: 1.4, amp: 0.2, a: 0.1, d: 0.3, vib: 0.01, vibRate: 6 });
  addTone(b, { f0: 900, f1: 3600, glide: 1.2, dur: 1.4, amp: 0.12, a: 0.1, d: 0.3 });
  for (let k = 0; k < 10; k++) ping(b, k * 0.13, 1200 + k * 300, 0.06, 0.3);
  addNoise(b, { dur: 1.3, amp: 0.1, a: 0.6, d: 0.3, hp: 5000 }, r);
  return finish(b, 2, { pk: 0.55, roomMix: 0.3, roomSize: 0.7, roomTail: 0.8, driveAmt: 1 });
};
// Bramble & Burr: a bow and a bicycle.
R.bow_twang = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  addTone(b, { f0: 180, f1: 150, glide: 0.1, dur: 0.4, amp: 0.5, d: 0.1, type: 'tri', vib: 0.02, vibRate: 25 });
  addNoise(b, { dur: 0.02, amp: 0.5, d: 0.004, bp: 1500, q: 1 }, r);
  whoosh(b, r, { t: 0.02, dur: 0.15, f0: 3000, f1: 1500, amp: 0.25, q: 2 }); // the arrow away
  return finish(b, 1, { pk: 0.5, roomMix: 0.08, driveAmt: 1.1 });
};
R.bike_bell = () => {
  const b = buf(0.9);
  for (const t of [0, 0.12]) addPartials(b, { t, f: 2093, dur: 0.6, amp: 0.25, d: 0.15, partials: [[1, 1], [1.04, 0.8], [2.7, 0.3, 0.6]] }); // brr-ring
  return finish(b, 1, { pk: 0.45, roomMix: 0.12, driveAmt: 1 });
};
R.nut_ping = () => { const b = buf(0.4); ping(b, 0, 3800, 0.3, 0.25); ping(b, 0.07, 3500, 0.15, 0.2); return finish(b, 0, { pk: 0.4, roomMix: 0.1, driveAmt: 1 }); };
R.spoke_whirr = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.9);
  addGrains(b, { dur: 0.7, rate: 90, rateEnd: 160, amp: 0.3, grainDur: 0.003, bp: 2500, tonal: true, fMin: 1800, fMax: 2600, bend: 0 }, r);
  addNoise(b, { dur: 0.7, amp: 0.2, a: 0.1, d: 0.25, bp: 1200, q: 1.5 }, r);
  return finish(b, 1, { pk: 0.45, roomMix: 0.06, driveAmt: 1.1 });
};
R.whistle = () => {
  const b = buf(0.7);
  addTone(b, { f0: 2200, f1: 2600, glide: 0.1, dur: 0.18, amp: 0.3, d: 0.03, vib: 0.03, vibRate: 30 });
  addTone(b, { t: 0.22, f0: 2600, f1: 2000, glide: 0.25, dur: 0.3, amp: 0.3, d: 0.06, vib: 0.03, vibRate: 30 });
  return finish(b, 0, { pk: 0.4, roomMix: 0.1, driveAmt: 1 });
};
R.wrench_ratchet = (seed) => {
  const r = makeRng(seed);
  const b = buf(0.6);
  for (let k = 0; k < 7; k++) { addTone(b, { t: k * 0.05, f0: 3000, dur: 0.008, amp: 0.4, d: 0.002 }); addNoise(b, { t: k * 0.05, dur: 0.012, amp: 0.3, d: 0.003, bp: 2500, q: 2 }, r); }
  return finish(b, 0, { pk: 0.45, roomMix: 0.06, driveAmt: 1.2 });
};
// The Regent: iron moons, gold fire, decrees.
R.moon_hum = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.4);
  addPartials(b, { f: 55, dur: 1.2, amp: 0.6, a: 0.15, d: 0.4, partials: [[1, 1], [1.5, 0.4], [2.01, 0.35], [3.02, 0.12]] });
  addNoise(b, { dur: 1.0, amp: 0.1, a: 0.3, d: 0.3, lp: 500 }, r);
  return finish(b, 2, { pk: 0.6, roomMix: 0.2, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.6 });
};
R.orbit_whirl = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.0);
  for (let k = 0; k < 3; k++) whoosh(b, r, { t: k * 0.25, dur: 0.28, f0: 300, f1: 900, amp: 0.4, q: 1 });
  addTone(b, { f0: 60, dur: 0.9, amp: 0.25, a: 0.1, d: 0.3, vib: 0.08, vibRate: 4 });
  return finish(b, 2, { pk: 0.5, roomMix: 0.12, driveAmt: 1.3 });
};
R.eclipse_swell = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.0);
  addTone(b, { f0: 41, f1: 55, glide: 1, dur: 1.6, amp: 0.7, a: 0.7, d: 0.4 });
  addNoise(b, { dur: 1.6, amp: 0.3, a: 0.8, d: 0.3, lp: 300, lpEnd: 1200, sweep: 1 }, r);
  addPartials(b, { t: 0.6, f: 220, dur: 1.2, amp: 0.15, a: 0.4, d: 0.4, partials: [[1, 1], [1.5, 0.6], [2, 0.4]] });
  return finish(b, 3, { pk: 0.7, roomMix: 0.3, roomSize: 0.7, roomTail: 0.8, driveAmt: 1.5 });
};
R.gold_fire = (seed) => {
  const r = makeRng(seed);
  const b = buf(1.2);
  addNoise(b, { dur: 0.9, amp: 0.7, a: 0.03, d: 0.35, lp: 1500, lpEnd: 4000, sweep: 0.5 }, r);
  addGrains(b, { dur: 0.9, rate: 300, rateEnd: 80, amp: 0.2, grainDur: 0.0015, hp: 2500 }, r);
  bell(b, 0.02, 523.25, 0.12, 1.0);
  return finish(b, 2, { pk: 0.6, roomMix: 0.2, roomSize: 0.6, roomTail: 0.6, driveAmt: 1.4 });
};
R.decree_hush = () => { // everything stops for a beat: a held low swell that cuts off
  const b = buf(1.0);
  addTone(b, { f0: 49, dur: 0.8, amp: 0.6, a: 0.02, d: 0.05, type: 'tri' });
  addPartials(b, { f: 98, dur: 0.8, amp: 0.2, a: 0.02, d: 0.05, partials: [[1, 1], [1.5, 0.5], [2, 0.4]] });
  return finish(b, 2, { pk: 0.55, roomMix: 0.35, roomSize: 0.8, roomTail: 0.9, driveAmt: 1.2 });
};

// ---- best of 3: the end of a round -------------------------------------------------
// round_sting: a round won (a low hit and two bells rising a fifth). match_sting: the match
// won: the oath motif (root, fifth, minor sixth, fourth; long-short-short-long) rung out on
// bells over a slam and a long swell.
function bell(b, t, f, amp, len) {
  addPartials(b, { t, f, dur: len, amp, d: len * 0.3, partials: [[0.5, 0.35, 1.4], [1, 1], [1.19, 0.45, 0.8], [1.5, 0.3, 0.7], [2.0, 0.35, 0.6], [2.74, 0.18, 0.4], [3.76, 0.1, 0.3]] });
}
R.round_sting = (seed) => {
  const r = makeRng(seed);
  const b = buf(2.2);
  addTone(b, { f0: 110, f1: 45, glide: 0.05, dur: 0.9, amp: 0.9, d: 0.22 });
  addNoise(b, { dur: 0.6, amp: 0.35, d: 0.15, lp: 3000, lpEnd: 300, sweep: 0.25 }, r);
  bell(b, 0.02, 261.63, 0.3, 1.8); bell(b, 0.2, 392.0, 0.28, 1.8);
  return finish(b, 3, { pk: 0.7, roomMix: 0.3, roomSize: 0.7, roomTail: 0.9, driveAmt: 1.3 });
};
R.match_sting = (seed) => {
  const r = makeRng(seed);
  const b = buf(3.6);
  addNoise(b, { dur: 0.5, amp: 0.4, a: 0.45, d: 0.02, lp: 600, lpEnd: 7000 }, r); // the swell in
  const t0 = 0.48;
  addTone(b, { t: t0, f0: 130, f1: 34, glide: 0.12, dur: 2.0, amp: 1, a: 0.001, d: 0.5 });
  addNoise(b, { t: t0, dur: 0.1, amp: 0.7, d: 0.015, hp: 1500 }, r);
  addNoise(b, { t: t0, dur: 2.5, amp: 0.25, a: 0.002, d: 0.7, lp: 5000, lpEnd: 400, sweep: 0.8 }, r);
  const C = 261.63, motif = [[0, 0], [0.42, 7], [0.6, 8], [0.78, 5]]; // long, short, short, long
  for (const [t, st] of motif) bell(b, t0 + t, C * Math.pow(2, st / 12), st === 5 ? 0.34 : 0.27, st === 5 ? 2.3 : 1.4);
  addPartials(b, { t: t0 + 0.78, f: C / 2, dur: 2.3, amp: 0.2, a: 0.05, d: 0.9, partials: [[1, 1], [1.5, 0.5], [2, 0.4], [3, 0.2]] }); // the floor under the last note
  return finish(b, 4, { pk: 0.85, roomMix: 0.34, roomSize: 0.8, roomTail: 0.9, driveAmt: 1.5 });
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
