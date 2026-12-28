// League of Justice: procedural poses for the fighters. Owner: anim (animation director).
//
// Every fighter state (view.p[i].state, names from src/sim/layout.js) and every attack (view.p[i].move ->
// the move's `anim` clip id in the fighter file) produces a target pose vector (layout in puppet.js).
//
// Attacks are built once at load from key poses and the move's own frame data:
//   K0 base (the fighter's stance / crouch / air), K1 chamber (anticipation: weight back, hips and
//   shoulders coiled), K2 strike (the limb on the move's own hitbox, hips leading, weight forward),
//   K3 follow-through, K4 second strike (other hand, second box, or the end of a sweep), K5 its follow-through.
// Timing comes from the move: every hit's first active frame (`hits[i].at`) is a beat; the limb arrives on
// the box exactly on that frame and stays out for the hit's `len`. Startup is split into anticipation
// (as long as the startup allows) and a short accelerating strike; recovery carries through K3 and settles
// back into the stance over exactly the recovery frames. Projectile moves release on `projectile.spawnAt`.
//
// Each fighter has a style (data/anims/<id>.json over an archetype preset over the defaults): stance
// width, guard height, idle breathing and sway, walk stride and bob, hover, wind-up and snap of its
// strikes, dash and jump flavour, and its intro / win / lose poses. compileStyle() turns it into numbers
// and styled base poses once at load.
//
// Nothing here allocates during a round: key poses live in Float32Arrays made at load; the per-frame
// functions (attackPose, statePose, breathe, gait) only write into preallocated arrays.

import {
  POSE_N,
  P_HX, P_HY, P_HZ, P_HPITCH, P_HYAW, P_HROLL, P_CPITCH, P_CYAW, P_CROLL, P_NPITCH, P_NYAW,
  P_FLX, P_FLY, P_FLZ, P_FLP, P_FRX, P_FRY, P_FRZ, P_FRP,
  P_HLX, P_HLY, P_HLZ, P_HRX, P_HRY, P_HRZ, P_SHL, P_SHR, P_ELL, P_ELR, P_KNL, P_KNR,
  P_FISTL, P_FISTR, P_FYL, P_FYR, P_HFOL, P_FLOC, P_ELUP, P_GLOW, P_SQUASH,
} from './puppet.js';
import { clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOut3 } from './mathx.js';

const ANK = 0.081; // ankle height at 1.8 m
const PI = Math.PI, TAU = Math.PI * 2;

function pose(fields) {
  const p = new Float32Array(POSE_N);
  for (const k in fields) p[+k] = fields[k];
  return p;
}
export function copyPose(dst, src) { for (let i = 0; i < POSE_N; i++) dst[i] = src[i]; return dst; }
const copy = copyPose;
export function mix(out, a, b, t) { for (let i = 0; i < POSE_N; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }
function fresh(src) { return copy(new Float32Array(POSE_N), src); }

// Channel classes for weighted mixes: 1 = hips and legs (lead the strike), 2 = chest and shoulders, 0 = arms, head, rest.
const CLS = new Uint8Array(POSE_N);
for (const i of [P_HX, P_HY, P_HZ, P_HPITCH, P_HYAW, P_HROLL, P_FLX, P_FLY, P_FLZ, P_FLP, P_FRX, P_FRY, P_FRZ, P_FRP, P_FYL, P_FYR, P_KNL, P_KNR]) CLS[i] = 1;
for (const i of [P_CPITCH, P_CYAW, P_CROLL, P_SHL, P_SHR]) CLS[i] = 2;
const MW = new Float64Array(3); // weights per class (scratch, avoids passing doubles)
function mixW(out, a, b, cls) {
  const w0 = MW[0], w1 = MW[1], w2 = MW[2];
  for (let i = 0; i < POSE_N; i++) {
    const c = cls[i];
    out[i] = a[i] + (b[i] - a[i]) * (c === 1 ? w1 : c === 2 ? w2 : w0);
  }
  return out;
}
/** out += (b - a) * t (additive layer) */
/** out += (b - a) * W[0] */
function addDeltaW(out, a, b) { const t = W[0]; for (let i = 0; i < POSE_N; i++) out[i] += (b[i] - a[i]) * t; return out; }

// Garbage-free every frame. A number computed here and passed to (or returned from) a function V8 does not
// inline is boxed: 16 bytes of garbage. V8 does not inline calls on rarely taken paths, so statePose (one
// hot function, every state a branch of it; attackPoseAt likewise) passes no computed numbers to helpers: blend weights and other
// helper inputs go through the scratch registers W, easings are written out in place (Math.min/max/sin are
// builtins V8 always lowers inline), and the helpers read the rest from the context.
const W = new Float64Array(2); // W[0] blend weight, W[1] hover height
const LIN = 0, SMOOTH = 1, OUT = 2, IN = 3, OUT3 = 4, RAW = 5, INOUT = 6;
/** out = a + (b - a) * ease(W[0]); the weight is clamped to 0..1 except for RAW. */
function blend(out, a, b, ease) {
  let t = W[0];
  if (ease !== RAW) t = t < 0 ? 0 : t > 1 ? 1 : t;
  if (ease === SMOOTH) t = t * t * (3 - 2 * t);
  else if (ease === OUT) { const u = 1 - t; t = 1 - u * u; }
  else if (ease === IN) t = t * t;
  else if (ease === OUT3) { const u = 1 - t; t = 1 - u * u * u; }
  else if (ease === INOUT) { const u = 1 - t; t = t < 0.5 ? 2 * t * t : 1 - 2 * u * u; }
  for (let i = 0; i < POSE_N; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}


// ---------------------------------------------------------------- base poses (1.8 m fighter, metres)
// Hand targets are body-space wrists for a standing-tall chest (P_HFOL = 1 carries them with the chest).

export const STANCE = pose({
  [P_HX]: -0.01, [P_HY]: -0.075, [P_HPITCH]: 0.07, [P_HYAW]: -0.5, [P_HROLL]: 0.02,
  [P_CPITCH]: 0.1, [P_CYAW]: -0.22, [P_CROLL]: 0.03, [P_NPITCH]: 0.08, [P_NYAW]: 0.6,
  [P_FLX]: 0.24, [P_FLY]: ANK, [P_FLZ]: -0.08, [P_FYL]: -0.15,
  [P_FRX]: -0.25, [P_FRY]: ANK, [P_FRZ]: 0.11, [P_FYR]: -0.95,
  [P_HLX]: 0.30, [P_HLY]: 1.44, [P_HLZ]: -0.05,
  [P_HRX]: 0.15, [P_HRY]: 1.47, [P_HRZ]: 0.13,
  [P_ELL]: 0.1, [P_ELR]: 0.15, [P_KNL]: 0.15, [P_KNR]: 0.25,
  [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
});

export const CROUCH = pose({
  [P_HX]: -0.04, [P_HY]: -0.40, [P_HPITCH]: 0.32, [P_HYAW]: -0.45, [P_HROLL]: 0.03,
  [P_CPITCH]: 0.2, [P_CYAW]: -0.15, [P_CROLL]: 0.03, [P_NPITCH]: -0.25, [P_NYAW]: 0.5,
  [P_FLX]: 0.27, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.2,
  [P_FRX]: -0.24, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.85,
  [P_HLX]: 0.32, [P_HLY]: 1.42, [P_HLZ]: -0.06,
  [P_HRX]: 0.18, [P_HRY]: 1.45, [P_HRZ]: 0.13,
  [P_ELL]: 0.15, [P_ELR]: 0.2, [P_KNL]: 0.55, [P_KNR]: 0.6,
  [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
});

export const GUARD = pose({
  [P_HX]: -0.04, [P_HY]: -0.11, [P_HPITCH]: 0.12, [P_HYAW]: -0.55, [P_HROLL]: 0.02,
  [P_CPITCH]: 0.22, [P_CYAW]: -0.18, [P_CROLL]: 0.02, [P_NPITCH]: 0.25, [P_NYAW]: 0.55,
  [P_FLX]: 0.26, [P_FLY]: ANK, [P_FLZ]: -0.08, [P_FYL]: -0.15,
  [P_FRX]: -0.27, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.95,
  [P_HLX]: 0.26, [P_HLY]: 1.58, [P_HLZ]: -0.03,
  [P_HRX]: 0.2, [P_HRY]: 1.55, [P_HRZ]: 0.1,
  [P_ELL]: 0.0, [P_ELR]: 0.0, [P_KNL]: 0.2, [P_KNR]: 0.3,
  [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_SHL]: 0.03, [P_SHR]: 0.03,
});

export const GUARD_LOW = pose({
  [P_HX]: -0.06, [P_HY]: -0.42, [P_HPITCH]: 0.36, [P_HYAW]: -0.5, [P_HROLL]: 0.02,
  [P_CPITCH]: 0.28, [P_CYAW]: -0.12, [P_NPITCH]: 0.05, [P_NYAW]: 0.5,
  [P_FLX]: 0.27, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.2,
  [P_FRX]: -0.25, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.85,
  [P_HLX]: 0.3, [P_HLY]: 1.5, [P_HLZ]: -0.02,
  [P_HRX]: 0.24, [P_HRY]: 1.46, [P_HRZ]: 0.1,
  [P_KNL]: 0.55, [P_KNR]: 0.6, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
});

// airborne (feet in pelvis space). The pelvis sits lower than standing so tucked knees and feet line up
// with the sim's air boxes (air hurtbox from 10 cm above the root, air attacks reach below it).
const AIR_DROP = -0.3;
export const AIR = pose({
  [P_HX]: 0, [P_HY]: AIR_DROP, [P_HPITCH]: 0.1, [P_HYAW]: -0.45,
  [P_CPITCH]: 0.12, [P_CYAW]: -0.2, [P_NPITCH]: 0.05, [P_NYAW]: 0.55,
  [P_FLX]: 0.22, [P_FLY]: 0.5, [P_FLZ]: -0.08, [P_FLP]: -0.4,
  [P_FRX]: -0.05, [P_FRY]: 0.36, [P_FRZ]: 0.1, [P_FRP]: -0.6,
  [P_HLX]: 0.3, [P_HLY]: 1.48, [P_HLZ]: -0.06,
  [P_HRX]: 0.12, [P_HRY]: 1.42, [P_HRZ]: 0.16,
  [P_KNL]: 0.2, [P_KNR]: 0.3, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_FLOC]: 1,
});
const AIR_RISE = pose({
  [P_HY]: 0.0, [P_HPITCH]: -0.05, [P_HYAW]: -0.4, [P_CPITCH]: -0.05, [P_CYAW]: -0.15, [P_NPITCH]: -0.05, [P_NYAW]: 0.5,
  [P_FLX]: 0.05, [P_FLY]: 0.12, [P_FLZ]: -0.08, [P_FLP]: -0.9,
  [P_FRX]: -0.1, [P_FRY]: 0.1, [P_FRZ]: 0.1, [P_FRP]: -0.9,
  [P_HLX]: 0.25, [P_HLY]: 1.7, [P_HLZ]: -0.12, [P_HRX]: 0.0, [P_HRY]: 1.62, [P_HRZ]: 0.2,
  [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_FLOC]: 1, [P_SQUASH]: 0.05,
});
const AIR_TUCK = pose({
  [P_HX]: 0, [P_HY]: -0.12, [P_HPITCH]: 0.12, [P_HYAW]: -0.45,
  [P_CPITCH]: 0.2, [P_CYAW]: -0.2, [P_NPITCH]: 0.0, [P_NYAW]: 0.55,
  [P_FLX]: 0.24, [P_FLY]: 0.58, [P_FLZ]: -0.09, [P_FLP]: -0.3,
  [P_FRX]: 0.0, [P_FRY]: 0.5, [P_FRZ]: 0.11, [P_FRP]: -0.5,
  [P_HLX]: 0.32, [P_HLY]: 1.42, [P_HLZ]: -0.08, [P_HRX]: 0.16, [P_HRY]: 1.38, [P_HRZ]: 0.18,
  [P_KNL]: 0.25, [P_KNR]: 0.35, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_FLOC]: 1,
});
const AIR_FALL = pose({
  [P_HY]: 0.0, [P_HPITCH]: 0.05, [P_HYAW]: -0.45, [P_CPITCH]: 0.18, [P_CYAW]: -0.2, [P_NPITCH]: 0.15, [P_NYAW]: 0.55,
  [P_FLX]: 0.2, [P_FLY]: 0.2, [P_FLZ]: -0.1, [P_FLP]: -0.3,
  [P_FRX]: -0.18, [P_FRY]: 0.16, [P_FRZ]: 0.12, [P_FRP]: -0.4,
  [P_HLX]: 0.35, [P_HLY]: 1.45, [P_HLZ]: -0.12, [P_HRX]: 0.05, [P_HRY]: 1.38, [P_HRZ]: 0.25,
  [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_FLOC]: 1,
});

const PREJUMP = pose({
  [P_HX]: -0.02, [P_HY]: -0.24, [P_HPITCH]: 0.25, [P_HYAW]: -0.45, [P_CPITCH]: 0.25, [P_CYAW]: -0.15, [P_NPITCH]: -0.1, [P_NYAW]: 0.5,
  [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.15, [P_FRX]: -0.2, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.8,
  [P_HLX]: 0.1, [P_HLY]: 1.1, [P_HLZ]: -0.2, [P_HRX]: -0.15, [P_HRY]: 1.1, [P_HRZ]: 0.25,
  [P_KNL]: 0.4, [P_KNR]: 0.45, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_SQUASH]: -0.06,
});
const LAND = pose({
  [P_HX]: 0.0, [P_HY]: -0.26, [P_HPITCH]: 0.3, [P_HYAW]: -0.45, [P_CPITCH]: 0.3, [P_CYAW]: -0.15, [P_NPITCH]: -0.15, [P_NYAW]: 0.5,
  [P_FLX]: 0.25, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.15, [P_FRX]: -0.24, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.85,
  [P_HLX]: 0.32, [P_HLY]: 1.3, [P_HLZ]: -0.15, [P_HRX]: 0.1, [P_HRY]: 1.25, [P_HRZ]: 0.25,
  [P_KNL]: 0.45, [P_KNR]: 0.5, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_SQUASH]: -0.08,
});

// running lean (feet come from the run cycle)
const DASH_F = pose({
  [P_HX]: 0.08, [P_HY]: -0.14, [P_HPITCH]: 0.34, [P_HYAW]: -0.35, [P_CPITCH]: 0.22, [P_CYAW]: -0.1, [P_NPITCH]: -0.2, [P_NYAW]: 0.4,
  [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.08, [P_FYL]: -0.05,
  [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.1, [P_FYR]: -0.5,
  [P_HLX]: 0.36, [P_HLY]: 1.36, [P_HLZ]: -0.06, [P_HRX]: 0.2, [P_HRY]: 1.4, [P_HRZ]: 0.14,
  [P_KNL]: 0.15, [P_KNR]: 0.2, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
});
const DASH_B = pose({
  [P_HX]: -0.06, [P_HY]: -0.05, [P_HPITCH]: -0.12, [P_HYAW]: -0.55, [P_CPITCH]: -0.05, [P_CYAW]: -0.25, [P_NPITCH]: 0.1, [P_NYAW]: 0.6,
  [P_FLX]: 0.14, [P_FLY]: ANK + 0.16, [P_FLZ]: -0.08, [P_FYL]: -0.2, [P_FLP]: -0.4,
  [P_FRX]: -0.16, [P_FRY]: ANK + 0.1, [P_FRZ]: 0.12, [P_FYR]: -0.95, [P_FRP]: -0.5,
  [P_HLX]: 0.32, [P_HLY]: 1.48, [P_HLZ]: -0.06, [P_HRX]: 0.14, [P_HRY]: 1.5, [P_HRZ]: 0.14,
  [P_KNL]: 0.2, [P_KNR]: 0.25, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
});
// flight: body nearly horizontal, legs trailing
const FLY_POSE = pose({
  [P_HX]: 0.05, [P_HY]: 0.02, [P_HPITCH]: 1.05, [P_HYAW]: -0.3, [P_CPITCH]: 0.25, [P_CYAW]: -0.05, [P_NPITCH]: -0.95, [P_NYAW]: 0.3,
  [P_FLX]: -0.05, [P_FLY]: 0.16, [P_FLZ]: -0.08, [P_FLP]: -1.0,
  [P_FRX]: -0.12, [P_FRY]: 0.24, [P_FRZ]: 0.1, [P_FRP]: -1.0,
  [P_HLX]: 0.62, [P_HLY]: 1.25, [P_HLZ]: -0.06, [P_HRX]: 0.0, [P_HRY]: 0.95, [P_HRZ]: 0.24,
  [P_KNL]: 0.1, [P_KNR]: 0.15, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 0, [P_FLOC]: 1,
});

// hit reels (strength scales the distance from the stance)
const HIT_HEAD = pose({
  [P_HX]: -0.1, [P_HY]: -0.1, [P_HPITCH]: -0.12, [P_HYAW]: -0.3, [P_HROLL]: 0.06,
  [P_CPITCH]: -0.4, [P_CYAW]: 0.25, [P_CROLL]: -0.1, [P_NPITCH]: -0.6, [P_NYAW]: 0.2,
  [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.09, [P_FYL]: -0.15, [P_FLP]: 0.2,
  [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.95,
  [P_HLX]: 0.18, [P_HLY]: 1.25, [P_HLZ]: -0.32, [P_HRX]: -0.1, [P_HRY]: 1.2, [P_HRZ]: 0.34,
  [P_ELL]: 0.6, [P_ELR]: 0.6, [P_KNL]: 0.3, [P_KNR]: 0.35, [P_FISTL]: 0.3, [P_FISTR]: 0.3, [P_HFOL]: 1, [P_SQUASH]: -0.04,
});
// the head knocked the other way (alternates with HIT_HEAD on consecutive hits)
const HIT_HEAD2 = pose({
  [P_HX]: -0.08, [P_HY]: -0.12, [P_HPITCH]: -0.05, [P_HYAW]: -0.85, [P_HROLL]: -0.04,
  [P_CPITCH]: -0.25, [P_CYAW]: -0.55, [P_CROLL]: 0.12, [P_NPITCH]: -0.35, [P_NYAW]: 1.25,
  [P_FLX]: 0.22, [P_FLY]: ANK, [P_FLZ]: -0.09, [P_FYL]: -0.2,
  [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -1.0,
  [P_HLX]: 0.24, [P_HLY]: 1.3, [P_HLZ]: -0.4, [P_HRX]: 0.0, [P_HRY]: 1.15, [P_HRZ]: 0.36,
  [P_ELL]: 0.7, [P_ELR]: 0.5, [P_KNL]: 0.3, [P_KNR]: 0.35, [P_FISTL]: 0.3, [P_FISTR]: 0.4, [P_HFOL]: 1, [P_SQUASH]: -0.03,
});
const HIT_GUT = pose({
  [P_HX]: -0.12, [P_HY]: -0.16, [P_HPITCH]: 0.25, [P_HYAW]: -0.45, [P_HROLL]: 0.0,
  [P_CPITCH]: 0.6, [P_CYAW]: -0.1, [P_NPITCH]: 0.35, [P_NYAW]: 0.4,
  [P_FLX]: 0.18, [P_FLY]: ANK, [P_FLZ]: -0.09, [P_FYL]: -0.15,
  [P_FRX]: -0.32, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.95,
  [P_HLX]: 0.26, [P_HLY]: 1.05, [P_HLZ]: -0.06, [P_HRX]: 0.22, [P_HRY]: 1.0, [P_HRZ]: 0.08,
  [P_ELL]: 0.3, [P_ELR]: 0.3, [P_KNL]: 0.4, [P_KNR]: 0.45, [P_FISTL]: 0.4, [P_FISTR]: 0.4, [P_HFOL]: 1, [P_SQUASH]: -0.07,
});
const HIT_LOW = pose({
  [P_HX]: -0.06, [P_HY]: -0.18, [P_HPITCH]: 0.2, [P_HYAW]: -0.35, [P_HROLL]: -0.1,
  [P_CPITCH]: 0.25, [P_CYAW]: -0.1, [P_CROLL]: 0.12, [P_NPITCH]: 0.2, [P_NYAW]: 0.45,
  [P_FLX]: 0.12, [P_FLY]: ANK + 0.04, [P_FLZ]: -0.09, [P_FYL]: -0.15, [P_FLP]: -0.3,
  [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.95,
  [P_HLX]: 0.3, [P_HLY]: 1.3, [P_HLZ]: -0.2, [P_HRX]: 0.0, [P_HRY]: 1.28, [P_HRZ]: 0.3,
  [P_ELL]: 0.5, [P_ELR]: 0.5, [P_KNL]: 0.7, [P_KNR]: 0.3, [P_FISTL]: 0.5, [P_FISTR]: 0.5, [P_HFOL]: 1,
});
const HIT_CROUCH = pose({
  [P_HX]: -0.1, [P_HY]: -0.44, [P_HPITCH]: 0.15, [P_HYAW]: -0.35, [P_HROLL]: 0.05,
  [P_CPITCH]: -0.1, [P_CYAW]: 0.15, [P_NPITCH]: -0.45, [P_NYAW]: 0.3,
  [P_FLX]: 0.25, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.2, [P_FRX]: -0.26, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.85,
  [P_HLX]: 0.16, [P_HLY]: 1.3, [P_HLZ]: -0.3, [P_HRX]: -0.08, [P_HRY]: 1.25, [P_HRZ]: 0.32,
  [P_ELL]: 0.6, [P_ELR]: 0.6, [P_KNL]: 0.6, [P_KNR]: 0.65, [P_FISTL]: 0.3, [P_FISTR]: 0.3, [P_HFOL]: 1,
});
const HIT_AIR = pose({
  [P_HX]: 0, [P_HY]: 0.0, [P_HPITCH]: -0.55, [P_HYAW]: -0.3, [P_HROLL]: 0.1,
  [P_CPITCH]: -0.35, [P_CYAW]: 0.2, [P_CROLL]: -0.1, [P_NPITCH]: -0.5, [P_NYAW]: 0.2,
  [P_FLX]: 0.35, [P_FLY]: 0.25, [P_FLZ]: -0.12, [P_FLP]: -0.6,
  [P_FRX]: 0.25, [P_FRY]: 0.12, [P_FRZ]: 0.14, [P_FRP]: -0.7,
  [P_HLX]: 0.0, [P_HLY]: 1.62, [P_HLZ]: -0.4, [P_HRX]: -0.25, [P_HRY]: 1.5, [P_HRZ]: 0.4,
  [P_ELL]: 0.8, [P_ELR]: 0.8, [P_KNL]: 0.4, [P_KNR]: 0.4, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 1, [P_FLOC]: 1,
});
// falling flat on the back, limbs up (end of a launch, bounce)
const FALL_FLAT = pose({
  [P_HX]: 0, [P_HY]: -0.25, [P_HPITCH]: -1.35, [P_HYAW]: -0.25, [P_HROLL]: 0.05,
  [P_CPITCH]: -0.1, [P_CYAW]: 0.1, [P_NPITCH]: 0.35, [P_NYAW]: 0.3,
  [P_FLX]: 0.3, [P_FLY]: 0.45, [P_FLZ]: -0.14, [P_FLP]: -0.4,
  [P_FRX]: 0.15, [P_FRY]: 0.35, [P_FRZ]: 0.16, [P_FRP]: -0.6,
  [P_HLX]: 0.1, [P_HLY]: 1.55, [P_HLZ]: -0.45, [P_HRX]: -0.1, [P_HRY]: 1.5, [P_HRZ]: 0.45,
  [P_ELL]: 0.8, [P_ELR]: 0.8, [P_KNL]: 0.4, [P_KNR]: 0.5, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 1, [P_FLOC]: 1,
});
const WALLSPLAT = pose({
  [P_HX]: -0.06, [P_HY]: -0.04, [P_HPITCH]: -0.18, [P_HYAW]: -0.15, [P_CPITCH]: -0.3, [P_CYAW]: 0.0, [P_NPITCH]: -0.5, [P_NYAW]: 0.1,
  [P_FLX]: 0.16, [P_FLY]: 0.25, [P_FLZ]: -0.14, [P_FLP]: -0.5, [P_FRX]: 0.06, [P_FRY]: 0.18, [P_FRZ]: 0.14, [P_FRP]: -0.5,
  [P_HLX]: -0.12, [P_HLY]: 1.62, [P_HLZ]: -0.55, [P_HRX]: -0.12, [P_HRY]: 1.58, [P_HRZ]: 0.55,
  [P_ELL]: 1, [P_ELR]: 1, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 1, [P_FLOC]: 1, [P_SQUASH]: -0.08,
});
// lying on the back, head toward -x
const LYING = pose({
  [P_HX]: -0.1, [P_HY]: -0.74, [P_HPITCH]: -1.5, [P_HYAW]: -0.15, [P_HROLL]: 0.05,
  [P_CPITCH]: -0.05, [P_CYAW]: 0.05, [P_NPITCH]: 0.25, [P_NYAW]: 0.3,
  [P_FLX]: 0.62, [P_FLY]: 0.06, [P_FLZ]: -0.14, [P_FLP]: 0.9, [P_FYL]: 0.2,
  [P_FRX]: 0.5, [P_FRY]: 0.1, [P_FRZ]: 0.16, [P_FRP]: 0.8, [P_FYR]: -0.3,
  [P_HLX]: -0.72, [P_HLY]: 0.06, [P_HLZ]: -0.38, [P_HRX]: -0.45, [P_HRY]: 0.06, [P_HRZ]: 0.42,
  [P_ELL]: 0.8, [P_ELR]: 0.8, [P_KNL]: 0.3, [P_KNR]: 0.5, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 0,
});
// knocked out: limp, arms flung wide, head rolled to the camera
const LYING_KO = pose({
  [P_HX]: -0.1, [P_HY]: -0.76, [P_HPITCH]: -1.52, [P_HYAW]: -0.1, [P_HROLL]: 0.08,
  [P_CPITCH]: -0.02, [P_CYAW]: 0.08, [P_NPITCH]: 0.45, [P_NYAW]: 1.0,
  [P_FLX]: 0.7, [P_FLY]: 0.06, [P_FLZ]: -0.22, [P_FLP]: 1.0, [P_FYL]: 0.4,
  [P_FRX]: 0.62, [P_FRY]: 0.06, [P_FRZ]: 0.24, [P_FRP]: 1.0, [P_FYR]: -0.6,
  [P_HLX]: -0.55, [P_HLY]: 0.05, [P_HLZ]: -0.65, [P_HRX]: -0.35, [P_HRY]: 0.05, [P_HRZ]: 0.62,
  [P_ELL]: 1, [P_ELR]: 1, [P_KNL]: 0.6, [P_KNR]: 0.4, [P_FISTL]: 0.0, [P_FISTR]: 0.1, [P_HFOL]: 0,
});
// face down (after a crumple), head toward +x
const PRONE = pose({
  [P_HX]: 0.15, [P_HY]: -0.76, [P_HPITCH]: 1.5, [P_HYAW]: -0.2, [P_HROLL]: -0.05,
  [P_CPITCH]: 0.05, [P_CYAW]: 0.0, [P_NPITCH]: -0.5, [P_NYAW]: 0.7,
  [P_FLX]: -0.52, [P_FLY]: 0.07, [P_FLZ]: -0.14, [P_FLP]: -1.2, [P_FYL]: 0.1,
  [P_FRX]: -0.6, [P_FRY]: 0.09, [P_FRZ]: 0.16, [P_FRP]: -1.2, [P_FYR]: -0.2,
  [P_HLX]: 0.55, [P_HLY]: 0.05, [P_HLZ]: -0.32, [P_HRX]: 0.35, [P_HRY]: 0.05, [P_HRZ]: 0.38,
  [P_ELL]: 0.8, [P_ELR]: 0.8, [P_KNL]: 0.2, [P_KNR]: 0.3, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 0,
});
const PUSHUP = pose({
  [P_HX]: 0.05, [P_HY]: -0.55, [P_HPITCH]: 0.9, [P_HYAW]: -0.3, [P_CPITCH]: 0.2, [P_CYAW]: -0.05, [P_NPITCH]: -0.6, [P_NYAW]: 0.5,
  [P_FLX]: -0.3, [P_FLY]: 0.07, [P_FLZ]: -0.12, [P_FLP]: -1.0, [P_FRX]: -0.45, [P_FRY]: 0.08, [P_FRZ]: 0.15, [P_FRP]: -1.1,
  [P_HLX]: 0.42, [P_HLY]: 0.06, [P_HLZ]: -0.22, [P_HRX]: 0.38, [P_HRY]: 0.06, [P_HRZ]: 0.24,
  [P_ELL]: 0.4, [P_ELR]: 0.4, [P_KNL]: 0.3, [P_KNR]: 0.3, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 0,
});
const SITUP = pose({
  [P_HX]: -0.15, [P_HY]: -0.68, [P_HPITCH]: -0.5, [P_HYAW]: -0.3, [P_CPITCH]: 0.5, [P_CYAW]: -0.1, [P_NPITCH]: 0.1, [P_NYAW]: 0.4,
  [P_FLX]: 0.35, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FLP]: 0.2, [P_FRX]: 0.25, [P_FRY]: ANK, [P_FRZ]: 0.16, [P_FYR]: -0.5,
  [P_HLX]: -0.35, [P_HLY]: 0.06, [P_HLZ]: -0.3, [P_HRX]: -0.3, [P_HRY]: 0.06, [P_HRZ]: 0.32,
  [P_KNL]: 0.5, [P_KNR]: 0.6, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 0,
});
// kip-up: on the shoulders, knees pulled over the chest, hands by the ears
const KIPUP = pose({
  [P_HX]: -0.2, [P_HY]: -0.66, [P_HPITCH]: -2.3, [P_HYAW]: -0.2, [P_CPITCH]: 0.35, [P_CYAW]: 0.0, [P_NPITCH]: 0.5, [P_NYAW]: 0.3,
  [P_FLX]: 0.1, [P_FLY]: 0.55, [P_FLZ]: -0.1, [P_FLP]: -0.6, [P_FRX]: 0.05, [P_FRY]: 0.6, [P_FRZ]: 0.12, [P_FRP]: -0.6,
  [P_HLX]: -0.55, [P_HLY]: 0.08, [P_HLZ]: -0.2, [P_HRX]: -0.55, [P_HRY]: 0.08, [P_HRZ]: 0.2,
  [P_ELL]: 0.5, [P_ELR]: 0.5, [P_KNL]: 0.2, [P_KNR]: 0.2, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 0, [P_FLOC]: 1,
});
const KNEEL = pose({
  [P_HX]: -0.05, [P_HY]: -0.42, [P_HPITCH]: 0.1, [P_HYAW]: -0.35, [P_CPITCH]: 0.45, [P_CYAW]: -0.1, [P_NPITCH]: 0.5, [P_NYAW]: 0.3,
  [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.1,
  [P_FRX]: -0.42, [P_FRY]: 0.07, [P_FRZ]: 0.12, [P_FRP]: -1.2, [P_FYR]: -0.3,
  [P_HLX]: 0.34, [P_HLY]: 0.58, [P_HLZ]: -0.1, [P_HRX]: 0.26, [P_HRY]: 0.66, [P_HRZ]: 0.08,
  [P_KNL]: 0.3, [P_KNR]: 0.1, [P_FISTL]: 0.3, [P_FISTR]: 0.5, [P_HFOL]: 0,
});
// both knees buckling (KO from standing, crumple)
const KNEES = pose({
  [P_HX]: -0.02, [P_HY]: -0.5, [P_HPITCH]: 0.05, [P_HYAW]: -0.4, [P_CPITCH]: 0.55, [P_CYAW]: -0.1, [P_NPITCH]: 0.6, [P_NYAW]: 0.4,
  [P_FLX]: -0.18, [P_FLY]: 0.07, [P_FLZ]: -0.12, [P_FLP]: -1.2, [P_FRX]: -0.28, [P_FRY]: 0.07, [P_FRZ]: 0.14, [P_FRP]: -1.2,
  [P_HLX]: 0.14, [P_HLY]: 0.52, [P_HLZ]: -0.22, [P_HRX]: 0.1, [P_HRY]: 0.5, [P_HRZ]: 0.24,
  [P_ELL]: 0.4, [P_ELR]: 0.4, [P_KNL]: 0.3, [P_KNR]: 0.3, [P_FISTL]: 0.1, [P_FISTR]: 0.1, [P_HFOL]: 0,
});
// hands on knees, catching breath (lose)
const WINDED = pose({
  [P_HX]: -0.04, [P_HY]: -0.16, [P_HPITCH]: 0.35, [P_HYAW]: -0.5, [P_CPITCH]: 0.6, [P_CYAW]: -0.1, [P_NPITCH]: 0.1, [P_NYAW]: 0.5,
  [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.2, [P_FRY]: ANK, [P_FRZ]: 0.14, [P_FYR]: -0.8,
  [P_HLX]: 0.3, [P_HLY]: 0.6, [P_HLZ]: -0.14, [P_HRX]: 0.2, [P_HRY]: 0.62, [P_HRZ]: 0.16,
  [P_ELL]: 0.5, [P_ELR]: 0.5, [P_KNL]: 0.4, [P_KNR]: 0.45, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 0,
});
const BREAK = pose({
  [P_HX]: 0.0, [P_HY]: -0.18, [P_HPITCH]: 0.05, [P_HYAW]: -0.3, [P_CPITCH]: -0.3, [P_CYAW]: 0.0, [P_NPITCH]: -0.35, [P_NYAW]: 0.3,
  [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.16, [P_FYL]: -0.3, [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.16, [P_FYR]: -0.8,
  [P_HLX]: 0.1, [P_HLY]: 1.0, [P_HLZ]: -0.6, [P_HRX]: -0.1, [P_HRY]: 1.0, [P_HRZ]: 0.6,
  [P_ELL]: 1, [P_ELR]: 1, [P_KNL]: 0.6, [P_KNR]: 0.6, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_GLOW]: 1, [P_SQUASH]: 0.06,
});
const VOW = pose({
  [P_HX]: 0.02, [P_HY]: -0.12, [P_HPITCH]: 0.1, [P_HYAW]: -0.55, [P_CPITCH]: 0.05, [P_CYAW]: -0.2, [P_NPITCH]: 0.1, [P_NYAW]: 0.6,
  [P_FLX]: 0.28, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.15, [P_FRX]: -0.28, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.9,
  [P_HLX]: 0.32, [P_HLY]: 1.3, [P_HLZ]: -0.02, [P_HRX]: 0.12, [P_HRY]: 1.22, [P_HRZ]: 0.18,
  [P_KNL]: 0.3, [P_KNR]: 0.35, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_GLOW]: 0.8,
});
const STAGGER = pose({
  [P_HX]: 0.12, [P_HY]: -0.16, [P_HPITCH]: 0.4, [P_HYAW]: -0.35, [P_HROLL]: -0.08, [P_CPITCH]: 0.35, [P_CYAW]: 0.1, [P_NPITCH]: -0.1, [P_NYAW]: 0.4,
  [P_FLX]: 0.4, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: 0.0, [P_FRX]: -0.3, [P_FRY]: ANK + 0.03, [P_FRZ]: 0.12, [P_FYR]: -0.7, [P_FRP]: -0.5,
  [P_HLX]: 0.5, [P_HLY]: 1.2, [P_HLZ]: -0.25, [P_HRX]: 0.0, [P_HRY]: 1.5, [P_HRZ]: 0.4,
  [P_ELL]: 0.6, [P_ELR]: 0.8, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 1,
});
const GRAB = pose({
  [P_HX]: 0.08, [P_HY]: -0.12, [P_HPITCH]: 0.25, [P_HYAW]: -0.25, [P_CPITCH]: 0.2, [P_CYAW]: 0.05, [P_NPITCH]: 0.0, [P_NYAW]: 0.3,
  [P_FLX]: 0.34, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.1, [P_FRX]: -0.26, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.85,
  [P_HLX]: 0.56, [P_HLY]: 1.32, [P_HLZ]: -0.12, [P_HRX]: 0.54, [P_HRY]: 1.28, [P_HRZ]: 0.12,
  [P_ELL]: 0.5, [P_ELR]: 0.5, [P_KNL]: 0.3, [P_KNR]: 0.3, [P_FISTL]: 0.4, [P_FISTR]: 0.4, [P_HFOL]: 0,
});
// lifting the victim: knees bent, arms up, back arched
const LIFT_HOLD = pose({
  [P_HX]: 0.02, [P_HY]: -0.2, [P_HPITCH]: 0.05, [P_HYAW]: -0.35, [P_CPITCH]: -0.2, [P_CYAW]: 0.0, [P_NPITCH]: -0.3, [P_NYAW]: 0.35,
  [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.13, [P_FYL]: -0.15, [P_FRX]: -0.28, [P_FRY]: ANK, [P_FRZ]: 0.14, [P_FYR]: -0.8,
  [P_HLX]: 0.32, [P_HLY]: 1.78, [P_HLZ]: -0.14, [P_HRX]: 0.3, [P_HRY]: 1.75, [P_HRZ]: 0.14,
  [P_ELL]: 0.5, [P_ELR]: 0.5, [P_KNL]: 0.45, [P_KNR]: 0.45, [P_FISTL]: 0.5, [P_FISTR]: 0.5, [P_HFOL]: 0,
});
const HURL = pose({
  [P_HX]: 0.12, [P_HY]: -0.18, [P_HPITCH]: 0.45, [P_HYAW]: 0.4, [P_CPITCH]: 0.3, [P_CYAW]: 0.5, [P_NPITCH]: 0.1, [P_NYAW]: -0.2,
  [P_FLX]: 0.38, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: 0.1, [P_FRX]: -0.34, [P_FRY]: ANK + 0.03, [P_FRZ]: 0.12, [P_FYR]: -0.5, [P_FRP]: -0.5,
  [P_HLX]: 0.62, [P_HLY]: 1.0, [P_HLZ]: 0.1, [P_HRX]: 0.6, [P_HRY]: 0.95, [P_HRZ]: 0.3,
  [P_ELL]: 0.3, [P_ELR]: 0.3, [P_FISTL]: 0.4, [P_FISTR]: 0.4, [P_HFOL]: 0,
});
// held up by the thrower: back arched, legs dangling
const HELD = pose({
  [P_HX]: 0, [P_HY]: 0.02, [P_HPITCH]: -0.4, [P_HYAW]: -0.2, [P_CPITCH]: -0.45, [P_CYAW]: 0.2, [P_NPITCH]: -0.5, [P_NYAW]: 0.2,
  [P_FLX]: 0.15, [P_FLY]: 0.06, [P_FLZ]: -0.12, [P_FLP]: -0.8, [P_FRX]: -0.05, [P_FRY]: 0.1, [P_FRZ]: 0.14, [P_FRP]: -0.8,
  [P_HLX]: 0.25, [P_HLY]: 1.45, [P_HLZ]: -0.35, [P_HRX]: 0.05, [P_HRY]: 1.55, [P_HRZ]: 0.38,
  [P_ELL]: 0.7, [P_ELR]: 0.7, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 1, [P_FLOC]: 1,
});
const TECH = pose({
  [P_HX]: -0.08, [P_HY]: -0.12, [P_HPITCH]: -0.05, [P_HYAW]: -0.35, [P_CPITCH]: -0.05, [P_CYAW]: 0.0, [P_NPITCH]: 0.0, [P_NYAW]: 0.4,
  [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FRX]: -0.34, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.9,
  [P_HLX]: 0.5, [P_HLY]: 1.38, [P_HLZ]: -0.1, [P_HRX]: 0.46, [P_HRY]: 1.34, [P_HRZ]: 0.14,
  [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 1,
});
// perfect guard deflection: lead forearm swept out, body turned through
const PARRY = pose({
  [P_HX]: -0.02, [P_HY]: -0.1, [P_HPITCH]: 0.08, [P_HYAW]: -0.75, [P_CPITCH]: 0.05, [P_CYAW]: -0.45, [P_NPITCH]: 0.1, [P_NYAW]: 1.0,
  [P_FLX]: 0.26, [P_FLY]: ANK, [P_FLZ]: -0.08, [P_FYL]: -0.2, [P_FRX]: -0.27, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -1.0,
  [P_HLX]: 0.42, [P_HLY]: 1.62, [P_HLZ]: -0.32, [P_HRX]: 0.18, [P_HRY]: 1.35, [P_HRZ]: 0.14,
  [P_ELL]: 0.6, [P_ELR]: 0.2, [P_FISTL]: 0, [P_FISTR]: 1, [P_HFOL]: 1, [P_GLOW]: 0.6,
});

// ---------------------------------------------------------------- signature poses (intro, win, lose)
// Every fighter picks these by name in data/anims/<id>.json (poses.intro / win / lose).

const SIG = {
  armsCrossed: pose({
    [P_HX]: 0.0, [P_HY]: -0.02, [P_HPITCH]: 0.0, [P_HYAW]: -0.75, [P_CPITCH]: -0.06, [P_CYAW]: -0.3, [P_NPITCH]: -0.05, [P_NYAW]: 0.8,
    [P_FLX]: 0.16, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.16, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.8,
    [P_HLX]: 0.2, [P_HLY]: 1.36, [P_HLZ]: 0.16, [P_HRX]: 0.24, [P_HRY]: 1.32, [P_HRZ]: -0.14,
    [P_ELL]: 0.6, [P_ELR]: 0.6, [P_FISTL]: 0.6, [P_FISTR]: 0.6, [P_HFOL]: 1,
  }),
  fistRaised: pose({
    [P_HX]: 0.0, [P_HY]: -0.04, [P_HPITCH]: -0.04, [P_HYAW]: -0.7, [P_CPITCH]: -0.12, [P_CYAW]: -0.3, [P_CROLL]: -0.08, [P_NPITCH]: -0.25, [P_NYAW]: 0.75,
    [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.2, [P_FRY]: ANK, [P_FRZ]: 0.14, [P_FYR]: -0.9,
    [P_HLX]: 0.12, [P_HLY]: 1.0, [P_HLZ]: -0.22, [P_HRX]: 0.06, [P_HRY]: 2.12, [P_HRZ]: 0.12,
    [P_ELL]: 0.3, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_GLOW]: 0.5,
  }),
  handsOnHips: pose({
    [P_HX]: 0.0, [P_HY]: -0.02, [P_HPITCH]: -0.02, [P_HYAW]: -0.9, [P_CPITCH]: -0.14, [P_CYAW]: -0.25, [P_NPITCH]: -0.12, [P_NYAW]: 0.95,
    [P_FLX]: 0.14, [P_FLY]: ANK, [P_FLZ]: -0.16, [P_FYL]: -0.6, [P_FRX]: -0.14, [P_FRY]: ANK, [P_FRZ]: 0.17, [P_FYR]: -1.1,
    [P_HLX]: 0.0, [P_HLY]: 1.02, [P_HLZ]: -0.24, [P_HRX]: 0.0, [P_HRY]: 1.02, [P_HRZ]: 0.24,
    [P_ELL]: 1, [P_ELR]: 1, [P_FISTL]: 0.6, [P_FISTR]: 0.6, [P_HFOL]: 1,
  }),
  watchful: pose({
    [P_HX]: -0.02, [P_HY]: -0.03, [P_HPITCH]: 0.04, [P_HYAW]: -0.62, [P_CPITCH]: 0.16, [P_CYAW]: -0.2, [P_NPITCH]: 0.3, [P_NYAW]: 0.75,
    [P_FLX]: 0.14, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.2, [P_FRX]: -0.16, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.9,
    [P_HLX]: 0.14, [P_HLY]: 1.08, [P_HLZ]: -0.06, [P_HRX]: -0.04, [P_HRY]: 0.9, [P_HRZ]: 0.24,
    [P_ELL]: 0.3, [P_ELR]: 0.1, [P_FISTL]: 0.8, [P_FISTR]: 0.6, [P_HFOL]: 1,
  }),
  crouchWatch: pose({
    [P_HX]: 0.02, [P_HY]: -0.5, [P_HPITCH]: 0.45, [P_HYAW]: -0.4, [P_CPITCH]: 0.35, [P_CYAW]: -0.1, [P_NPITCH]: -0.45, [P_NYAW]: 0.45,
    [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.1, [P_FRX]: -0.36, [P_FRY]: 0.07, [P_FRZ]: 0.13, [P_FRP]: -1.2, [P_FYR]: -0.3,
    [P_HLX]: 0.45, [P_HLY]: 0.08, [P_HLZ]: -0.14, [P_HRX]: 0.12, [P_HRY]: 0.8, [P_HRZ]: 0.22,
    [P_KNL]: 0.4, [P_KNR]: 0.2, [P_FISTL]: 0.2, [P_FISTR]: 0.7, [P_HFOL]: 0,
  }),
  heroLanding: pose({
    [P_HX]: 0.04, [P_HY]: -0.5, [P_HPITCH]: 0.5, [P_HYAW]: -0.45, [P_CPITCH]: 0.4, [P_CYAW]: -0.15, [P_NPITCH]: -0.5, [P_NYAW]: 0.5,
    [P_FLX]: 0.32, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.1, [P_FRX]: -0.4, [P_FRY]: 0.07, [P_FRZ]: 0.14, [P_FRP]: -1.2, [P_FYR]: -0.3,
    [P_HLX]: -0.3, [P_HLY]: 0.9, [P_HLZ]: -0.5, [P_HRX]: 0.28, [P_HRY]: 0.08, [P_HRZ]: 0.14,
    [P_KNL]: 0.35, [P_KNR]: 0.25, [P_FISTL]: 0.3, [P_FISTR]: 1, [P_HFOL]: 0,
  }),
  roar: pose({
    [P_HX]: -0.02, [P_HY]: -0.2, [P_HPITCH]: -0.04, [P_HYAW]: -0.85, [P_CPITCH]: -0.35, [P_CYAW]: -0.2, [P_NPITCH]: -0.5, [P_NYAW]: 0.9,
    [P_FLX]: 0.28, [P_FLY]: ANK, [P_FLZ]: -0.2, [P_FYL]: -0.5, [P_FRX]: -0.26, [P_FRY]: ANK, [P_FRZ]: 0.22, [P_FYR]: -1.1,
    [P_HLX]: 0.12, [P_HLY]: 1.12, [P_HLZ]: -0.68, [P_HRX]: 0.06, [P_HRY]: 1.08, [P_HRZ]: 0.68,
    [P_ELL]: 0.9, [P_ELR]: 0.9, [P_KNL]: 0.6, [P_KNR]: 0.6, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_SQUASH]: 0.05,
  }),
  flex: pose({
    [P_HX]: 0.0, [P_HY]: -0.08, [P_HPITCH]: 0.0, [P_HYAW]: -0.95, [P_CPITCH]: -0.12, [P_CYAW]: -0.3, [P_NPITCH]: -0.15, [P_NYAW]: 1.0,
    [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.18, [P_FYL]: -0.6, [P_FRX]: -0.18, [P_FRY]: ANK, [P_FRZ]: 0.18, [P_FYR]: -1.1,
    [P_HLX]: 0.08, [P_HLY]: 1.7, [P_HLZ]: -0.42, [P_HRX]: 0.08, [P_HRY]: 1.7, [P_HRZ]: 0.42,
    [P_ELL]: 1, [P_ELR]: 1, [P_ELUP]: 0.6, [P_KNL]: 0.35, [P_KNR]: 0.35, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
  }),
  stickReady: pose({
    [P_HX]: 0.04, [P_HY]: -0.3, [P_HPITCH]: 0.3, [P_HYAW]: -0.4, [P_CPITCH]: 0.35, [P_CYAW]: -0.1, [P_NPITCH]: -0.2, [P_NYAW]: 0.45,
    [P_FLX]: 0.34, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.1, [P_FRX]: -0.32, [P_FRY]: ANK, [P_FRZ]: 0.14, [P_FYR]: -0.8, [P_FRP]: -0.3,
    [P_HLX]: 0.48, [P_HLY]: 1.05, [P_HLZ]: -0.16, [P_HRX]: -0.22, [P_HRY]: 1.62, [P_HRZ]: 0.28,
    [P_ELL]: 0.3, [P_ELR]: 0.6, [P_KNL]: 0.5, [P_KNR]: 0.5, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
  }),
  victoryV: pose({
    [P_HX]: 0.0, [P_HY]: -0.02, [P_HPITCH]: -0.05, [P_HYAW]: -0.9, [P_CPITCH]: -0.2, [P_CYAW]: -0.25, [P_NPITCH]: -0.3, [P_NYAW]: 0.9,
    [P_FLX]: 0.08, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.4, [P_FRX]: -0.08, [P_FRY]: ANK, [P_FRZ]: 0.11, [P_FYR]: -1.0,
    [P_HLX]: 0.15, [P_HLY]: 2.0, [P_HLZ]: -0.42, [P_HRX]: 0.1, [P_HRY]: 2.0, [P_HRZ]: 0.42,
    [P_ELL]: 0.3, [P_ELR]: 0.3, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 1,
  }),
  runnerSet: pose({
    [P_HX]: 0.08, [P_HY]: -0.52, [P_HPITCH]: 0.75, [P_HYAW]: -0.35, [P_CPITCH]: 0.35, [P_CYAW]: -0.05, [P_NPITCH]: -0.75, [P_NYAW]: 0.4,
    [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: 0.0, [P_FRX]: -0.42, [P_FRY]: 0.07, [P_FRZ]: 0.12, [P_FRP]: -1.2, [P_FYR]: -0.2,
    [P_HLX]: 0.36, [P_HLY]: 0.08, [P_HLZ]: -0.18, [P_HRX]: 0.34, [P_HRY]: 0.08, [P_HRZ]: 0.18,
    [P_KNL]: 0.2, [P_KNR]: 0.1, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 0,
  }),
  casual: pose({
    [P_HX]: -0.05, [P_HY]: -0.04, [P_HPITCH]: 0.0, [P_HYAW]: -0.8, [P_HROLL]: 0.07, [P_CPITCH]: -0.04, [P_CYAW]: -0.2, [P_CROLL]: -0.06, [P_NPITCH]: 0.05, [P_NYAW]: 0.9,
    [P_FLX]: 0.22, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.2, [P_FRX]: -0.1, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -1.1,
    [P_HLX]: 0.0, [P_HLY]: 1.02, [P_HLZ]: -0.25, [P_HRX]: -0.02, [P_HRY]: 0.86, [P_HRZ]: 0.25,
    [P_ELL]: 1, [P_ELR]: 0.2, [P_FISTL]: 0.6, [P_FISTR]: 0.3, [P_HFOL]: 1,
  }),
  hoverArms: pose({
    [P_HX]: 0.0, [P_HY]: 0.0, [P_HPITCH]: -0.02, [P_HYAW]: -0.85, [P_CPITCH]: -0.12, [P_CYAW]: -0.25, [P_NPITCH]: -0.1, [P_NYAW]: 0.9,
    [P_FLX]: 0.06, [P_FLY]: ANK + 0.02, [P_FLZ]: -0.08, [P_FLP]: -0.7, [P_FYL]: -0.4, [P_FRX]: -0.06, [P_FRY]: ANK + 0.06, [P_FRZ]: 0.09, [P_FRP]: -0.8, [P_FYR]: -0.9,
    [P_HLX]: 0.1, [P_HLY]: 1.02, [P_HLZ]: -0.48, [P_HRX]: 0.08, [P_HRY]: 1.0, [P_HRZ]: 0.48,
    [P_ELL]: 0.5, [P_ELR]: 0.5, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 1, [P_GLOW]: 0.3,
  }),
  meditate: pose({
    [P_HX]: 0.0, [P_HY]: -0.05, [P_HPITCH]: 0.0, [P_HYAW]: -0.9, [P_CPITCH]: -0.04, [P_CYAW]: -0.3, [P_NPITCH]: 0.1, [P_NYAW]: 0.9,
    [P_FLX]: 0.2, [P_FLY]: 0.72, [P_FLZ]: 0.1, [P_FLP]: -0.3, [P_FYL]: 1.2,
    [P_FRX]: 0.18, [P_FRY]: 0.7, [P_FRZ]: -0.08, [P_FRP]: -0.3, [P_FYR]: -1.2,
    [P_HLX]: 0.3, [P_HLY]: 1.02, [P_HLZ]: -0.26, [P_HRX]: 0.3, [P_HRY]: 1.02, [P_HRZ]: 0.26,
    [P_ELL]: 0.6, [P_ELR]: 0.6, [P_KNL]: 1, [P_KNR]: 1, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 1, [P_FLOC]: 1, [P_GLOW]: 0.5,
  }),
  shrug: pose({
    [P_HX]: -0.02, [P_HY]: -0.04, [P_HPITCH]: 0.0, [P_HYAW]: -0.85, [P_HROLL]: -0.05, [P_CPITCH]: -0.06, [P_CYAW]: -0.25, [P_CROLL]: 0.08, [P_NPITCH]: 0.05, [P_NYAW]: 0.95,
    [P_FLX]: 0.18, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.14, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -1.0,
    [P_HLX]: 0.18, [P_HLY]: 1.32, [P_HLZ]: -0.48, [P_HRX]: 0.18, [P_HRY]: 1.32, [P_HRZ]: 0.48,
    [P_ELL]: 0.4, [P_ELR]: 0.4, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 1,
  }),
  bow: pose({
    [P_HX]: -0.06, [P_HY]: -0.08, [P_HPITCH]: 0.3, [P_HYAW]: -0.7, [P_CPITCH]: 0.8, [P_CYAW]: -0.15, [P_NPITCH]: 0.35, [P_NYAW]: 0.6,
    [P_FLX]: 0.22, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.3, [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.14, [P_FYR]: -1.0,
    [P_HLX]: 0.3, [P_HLY]: 0.95, [P_HLZ]: 0.06, [P_HRX]: -0.38, [P_HRY]: 1.05, [P_HRZ]: 0.5,
    [P_ELL]: 0.7, [P_ELR]: 0.3, [P_FISTL]: 0.2, [P_FISTR]: 0, [P_HFOL]: 0,
  }),
  pointForward: pose({
    [P_HX]: 0.02, [P_HY]: -0.04, [P_HPITCH]: 0.02, [P_HYAW]: -0.45, [P_CPITCH]: -0.06, [P_CYAW]: 0.05, [P_NPITCH]: -0.05, [P_NYAW]: 0.4,
    [P_FLX]: 0.24, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.1, [P_FRX]: -0.2, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.9,
    [P_HLX]: 0.64, [P_HLY]: 1.52, [P_HLZ]: -0.06, [P_HRX]: 0.02, [P_HRY]: 0.95, [P_HRZ]: 0.24,
    [P_ELL]: 0.1, [P_ELR]: 0.4, [P_FISTL]: 0.5, [P_FISTR]: 0.8, [P_HFOL]: 0,
  }),
  skyRaise: pose({
    [P_HX]: 0.0, [P_HY]: -0.04, [P_HPITCH]: -0.04, [P_HYAW]: -0.75, [P_CPITCH]: -0.18, [P_CYAW]: -0.2, [P_NPITCH]: -0.45, [P_NYAW]: 0.8,
    [P_FLX]: 0.22, [P_FLY]: ANK, [P_FLZ]: -0.14, [P_FYL]: -0.4, [P_FRX]: -0.2, [P_FRY]: ANK, [P_FRZ]: 0.15, [P_FYR]: -1.0,
    [P_HLX]: 0.1, [P_HLY]: 0.95, [P_HLZ]: -0.24, [P_HRX]: 0.08, [P_HRY]: 2.12, [P_HRZ]: 0.18,
    [P_ELL]: 0.5, [P_ELR]: 0.1, [P_FISTL]: 1, [P_FISTR]: 0.7, [P_HFOL]: 1, [P_GLOW]: 0.9,
  }),
  shieldReady: pose({
    [P_HX]: -0.02, [P_HY]: -0.1, [P_HPITCH]: 0.06, [P_HYAW]: -0.5, [P_CPITCH]: 0.08, [P_CYAW]: -0.15, [P_NPITCH]: 0.1, [P_NYAW]: 0.55,
    [P_FLX]: 0.28, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.15, [P_FRX]: -0.28, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.95,
    [P_HLX]: 0.34, [P_HLY]: 1.34, [P_HLZ]: 0.04, [P_HRX]: 0.0, [P_HRY]: 1.02, [P_HRZ]: 0.24,
    [P_ELL]: 1, [P_ELR]: 0.5, [P_ELUP]: 0.35, [P_KNL]: 0.3, [P_KNR]: 0.35, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
  }),
  clawsSpread: pose({
    [P_HX]: 0.04, [P_HY]: -0.3, [P_HPITCH]: 0.35, [P_HYAW]: -0.6, [P_CPITCH]: 0.45, [P_CYAW]: -0.15, [P_NPITCH]: -0.4, [P_NYAW]: 0.7,
    [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.16, [P_FYL]: -0.3, [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.18, [P_FYR]: -1.0,
    [P_HLX]: 0.34, [P_HLY]: 1.25, [P_HLZ]: -0.6, [P_HRX]: 0.2, [P_HRY]: 1.2, [P_HRZ]: 0.62,
    [P_ELL]: 0.8, [P_ELR]: 0.8, [P_KNL]: 0.6, [P_KNR]: 0.6, [P_FISTL]: 0, [P_FISTR]: 0, [P_HFOL]: 1,
  }),
  spearPlant: pose({
    [P_HX]: 0.0, [P_HY]: -0.03, [P_HPITCH]: -0.02, [P_HYAW]: -0.7, [P_CPITCH]: -0.12, [P_CYAW]: -0.2, [P_NPITCH]: -0.1, [P_NYAW]: 0.75,
    [P_FLX]: 0.16, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.16, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -1.0,
    [P_HLX]: 0.04, [P_HLY]: 1.02, [P_HLZ]: -0.24, [P_HRX]: 0.26, [P_HRY]: 1.48, [P_HRZ]: 0.34,
    [P_ELL]: 0.9, [P_ELR]: 0.4, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
  }),
  bowDraw: pose({
    [P_HX]: -0.02, [P_HY]: -0.08, [P_HPITCH]: 0.04, [P_HYAW]: -0.15, [P_CPITCH]: 0.02, [P_CYAW]: 0.12, [P_NPITCH]: 0.0, [P_NYAW]: 0.1,
    [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.06, [P_FYL]: 0.1, [P_FRX]: -0.26, [P_FRY]: ANK, [P_FRZ]: 0.1, [P_FYR]: -1.2,
    [P_HLX]: 0.64, [P_HLY]: 1.5, [P_HLZ]: -0.1, [P_HRX]: 0.06, [P_HRY]: 1.6, [P_HRZ]: 0.05,
    [P_ELL]: 0.1, [P_ELR]: 1, [P_ELUP]: 0.4, [P_KNL]: 0.2, [P_KNR]: 0.25, [P_FISTL]: 1, [P_FISTR]: 0.6, [P_HFOL]: 0,
  }),
  decree: pose({
    [P_HX]: -0.02, [P_HY]: -0.02, [P_HPITCH]: -0.04, [P_HYAW]: -0.6, [P_CPITCH]: -0.18, [P_CYAW]: -0.1, [P_NPITCH]: -0.2, [P_NYAW]: 0.6,
    [P_FLX]: 0.18, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.18, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -1.0,
    [P_HLX]: 0.42, [P_HLY]: 1.36, [P_HLZ]: -0.14, [P_HRX]: -0.16, [P_HRY]: 1.04, [P_HRZ]: 0.1,
    [P_ELL]: 0.3, [P_ELR]: 0.6, [P_FISTL]: 0, [P_FISTR]: 0.5, [P_HFOL]: 1, [P_GLOW]: 0.6,
  }),
  // boxer at the opening bell: gloves touched together in front of the chin, weight forward
  gloveTouch: pose({
    [P_HX]: 0.02, [P_HY]: -0.08, [P_HPITCH]: 0.12, [P_HYAW]: -0.55, [P_CPITCH]: 0.14, [P_CYAW]: -0.15, [P_NPITCH]: -0.05, [P_NYAW]: 0.6,
    [P_FLX]: 0.24, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.2, [P_FRX]: -0.24, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.9,
    [P_HLX]: 0.3, [P_HLY]: 1.32, [P_HLZ]: -0.04, [P_HRX]: 0.3, [P_HRY]: 1.3, [P_HRZ]: 0.05,
    [P_ELL]: 0.7, [P_ELR]: 0.7, [P_KNL]: 0.35, [P_KNR]: 0.35, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
  }),
  // upright, heels together, rear hand to the brow
  salute: pose({
    [P_HX]: 0.0, [P_HY]: 0.0, [P_HPITCH]: -0.03, [P_HYAW]: -0.85, [P_CPITCH]: -0.12, [P_CYAW]: -0.2, [P_NPITCH]: -0.08, [P_NYAW]: 0.85,
    [P_FLX]: 0.07, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.45, [P_FRX]: -0.07, [P_FRY]: ANK, [P_FRZ]: 0.1, [P_FYR]: -1.05,
    [P_HLX]: 0.0, [P_HLY]: 0.86, [P_HLZ]: -0.24, [P_HRX]: 0.14, [P_HRY]: 1.66, [P_HRZ]: 0.06,
    [P_ELL]: 0.1, [P_ELR]: 1, [P_ELUP]: 0.5, [P_FISTL]: 0.7, [P_FISTR]: 0, [P_HFOL]: 1,
  }),
  kneel: KNEEL,
  winded: WINDED,
  stagger: STAGGER,
};
SIG.lookAway = fresh(SIG.armsCrossed); SIG.lookAway[P_NYAW] = 0.05; SIG.lookAway[P_NPITCH] = 0.12;
SIG.fistDown = fresh(SIG.heroLanding);
export const SIGNATURE_POSES = Object.keys(SIG);

// ---------------------------------------------------------------- styles (per fighter character)

/** Numeric style parameters and their defaults. data/anims/<id>.json may set any of them. */
export const STYLE_DEFAULTS = {
  // stance
  width: 1, guardY: 0, guardX: 0, crouch: 1, lean: 0, hipTurn: 0, lowGuard: 0, open: 0, upright: 0,
  // build: arm length (x the standard puppet arm), and arms hanging to the knees in the fight stance (0..1)
  armLength: 1, hang: 0,
  // idle
  breathRate: 1, breath: 1, sway: 1, bounce: 0, hover: 0, heave: 0,
  // walk
  stride: 1, walkBob: 1, walkLean: 0, roll: 0, lift: 1,
  // attacks
  windup: 1, snap: 1, follow: 1, weight: 1,
  // reactions
  hitReact: 1, blockReact: 1,
  // jumps
  jumpFlip: 0, tuck: 1,
};
const STYLE_WORDS = { dash: 'run', backdash: 'hop', walk: 'step', intro: 'armsCrossed', win: 'fistRaised', lose: 'kneel', winMotion: 'pump', win2: '', winMotion2: '' };
// the second victory pose when a fighter's file names none: something different from its first
const WIN2_FOR = { fistRaised: 'victoryV', roar: 'flex', lookAway: 'casual', victoryV: 'fistRaised', casual: 'shrug', hoverArms: 'skyRaise',
  decree: 'meditate', shieldReady: 'salute', skyRaise: 'fistRaised', handsOnHips: 'armsCrossed', shrug: 'bow', bow: 'victoryV', heroLanding: 'victoryV' };
export const DASH_STYLES = ['run', 'blur', 'fly', 'charge', 'hop', 'flip', 'glide'];
export const WALK_STYLES = ['step', 'stalk', 'lumber', 'prowl', 'glide', 'bounce'];
export const WIN_MOTIONS = ['pump', 'hold', 'float', 'breathe', 'turn'];

/** Hero-type presets (docs/RECAST.md). A fighter's file names one and overrides any value. */
export const ARCHETYPES = {
  brawler: {},
  champion: { width: 1.05, upright: 0.3, breath: 0.9, sway: 0.8, intro: 'armsCrossed', win: 'fistRaised' },
  strongman: { width: 1.18, lowGuard: 0.35, lean: 0.06, breath: 1.4, breathRate: 0.75, heave: 0.7, stride: 0.9, walkBob: 1.4, roll: 0.6, walk: 'lumber',
    windup: 1.25, snap: 0.95, follow: 1.25, weight: 1.3, hitReact: 0.75, dash: 'charge', tuck: 1.2, intro: 'flex', win: 'roar', lose: 'winded' },
  detective: { width: 0.92, guardY: 0.04, guardX: -0.03, lean: 0.03, breath: 0.6, breathRate: 0.85, sway: 0.35, stride: 0.92, walkBob: 0.55, walk: 'stalk',
    windup: 0.7, snap: 1.3, follow: 0.75, weight: 0.95, intro: 'watchful', win: 'lookAway', lose: 'winded', winMotion: 'hold' },
  acrobat: { width: 0.95, crouch: 1.12, bounce: 1, sway: 0.6, breathRate: 1.3, lift: 1.3, walkBob: 1.2, walk: 'bounce',
    windup: 0.8, snap: 1.2, follow: 1.2, jumpFlip: 1, dash: 'run', backdash: 'flip', intro: 'stickReady', win: 'victoryV', winMotion: 'turn' },
  giant: { width: 1.28, crouch: 0.9, lowGuard: 1, lean: 0.12, breath: 1.7, breathRate: 0.68, heave: 1, sway: 0.5, stride: 0.85, walkBob: 1.9, roll: 1, walk: 'lumber',
    windup: 1.45, snap: 0.9, follow: 1.45, weight: 1.45, hitReact: 0.6, blockReact: 0.7, tuck: 1.25, dash: 'charge', intro: 'roar', win: 'roar', lose: 'winded' },
  speedster: { width: 0.95, lean: 0.16, bounce: 0.7, breathRate: 1.45, sway: 0.7, walkLean: 0.1, stride: 1.1, walkBob: 0.8,
    windup: 0.5, snap: 1.5, follow: 0.8, dash: 'blur', backdash: 'hop', intro: 'runnerSet', win: 'casual', winMotion: 'breathe' },
  flyer: { hover: 0.12, sway: 0.5, breath: 0.8, upright: 0.4, walk: 'glide', dash: 'fly', backdash: 'glide', tuck: 0.6, intro: 'hoverArms', win: 'hoverArms', winMotion: 'float' },
  caster: { open: 1, guardX: 0.04, guardY: -0.04, sway: 0.7, breath: 0.8, hover: 0.05, walk: 'glide', dash: 'glide', backdash: 'glide', windup: 1.1,
    intro: 'meditate', win: 'decree', winMotion: 'float' },
  grappler: { width: 1.1, lowGuard: 0.4, lean: 0.08, open: 0.4, walkBob: 1.2, roll: 0.4, weight: 1.15, intro: 'flex', win: 'roar' },
  trickster: { sway: 1.5, bounce: 0.35, open: 0.5, breathRate: 1.15, walk: 'bounce', walkBob: 1.3, follow: 1.2, intro: 'bow', win: 'shrug', lose: 'stagger', winMotion: 'turn' },
  feral: { crouch: 1.15, lean: 0.2, open: 1, lowGuard: 0.5, breath: 1.35, breathRate: 1.2, heave: 0.5, walk: 'prowl', stride: 0.95, walkBob: 0.9,
    windup: 0.85, snap: 1.25, follow: 1.3, intro: 'clawsSpread', win: 'roar', lose: 'winded' },
  soldier: { width: 1.02, upright: 0.25, guardY: 0.02, sway: 0.5, breath: 0.85, walkBob: 0.8, windup: 0.85, snap: 1.15, intro: 'shieldReady', win: 'shieldReady', winMotion: 'hold' },
  warrior: { width: 1.12, lean: 0.05, breath: 1.0, sway: 0.7, windup: 1.05, follow: 1.15, intro: 'spearPlant', win: 'skyRaise' },
  thunder: { width: 1.06, upright: 0.2, breath: 1.0, hover: 0.0, dash: 'fly', windup: 1.1, follow: 1.15, intro: 'skyRaise', win: 'skyRaise', winMotion: 'hold' },
  archer: { width: 1.0, hipTurn: 0.2, sway: 0.5, breath: 0.8, windup: 0.9, snap: 1.2, intro: 'bowDraw', win: 'casual' },
  elemental: { sway: 1.1, open: 0.8, breath: 0.9, walk: 'glide', dash: 'glide', intro: 'hoverArms', win: 'decree' },
  armored: { width: 1.12, upright: 0.25, sway: 0.3, breath: 0.4, hover: 0.06, walkBob: 0.7, dash: 'fly', backdash: 'fly', weight: 1.2, intro: 'pointForward', win: 'handsOnHips', winMotion: 'hold' },
  shifter: { sway: 1.2, open: 0.3, follow: 1.2, intro: 'casual', win: 'shrug' },
  tyrant: { width: 1.05, upright: 0.5, lean: -0.04, breath: 0.6, breathRate: 0.7, sway: 0.3, stride: 0.85, walkBob: 0.6, walk: 'stalk', hitReact: 0.7,
    windup: 1.15, snap: 1.05, weight: 1.25, hover: 0.04, intro: 'decree', win: 'decree', lose: 'kneel', winMotion: 'hold' },
};

function num(v, d, lo, hi) { return typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d; }

/**
 * Compile a fighter's style. fighterJson = data/fighters/<id>.json (body), animJson = data/anims/<id>.json
 * (or null). Returns plain numbers plus styled base poses; read-only in the round.
 */
export function compileStyle(fighterJson, animJson) {
  const a = animJson || {};
  const arch = ARCHETYPES[a.archetype] ? a.archetype : 'brawler';
  const pre = ARCHETYPES[arch];
  const src = {};
  for (const k in pre) src[k] = pre[k];
  // grouped (stance: {...}) or flat keys both work
  for (const g of ['stance', 'idle', 'walk', 'attack', 'react', 'jump']) {
    const o = a[g];
    if (o && typeof o === 'object') for (const k in o) src[k] = o[k];
  }
  for (const k in a) if (typeof a[k] !== 'object') src[k] = a[k];
  if (a.poses && typeof a.poses === 'object') for (const k in a.poses) src[k] = a.poses[k];
  if (a.walk && typeof a.walk === 'object' && typeof a.walk.gait === 'string') src.walk = a.walk.gait;
  if (a.dash && typeof a.dash === 'object') { if (a.dash.forward) src.dash = a.dash.forward; if (a.dash.back) src.backdash = a.dash.back; }
  const S = { id: a.id || (fighterJson && fighterJson.id) || '', archetype: arch };
  for (const k in STYLE_DEFAULTS) S[k] = num(src[k], STYLE_DEFAULTS[k], -3, 4);
  S.width = clamp(S.width, 0.7, 1.5); S.hover = clamp(S.hover, 0, 0.2); S.crouch = clamp(S.crouch, 0.7, 1.3);
  S.armLength = clamp(S.armLength, 0.8, 1.4); S.hang = clamp(S.hang, 0, 1);
  S.lowGuard = clamp(S.lowGuard, 0, 1); S.open = clamp(S.open, 0, 1); S.snap = clamp(S.snap, 0.5, 2); S.windup = clamp(S.windup, 0.3, 2);
  for (const k in STYLE_WORDS) S[k] = typeof src[k] === 'string' ? src[k] : STYLE_WORDS[k];
  if (DASH_STYLES.indexOf(S.dash) < 0) S.dash = 'run';
  if (DASH_STYLES.indexOf(S.backdash) < 0) S.backdash = 'hop';
  if (WALK_STYLES.indexOf(S.walk) < 0) S.walk = 'step';
  if (WIN_MOTIONS.indexOf(S.winMotion) < 0) S.winMotion = 'pump';
  if (!SIG[S.win2] || S.win2 === S.win) S.win2 = WIN2_FOR[S.win] || (S.win === 'victoryV' ? 'fistRaised' : 'victoryV');
  if (WIN_MOTIONS.indexOf(S.winMotion2) < 0) S.winMotion2 = S.winMotion === 'turn' ? 'hold' : 'turn';
  S.introPose = SIG[S.intro] || SIG.armsCrossed;
  S.winPose = SIG[S.win] || SIG.fistRaised;
  S.winPose2 = SIG[S.win2];
  S.losePose = SIG[S.lose] || KNEEL;
  S.STANCE = styled(STANCE, S, 0); S.CROUCH = styled(CROUCH, S, 1); S.GUARD = styled(GUARD, S, 0);
  S.GUARD_LOW = styled(GUARD_LOW, S, 1); S.AIR = fresh(AIR);
  if (S.hover > 0.001) { S.introPose = hovered(S.introPose, S.hover); S.winPose = hovered(S.winPose, S.hover); S.winPose2 = hovered(S.winPose2, S.hover); }
  return S;
}
export const DEFAULT_STYLE = compileStyle(null, null);

/** A base pose bent to the fighter's stance (kind 1 = crouching). */
function styled(base, S, kind) {
  const p = fresh(base);
  p[P_FLX] *= S.width; p[P_FRX] *= S.width;
  p[P_FLZ] *= 0.7 + 0.3 * S.width; p[P_FRZ] *= 0.7 + 0.3 * S.width;
  p[P_KNL] += (S.width - 1) * 0.6; p[P_KNR] += (S.width - 1) * 0.6;
  p[P_HY] -= (S.width - 1) * 0.12;
  if (kind === 1) p[P_HY] *= S.crouch;
  p[P_CPITCH] += S.lean - S.upright * 0.1; p[P_HX] += S.lean * 0.12; p[P_NPITCH] -= S.lean * 0.8 - S.upright * 0.05;
  p[P_HY] += S.upright * 0.03;
  p[P_HYAW] += S.hipTurn; p[P_NYAW] -= S.hipTurn * 0.8;
  p[P_HLY] += S.guardY; p[P_HRY] += S.guardY; p[P_HLX] += S.guardX; p[P_HRX] += S.guardX * 0.7;
  const lg = S.lowGuard;
  if (lg > 0) {
    p[P_HLY] -= 0.24 * lg; p[P_HRY] -= 0.3 * lg; p[P_HLZ] -= 0.14 * lg; p[P_HRZ] += 0.12 * lg;
    p[P_HLX] += 0.04 * lg; p[P_ELL] += 0.35 * lg; p[P_ELR] += 0.35 * lg;
  }
  p[P_FISTL] = clamp(p[P_FISTL] - S.open, 0, 1); p[P_FISTR] = clamp(p[P_FISTR] - S.open, 0, 1);
  return p;
}
/** Feet off the floor by h metres, toes pointed (flyers). */
function hovered(src, h) {
  const p = fresh(src);
  if (p[P_FLOC] > 0.5) return p;
  p[P_HY] += h; p[P_FLY] += h + 0.03; p[P_FRY] += h + 0.08; p[P_FLP] = -0.7; p[P_FRP] = -0.85;
  p[P_FLX] *= 0.6; p[P_FRX] *= 0.5; p[P_KNL] += 0.1; p[P_KNR] += 0.15;
  return p;
}

// ---------------------------------------------------------------- attack vocabulary

// limb codes
const LH = 1, RH = 2, BH = 3, LF = 4, RF = 5, LK = 6, RK = 7, LE = 8, RE = 9, SHO = 10, BODY = 11, BF = 12, HEAD = 13;
// paths
const STRAIGHT = 1, HOOK = 2, UPPER = 3, DOWN = 4, SWING = 5, BACKH = 6, PALM = 7, SWEEP = 8, KICK = 9, KNEE = 10,
  ELBOW = 11, CHARGE = 12, CAST = 13, GRABP = 14, STOMP = 15, THROWP = 17, BURST = 18, BRACE = 19, SPLASH = 20, PULL = 21,
  BEAM = 22, AIM = 23, UNDER = 24, SIDE = 25, GROUND = 26, LIFT = 27, PORTAL = 28, WHIP = 29, CLAW = 30, FLY = 31,
  SPIN = 32, FLIP = 33, ROLL = 34, RISE = 35, BREATH = 36, CATCH = 37;
// flags
const F_SPIN = 1, F_TWO = 2, F_RISE = 4, F_DIP = 8, F_GLOW = 16, F_FLIPB = 32, F_FLIPF = 64, F_OPEN = 128, F_HOP = 256,
  F_LOW = 512, F_ARC = 1024, F_RECOIL = 2048, F_SLIDE = 4096, F_HOVER = 8192, F_STEP = 16384;

// anim id -> [limb, path, lunge (m), power (0..1.5), flags]
const STYLES = {
  // ---- shared strikes
  jab: [LH, STRAIGHT, 0.03, 0.4, 0], jabLong: [LH, STRAIGHT, 0.08, 0.55, 0], stepJab: [LH, STRAIGHT, 0.14, 0.6, F_STEP],
  lowJab: [LH, STRAIGHT, 0.04, 0.4, 0], cross: [RH, STRAIGHT, 0.06, 0.8, 0], straightLong: [RH, STRAIGHT, 0.14, 1.0, F_STEP],
  rushPunch: [RH, STRAIGHT, 0.2, 1.2, F_GLOW | F_STEP], hook: [LH, HOOK, 0.04, 0.9, 0], hookHeavy: [RH, HOOK, 0.08, 1.2, F_STEP],
  doubleHook: [LH, HOOK, 0.04, 0.8, F_TWO], uppercut: [RH, UPPER, 0.05, 1.1, F_DIP], risingUppercut: [RH, UPPER, 0.04, 1.3, F_RISE | F_DIP | F_GLOW],
  hammerFist: [RH, DOWN, 0.05, 1.0, 0], overheadChop: [RH, DOWN, 0.08, 1.1, F_HOP], overheadSmash: [BH, DOWN, 0.08, 1.4, 0],
  swingWide: [RH, SWING, 0.08, 1.3, 0], backhand: [LH, BACKH, 0.06, 1.2, F_SPIN], pullBack: [LH, PULL, 0.0, 0.9, 0],
  palmHigh: [LH, PALM, 0.02, 0.5, 0], risingPalm: [RH, PALM, 0.03, 1.0, F_RISE], palmPush: [BH, PALM, 0.08, 0.8, 0],
  vowPalm: [RH, PALM, 0.12, 1.2, F_GLOW], lowKick: [LF, KICK, 0.04, 0.7, 0], sweep: [RF, SWEEP, 0.0, 1.1, F_SPIN],
  sweepSpin: [RF, SWEEP, 0.0, 1.3, F_SPIN], slide: [LF, SWEEP, 0.0, 1.0, F_SLIDE], knee: [RK, KNEE, 0.06, 0.9, 0],
  risingKnee: [RK, KNEE, 0.04, 0.9, F_RISE], elbow: [RE, ELBOW, 0.05, 0.9, 0], risingElbow: [LE, ELBOW, 0.03, 0.9, F_RISE],
  shoulderCharge: [SHO, CHARGE, 0.16, 1.2, 0], risingShoulder: [SHO, CHARGE, 0.04, 1.3, F_RISE | F_GLOW],
  castForward: [BH, CAST, 0.06, 1.0, F_GLOW], castUp: [BH, CAST, 0.0, 1.0, F_RISE | F_GLOW], superWave: [BH, CAST, 0.1, 1.5, F_GLOW],
  throwRock: [RH, THROWP, 0.06, 1.2, 0], stomp: [RF, STOMP, 0.0, 1.2, 0], grabSlam: [BH, GRABP, 0.1, 1.2, 0],
  runGrab: [BH, GRABP, 0.12, 1.0, 0], superGrab: [BH, GRABP, 0.12, 1.4, F_GLOW], throwForward: [BH, GRABP, 0.06, 0.8, 0],
  throwBack: [BH, GRABP, 0.06, 0.8, 0], traitPull: [LH, PULL, 0.0, 0.8, F_GLOW | F_OPEN], traitPush: [BH, CAST, 0.06, 1.1, F_GLOW],
  traitBrace: [BODY, BRACE, 0.0, 1.0, F_GLOW], traitBurst: [BODY, BURST, 0.0, 1.3, F_GLOW],
  airKnee: [RK, KNEE, 0, 0.8, 0], airKneeDown: [RK, KNEE, 0, 0.9, 0], airElbow: [RE, ELBOW, 0, 0.9, 0],
  airPunch: [RH, STRAIGHT, 0, 0.9, 0], airHammer: [BH, DOWN, 0, 1.2, 0], axeKick: [LF, DOWN, 0, 1.2, 0],
  airBackKick: [RF, KICK, 0, 1.1, 0], airSpin: [RH, SWING, 0, 0.9, F_SPIN], airStomp: [BF, STOMP, 0, 1.0, 0],
  bodySplash: [BODY, SPLASH, 0, 1.2, 0], diveKick: [LF, KICK, 0, 1.0, 0], leapAxe: [LF, DOWN, 0.0, 1.2, F_HOP],
  obj_throw_overhead: [BH, THROWP, 0.04, 1.0, 0], obj_vault: [BODY, SPLASH, 0, 0.6, 0],

  // ---- The Curfew (night detective): tight, economical
  armThrust: [RH, STRAIGHT, 0.14, 1.0, F_STEP], liftingHook: [RH, UPPER, 0.05, 1.1, F_DIP], gauntletDrop: [RH, DOWN, 0.05, 1.0, 0],
  coatSwing: [RH, SWING, 0.06, 1.2, 0], pocketJab: [LH, STRAIGHT, 0.1, 0.6, 0], gauntletRaise: [LH, PALM, 0.02, 0.6, F_RISE],
  coatBrace: [BODY, BRACE, 0, 0.9, 0], doorCharge: [SHO, CHARGE, 0.16, 1.3, 0], risingArc: [RH, UPPER, 0.02, 1.1, F_RISE],
  lowSweepLong: [RF, SWEEP, 0.0, 1.1, F_SPIN], throwFlare: [RH, SIDE, 0.04, 0.9, 0], coatCharge: [SHO, CHARGE, 0.14, 1.1, 0],
  risingCollar: [BH, LIFT, 0.04, 1.2, F_RISE], caltropToss: [RH, UNDER, 0.02, 0.8, F_LOW], canisterRoll: [RH, UNDER, 0.04, 0.8, F_LOW],
  grappleFire: [RH, AIM, 0, 1.0, F_RECOIL], superLongNight: [LH, HOOK, 0.1, 1.4, F_TWO | F_GLOW], traitCordon: [RH, UNDER, 0, 0.7, 0],
  traitCounter: [BODY, BRACE, 0, 0.7, F_OPEN], vowGauntlet: [RH, STRAIGHT, 0.12, 1.2, F_GLOW],

  // ---- Staccato (stick acrobat)
  stickTap: [LH, STRAIGHT, 0.03, 0.4, 0], stickFlick: [LH, STRAIGHT, 0.08, 0.55, 0], stickHammer: [RH, DOWN, 0.05, 1.0, 0],
  stickSweep: [RH, SWING, 0.08, 1.3, 0], stickTwirl: [BH, SPIN, 0, 0.9, 0], stickUp: [LH, PALM, 0.02, 0.5, F_RISE],
  stickLunge: [RH, STRAIGHT, 0.2, 1.2, F_STEP], runStrike: [RH, STRAIGHT, 0.2, 1.2, F_STEP], stickCross: [BH, SWING, 0.05, 1.1, 0],
  stickTwin: [LH, STRAIGHT, 0.06, 0.5, F_TWO], vaultStrike: [BH, DOWN, 0.06, 1.0, F_HOP], stickFlurry: [LH, HOOK, 0.04, 0.8, F_TWO],
  cartwheelKick: [BF, ROLL, 0, 0.9, F_LOW], springKnee: [RK, KNEE, 0.1, 1.2, F_HOP], launchKick: [RF, KICK, 0.02, 1.2, F_RISE],
  somersaultHeel: [LF, FLIP, 0, 1.1, F_FLIPF], backflipKick: [BF, FLIP, 0, 1.2, F_FLIPB], spinningSticks: [BH, SPIN, 0, 1.0, 0],
  airStickThrow: [RH, SIDE, 0, 0.9, 0], handspringSlide: [BF, ROLL, 0, 1.0, F_LOW], handspringOverhead: [BF, ROLL, 0, 1.1, F_FLIPF],
  handspring: [BF, ROLL, 0, 1.2, F_FLIPF], superCurtainCall: [LH, HOOK, 0.06, 1.3, F_TWO | F_GLOW], traitCount: [BODY, BRACE, 0, 0.6, 0],
  traitDouble: [BH, CAST, 0.04, 0.8, F_GLOW], vowStick: [RH, PALM, 0.12, 1.2, F_GLOW],

  // ---- Kiln (radiant and void)
  lightThread: [LH, STRAIGHT, 0.04, 0.5, F_OPEN | F_GLOW], lightLance: [RH, STRAIGHT, 0.1, 0.9, F_OPEN | F_GLOW],
  sunriseUppercut: [RH, UPPER, 0.05, 1.2, F_GLOW | F_DIP], noonHammer: [BH, DOWN, 0.06, 1.1, F_GLOW],
  beamLong: [BH, BEAM, 0.02, 1.2, F_GLOW | F_OPEN | F_RECOIL], beamLow: [RH, BEAM, 0.02, 0.9, F_GLOW | F_OPEN],
  beamSweep: [RH, BEAM, 0, 1.1, F_GLOW | F_OPEN | F_ARC], airBeam: [BH, BEAM, 0, 1.1, F_GLOW | F_OPEN],
  airCoronaSpin: [BH, SPIN, 0, 0.8, F_GLOW], voidFlick: [LH, STRAIGHT, 0.03, 0.5, F_OPEN], voidStrike: [RH, STRAIGHT, 0.06, 0.8, F_OPEN],
  voidSwing: [RH, SWING, 0.06, 1.2, F_OPEN], voidLow: [RH, CLAW, 0.03, 0.8, F_OPEN], voidSweep: [RH, SWING, 0, 1.0, F_OPEN | F_LOW],
  airVoid: [BH, DOWN, 0, 1.1, F_OPEN], voidLift: [BH, LIFT, 0, 1.1, F_OPEN | F_GLOW], pinpointJab: [LH, STRAIGHT, 0.06, 0.6, 0],
  noonDrop: [BH, DOWN, 0.08, 1.2, F_GLOW | F_HOP], twinHalos: [BH, SPIN, 0, 0.8, F_GLOW | F_OPEN], sunbreakRam: [SHO, CHARGE, 0.16, 1.3, F_GLOW],
  risingHalo: [BH, CAST, 0, 1.0, F_RISE | F_GLOW], shadowDrag: [RH, WHIP, 0, 1.0, F_OPEN | F_LOW], castOrb: [BH, CAST, 0.06, 1.0, F_GLOW],
  prismBurst: [BH, CAST, 0.02, 1.1, F_GLOW], coronaFlare: [BODY, BURST, 0, 1.3, F_GLOW | F_RISE], voidTether: [RH, WHIP, 0.04, 1.1, F_OPEN],
  dreadGuard: [BODY, BRACE, 0, 1.0, F_GLOW], voidPool: [RH, GROUND, 0.02, 1.0, F_OPEN | F_GLOW], superEclipse: [BODY, BURST, 0, 1.5, F_GLOW],
  traitToVoid: [BODY, BRACE, 0, 0.8, F_GLOW], traitToRadiant: [BODY, BURST, 0, 0.8, F_GLOW], traitGather: [BH, LIFT, 0, 0.7, F_GLOW | F_OPEN],
  vowHalo: [RH, PALM, 0.12, 1.2, F_GLOW],

  // ---- Breaker Nine (magnetism)
  rodPoke: [LH, STRAIGHT, 0.04, 0.5, 0], rodReach: [RH, STRAIGHT, 0.12, 0.9, F_STEP], girderSwing: [BH, SWING, 0.06, 1.3, 0],
  scrapSwing: [RH, SWING, 0.06, 1.2, F_OPEN], airScrapOrbit: [BH, SPIN, 0, 0.8, F_OPEN | F_GLOW], boltFlick: [LH, STRAIGHT, 0.02, 0.6, F_OPEN],
  rodUp: [RH, PALM, 0.02, 0.8, F_RISE], girderDrop: [BH, DOWN, 0.08, 1.2, F_OPEN | F_GLOW], rodLow: [RH, STRAIGHT, 0.06, 0.8, 0],
  hoist: [BH, LIFT, 0, 1.1, F_OPEN | F_GLOW], levitateUppercut: [BH, LIFT, 0.02, 1.2, F_OPEN | F_GLOW | F_RISE],
  airGirder: [BH, CAST, 0, 1.1, F_RISE | F_GLOW | F_OPEN], railShot: [RH, AIM, 0.02, 1.1, F_GLOW | F_OPEN | F_RECOIL],
  liftField: [BH, LIFT, 0, 1.2, F_GLOW | F_OPEN], fieldLine: [RH, BEAM, 0.04, 1.1, F_GLOW | F_OPEN], polarityBurst: [BODY, BURST, 0, 1.2, F_GLOW],
  floatBack: [LF, KICK, 0, 0.8, F_HOVER], floatDrop: [BH, DOWN, 0, 1.1, F_OPEN | F_GLOW | F_HOVER], repelBurst: [BODY, BURST, 0, 1.2, F_GLOW],
  superScrapstorm: [BH, PORTAL, 0.04, 1.5, F_GLOW | F_OPEN], traitAnchor: [RH, GROUND, 0, 0.9, F_OPEN], traitField: [BH, LIFT, 0, 0.8, F_GLOW | F_OPEN],
  vowLodestone: [RH, PALM, 0.1, 1.2, F_GLOW],

  // ---- Paper Tiger (chaos trickster)
  cheapShot: [LH, STRAIGHT, 0.02, 0.4, 0], bonk: [RH, DOWN, 0.04, 1.0, 0], wideSwing: [RH, SWING, 0.08, 1.2, 0],
  bananaSweep: [RF, SWEEP, 0, 1.0, F_SPIN], airPinwheel: [BH, SPIN, 0, 0.8, 0], slipJab: [LH, STRAIGHT, 0.1, 0.5, F_STEP],
  yoyoUp: [RH, UNDER, 0, 0.6, F_RISE], rubberChicken: [RH, DOWN, 0.06, 1.0, F_HOP], bananaSlide: [LF, SWEEP, 0, 0.9, F_SLIDE],
  creamPie: [RH, PALM, 0.12, 1.1, F_OPEN | F_STEP], balloonPop: [BH, PALM, 0, 0.9, F_OPEN | F_RISE], rugPull: [BH, PULL, 0, 1.0, F_LOW],
  anvilDrop: [BH, DOWN, 0, 1.3, 0], airReachUp: [BH, PALM, 0, 0.7, F_RISE | F_OPEN], partyPopper: [BH, AIM, 0.02, 0.9, 0],
  pratfallSlide: [SHO, CHARGE, 0.12, 1.0, 0], surpriseBox: [BH, LIFT, 0, 1.2, F_RISE | F_OPEN], streamerWhip: [RH, WHIP, 0.04, 1.0, 0],
  gasCanister: [RH, UNDER, 0.02, 0.8, 0], giftWrap: [BH, SPIN, 0, 1.0, F_OPEN], superPartysOver: [BH, SPIN, 0, 1.5, F_GLOW],
  traitDecoy: [RH, UNDER, 0, 0.6, F_OPEN], traitSwap: [BODY, BURST, 0, 0.6, 0], vowPinky: [RH, PALM, 0.1, 1.1, F_OPEN | F_GLOW],

  // ---- Understory (plant controller)
  cloakSwing: [RH, SWING, 0.06, 1.1, F_OPEN], cloakTurn: [LH, BACKH, 0.04, 1.1, F_SPIN | F_OPEN], lowKickLong: [LF, KICK, 0.04, 0.8, 0],
  sweepLow: [RF, SWEEP, 0, 1.1, F_SPIN], cloakSpinAir: [BH, SPIN, 0, 0.8, F_OPEN], crawl: [RH, STRAIGHT, 0.1, 0.8, F_LOW | F_OPEN],
  uppercutLow: [RH, UPPER, 0.04, 1.1, F_OPEN], pollenPuff: [RH, CAST, 0.02, 0.8, F_OPEN | F_GLOW], handToGround: [RH, GROUND, 0, 1.0, F_OPEN | F_GLOW],
  thornRise: [BH, LIFT, 0, 1.1, F_RISE | F_OPEN], burrowRise: [BODY, RISE, 0, 1.2, F_RISE], vineLash: [RH, WHIP, 0.04, 1.0, F_OPEN | F_LOW],
  sporeBurst: [BODY, BURST, 0, 1.2, F_GLOW], superForest: [BH, GROUND, 0, 1.5, F_GLOW | F_OPEN], traitSow: [RH, UNDER, 0, 0.6, F_OPEN | F_LOW],
  traitRootWalk: [BH, GROUND, 0, 0.6, F_OPEN], vowGround: [BH, GROUND, 0.04, 1.2, F_GLOW | F_OPEN],

  // ---- re-cast vocabulary (slots 9-24, docs/RECAST.md): ask anim before inventing a new id
  // flight
  flyDash: [LH, FLY, 0.1, 1.1, F_HOVER], flyUpper: [RH, UPPER, 0.04, 1.2, F_RISE | F_HOVER], skyDive: [BF, STOMP, 0, 1.2, 0],
  flyGrab: [BH, GRABP, 0.12, 1.0, F_HOVER], hoverKick: [RF, KICK, 0.04, 1.0, F_HOVER], jetDash: [SHO, FLY, 0.14, 1.2, F_HOVER | F_GLOW],
  // beams and blasts
  eyeBeam: [HEAD, BEAM, 0, 1.2, F_GLOW], beamUp: [BH, BEAM, 0, 1.1, F_GLOW | F_OPEN | F_RISE], palmBlast: [RH, AIM, 0.02, 1.0, F_GLOW | F_OPEN | F_RECOIL],
  twinBlast: [BH, BEAM, 0.02, 1.2, F_GLOW | F_OPEN | F_RECOIL], chestBlast: [BODY, BURST, 0, 1.4, F_GLOW], missileVolley: [BH, CAST, 0, 1.2, F_RISE | F_GLOW],
  frostBreath: [HEAD, BREATH, 0, 1.0, F_GLOW], fireBreath: [HEAD, BREATH, 0, 1.1, F_GLOW],
  // lines and swinging
  lineShot: [RH, AIM, 0, 0.7, F_OPEN], lineZip: [RH, AIM, 0, 1.0, F_RISE | F_OPEN], lineSwing: [BF, KICK, 0, 1.1, F_HOVER],
  lineYank: [BH, PULL, 0, 1.1, 0], lineWeb: [BH, CAST, 0.02, 0.8, F_OPEN], wallCling: [BODY, BRACE, 0, 0.5, F_OPEN | F_LOW],
  // shield
  shieldThrow: [LH, SIDE, 0.04, 1.1, 0], shieldCatch: [LH, CATCH, 0, 0.6, F_OPEN], shieldBash: [LH, PALM, 0.12, 1.1, F_STEP],
  shieldUpper: [LH, UPPER, 0.04, 1.1, F_DIP], shieldBrace: [BODY, BRACE, 0, 1.0, 0], shieldSlam: [LH, DOWN, 0.06, 1.2, F_HOP],
  // hammer and thunder
  hammerSwing: [RH, SWING, 0.08, 1.3, 0], hammerSlam: [BH, DOWN, 0.08, 1.4, 0], hammerThrow: [RH, THROWP, 0.06, 1.2, F_GLOW],
  hammerRecall: [RH, CATCH, 0, 0.8, F_OPEN | F_GLOW], hammerUpper: [RH, UPPER, 0.05, 1.3, F_DIP | F_GLOW], skyCall: [RH, CAST, 0, 1.2, F_RISE | F_GLOW],
  lightningDive: [BH, DOWN, 0, 1.4, F_GLOW],
  // claws
  clawSwipe: [LH, CLAW, 0.06, 0.9, 0], clawRake: [RH, CLAW, 0.04, 0.9, F_LOW], clawFlurry: [LH, CLAW, 0.06, 1.0, F_TWO],
  clawUpper: [RH, UPPER, 0.04, 1.2, F_OPEN | F_DIP], clawLunge: [BH, CLAW, 0.2, 1.2, F_STEP | F_HOP], airClaw: [BH, CLAW, 0, 1.0, 0],
  berserkRoar: [BODY, BURST, 0, 1.3, F_GLOW],
  // sorcery and the mind
  portalCast: [BH, PORTAL, 0.02, 1.1, F_GLOW | F_OPEN], portalStep: [BODY, BRACE, 0, 0.8, F_GLOW | F_OPEN], bindBands: [BH, PULL, 0, 1.0, F_GLOW | F_OPEN],
  shardFan: [BH, CAST, 0.04, 1.0, F_GLOW | F_OPEN], spellPush: [BH, CAST, 0.06, 1.1, F_GLOW | F_OPEN],
  tkLift: [BH, LIFT, 0, 1.1, F_GLOW | F_OPEN], tkPush: [BH, CAST, 0.06, 1.1, F_GLOW | F_OPEN], tkPull: [BH, PULL, 0, 1.0, F_GLOW | F_OPEN],
  tkThrow: [RH, SIDE, 0.04, 1.1, F_GLOW | F_OPEN], mindTouch: [BODY, BRACE, 0, 0.8, F_GLOW | F_OPEN], overloadBurst: [BODY, BURST, 0, 1.5, F_GLOW],
  // speed
  blurJab: [LH, STRAIGHT, 0.06, 0.6, F_TWO], blurRush: [RH, STRAIGHT, 0.22, 1.2, F_STEP], cyclone: [BH, SPIN, 0, 1.0, 0],
  slipKick: [LF, KICK, 0.08, 0.8, F_LOW], timeSlip: [BODY, BURST, 0, 1.5, F_GLOW],
  // rage giant and strongmen
  giantSlam: [BH, DOWN, 0.06, 1.5, 0], groundPound: [BH, GROUND, 0, 1.5, 0], clap: [BH, PALM, 0.04, 1.3, F_OPEN],
  heaveThrow: [BH, THROWP, 0.04, 1.4, 0], bodyCheck: [SHO, CHARGE, 0.18, 1.4, F_STEP], rageRoar: [BODY, BURST, 0, 1.4, F_GLOW], headbutt: [HEAD, STRAIGHT, 0.08, 1.2, 0],
  // spear and bracers
  spearThrust: [BH, STRAIGHT, 0.14, 1.1, F_STEP], spearSweep: [BH, SWING, 0.04, 1.2, F_LOW], spearVault: [BF, KICK, 0.04, 1.1, F_HOP],
  bracerDeflect: [BODY, BRACE, 0, 0.9, 0], warCry: [BODY, BURST, 0, 1.2, F_GLOW], leapSlam: [BH, DOWN, 0.08, 1.4, F_HOP],
  // chain and engine
  chainWhip: [RH, WHIP, 0.04, 1.2, 0], chainPull: [BH, PULL, 0, 1.2, 0], chainSpin: [RH, SPIN, 0, 1.1, 0], bikeCharge: [SHO, CHARGE, 0.2, 1.4, F_LOW | F_GLOW],
  // bow and bird
  bowShot: [BH, AIM, 0, 0.9, F_RECOIL], bowShotUp: [BH, AIM, 0, 0.9, F_RISE], bowShotDown: [BH, AIM, 0, 0.9, F_LOW], airBowShot: [BH, AIM, 0, 0.9, 0],
  birdCall: [LH, CATCH, 0, 0.6, F_RISE | F_OPEN],
  // shape-shifting
  stretchPunch: [RH, STRAIGHT, 0.12, 1.1, F_STEP], stretchKick: [LF, KICK, 0.06, 1.1, 0], morphBurst: [BODY, BURST, 0, 1.2, F_GLOW],
  // frost
  iceSlide: [LF, SWEEP, 0, 1.0, F_SLIDE], frostPalm: [RH, PALM, 0.1, 1.0, F_OPEN | F_GLOW], iceSpike: [RH, GROUND, 0, 1.1, F_OPEN | F_GLOW], iceArmor: [BODY, BRACE, 0, 1.0, F_GLOW],
  // tyrant
  cosmicGrasp: [RH, PULL, 0.04, 1.2, F_GLOW], decreePoint: [LH, AIM, 0, 0.9, F_GLOW], gravityPress: [BH, GROUND, 0, 1.3, F_GLOW | F_OPEN], starfall: [BH, CAST, 0, 1.4, F_RISE | F_GLOW],
  // tag team
  tagEntry: [SHO, CHARGE, 0.16, 1.2, F_STEP], assistStrike: [RH, STRAIGHT, 0.12, 1.0, F_STEP],

  // ---- Drydock (burning chain, hook, motorbike): heavy, whole-body throws of the chain
  chainFlick: [RH, WHIP, 0.02, 0.5, 0], chainLash: [RH, WHIP, 0.04, 0.9, F_GLOW], chainReturn: [LH, BACKH, 0.02, 0.9, 0],
  hookHammer: [RH, DOWN, 0.05, 1.1, 0], chainSwingWide: [RH, SWING, 0.06, 1.3, F_GLOW], chainRound: [RH, HOOK, 0.04, 1.1, 0],
  chainLow: [RH, WHIP, 0.02, 0.9, F_LOW], chainSweep: [RH, SWING, 0, 1.1, F_LOW | F_GLOW], airChainBehind: [RH, BACKH, 0, 1.0, 0],
  airChainSpin: [BH, SPIN, 0, 0.8, F_GLOW], hookUp: [RH, UPPER, 0.02, 0.8, F_RISE], hookOverhead: [RH, WHIP, 0.06, 1.2, F_HOP],
  chainTug: [RH, PULL, 0.02, 0.9, 0], chainLashFull: [RH, WHIP, 0.08, 1.3, F_GLOW], mastLightRise: [RH, UPPER, 0.02, 1.3, F_RISE | F_DIP | F_GLOW],
  chainGrab: [RH, PULL, 0.04, 1.2, 0], chainSlam: [BH, GROUND, 0, 1.2, F_GLOW], hookWhirlDrop: [RH, WHIP, 0, 1.2, F_GLOW],
  superMastFire: [RH, PULL, 0.04, 1.5, F_GLOW], superFullThrottle: [SHO, CHARGE, 0.2, 1.5, F_LOW | F_GLOW],
  traitHookThrow: [RH, THROWP, 0.02, 1.0, F_GLOW], traitStoke: [BODY, BRACE, 0, 1.0, F_GLOW], vowDrydock: [LH, PALM, 0.12, 1.2, F_GLOW | F_OPEN],
  chainThrowForward: [BH, GRABP, 0.06, 0.8, 0], chainThrowBack: [BH, GRABP, 0.06, 0.8, 0],

  // ---- Ledger (shield on the lead forearm): square, drilled, rim and boss strikes
  shieldEdge: [LH, STRAIGHT, 0.04, 0.6, 0], shieldLift: [LH, UPPER, 0.04, 1.1, F_DIP], shieldBoss: [LH, STRAIGHT, 0.06, 1.0, F_STEP],
  shieldSwing: [LH, SWING, 0.06, 1.2, 0], shieldBackhand: [LH, BACKH, 0.04, 1.1, 0], shieldSweep: [LH, SWING, 0, 1.1, F_LOW],
  shieldShoulder: [SHO, CHARGE, 0.14, 1.2, F_STEP], airShieldPush: [BH, PALM, 0, 0.9, 0], airShieldDown: [LH, DOWN, 0, 1.1, 0],
  airShieldBehind: [LH, BACKH, 0, 1.0, 0], airShieldTurn: [BH, LIFT, 0, 0.8, 0], shieldRimTap: [LH, STRAIGHT, 0.04, 0.5, 0],
  shieldRaise: [LH, UPPER, 0.02, 0.8, F_RISE], shieldDropHop: [LH, DOWN, 0.06, 1.1, F_HOP], shieldTwoStrike: [LH, STRAIGHT, 0.06, 0.8, F_STEP],
  shieldSlide: [LH, STRAIGHT, 0.1, 0.9, F_LOW], shieldCast: [LH, SIDE, 0.06, 1.1, F_STEP], shieldBank: [LH, SIDE, 0.02, 1.0, 0],
  boltUpward: [LH, UPPER, 0.02, 1.3, F_RISE | F_DIP | F_GLOW], shieldBreach: [SHO, CHARGE, 0.16, 1.3, 0], shieldFloor: [BH, GROUND, 0, 1.2, 0],
  airShieldCast: [LH, SIDE, 0, 1.0, 0], superPaidInFull: [LH, THROWP, 0.06, 1.5, F_GLOW], superCompound: [LH, STRAIGHT, 0.1, 1.3, F_TWO | F_GLOW],
  traitSettleUp: [BH, PALM, 0.04, 1.0, 0], traitRecall: [RH, CATCH, 0, 0.6, F_OPEN], vowLedger: [LH, STRAIGHT, 0.12, 1.2, F_GLOW],
  shieldThrowForward: [BH, GRABP, 0.06, 0.8, 0], shieldThrowBack: [BH, GRABP, 0.06, 0.8, 0],

  // ---- Ninefold (telekinetic, clocks): small exact gestures, the air does the work
  tkFlick: [LH, STRAIGHT, 0.02, 0.4, F_OPEN | F_GLOW], tkPalm: [RH, PALM, 0.04, 1.0, F_OPEN | F_GLOW], tkPlateSwing: [RH, SWING, 0.02, 1.1, F_OPEN | F_GLOW],
  tkPlateReturn: [LH, BACKH, 0.02, 1.0, F_OPEN | F_GLOW], tkLowPush: [RH, PALM, 0.04, 0.8, F_OPEN | F_GLOW], tkFloorSweep: [RH, SWING, 0, 1.0, F_OPEN | F_GLOW | F_LOW],
  tkShove: [BH, PALM, 0.1, 1.1, F_OPEN | F_GLOW], airOrbit: [RH, CAST, 0, 0.8, F_OPEN | F_GLOW], tkFlickDown: [LH, DOWN, 0.02, 0.5, F_OPEN | F_GLOW],
  tkPalmUp: [RH, PALM, 0.02, 0.7, F_OPEN | F_GLOW | F_RISE], tkPlateDrop: [RH, DOWN, 0.02, 1.0, F_OPEN | F_GLOW], tkPushPull: [RH, PULL, 0.02, 0.9, F_OPEN | F_GLOW],
  tkRelease: [RH, SIDE, 0.02, 1.0, F_OPEN | F_GLOW], tkPlateRam: [RH, STRAIGHT, 0.06, 1.2, F_OPEN | F_GLOW], airDropWeight: [BH, DOWN, 0, 1.1, F_OPEN | F_GLOW],
  tkHurl: [RH, SIDE, 0.04, 1.1, F_OPEN | F_GLOW], tkGrip: [RH, AIM, 0, 1.0, F_OPEN | F_GLOW], foresightBurst: [BODY, BURST, 0, 1.3, F_GLOW | F_RISE],
  tkStill: [RH, AIM, 0, 0.8, F_GLOW], parallaxStep: [RH, PALM, 0.06, 1.1, F_OPEN | F_GLOW], parallaxDrop: [BH, DOWN, 0, 1.2, F_OPEN | F_GLOW],
  tkDrawIn: [RH, PULL, 0, 1.1, F_OPEN | F_GLOW | F_LOW], superNinthBeat: [BH, CAST, 0.02, 1.5, F_OPEN | F_GLOW], superNineMoments: [RH, PALM, 0.06, 1.3, F_OPEN | F_GLOW],
  traitEcho: [BODY, BRACE, 0, 0.6, F_OPEN | F_GLOW], traitCatchUp: [BODY, BURST, 0, 0.6, F_GLOW], vowNinefold: [RH, PALM, 0.12, 1.2, F_OPEN | F_GLOW],
  tkThrowLift: [BH, GRABP, 0.06, 0.8, F_GLOW], tkThrowBehind: [BH, GRABP, 0.06, 0.8, F_GLOW],

  // ---- Sable Choir (spear and bracers): long two-handed lines, deep lunges
  spearTip: [LH, STRAIGHT, 0.04, 0.5, 0], spearThrust: [BH, STRAIGHT, 0.1, 1.1, F_STEP], haftAcross: [BH, SWING, 0.03, 0.8, 0],
  spearLift: [BH, UPPER, 0.03, 1.1, F_DIP], haftHammer: [BH, DOWN, 0.04, 1.1, 0], spearThrustLong: [BH, STRAIGHT, 0.16, 1.1, F_STEP],
  haftSpin: [BH, SWING, 0.04, 1.1, F_SPIN], spearLow: [BH, STRAIGHT, 0.04, 0.8, F_LOW], haftSweep: [BH, SWING, 0, 1.1, F_LOW],
  bracerCharge: [SHO, CHARGE, 0.14, 1.2, F_STEP], airSpearDown: [BH, DOWN, 0, 1.1, 0], airSpearTwirl: [BH, SPIN, 0, 0.8, 0],
  bracerHigh: [LH, UPPER, 0.02, 0.8, F_RISE], spearChopLeap: [BH, DOWN, 0.06, 1.2, F_HOP], spearDoubleThrust: [BH, STRAIGHT, 0.06, 0.8, 0],
  spearLowLunge: [BH, STRAIGHT, 0.14, 1.0, F_LOW | F_STEP], spearWheel: [BH, LIFT, 0, 1.2, F_RISE], haftSweepSpin: [BH, SWING, 0, 1.2, F_LOW | F_SPIN],
  airSpearPlunge: [BH, DOWN, 0, 1.2, 0], spearLunge: [BH, STRAIGHT, 0.18, 1.3, F_STEP | F_GLOW], leapingSlam: [BH, DOWN, 0.06, 1.4, F_GLOW],
  risingAria: [BH, UPPER, 0.02, 1.3, F_RISE | F_DIP | F_GLOW], rampartRush: [SHO, CHARGE, 0.18, 1.3, F_GLOW], airSpearDive: [BH, DOWN, 0, 1.2, F_GLOW],
  superFullChorus: [BODY, BURST, 0, 1.5, F_GLOW], superActThree: [BH, STRAIGHT, 0.1, 1.3, F_GLOW], traitBracers: [BODY, BRACE, 0, 1.0, F_GLOW],
  traitWarCry: [BODY, BURST, 0, 1.2, F_GLOW], vowSpear: [RH, PALM, 0.12, 1.2, F_OPEN | F_GLOW],
  spearThrowForward: [BH, GRABP, 0.06, 0.8, 0], spearThrowBack: [BH, GRABP, 0.06, 0.8, 0],

  // ---- Tangent (draws doors and panes with a floating set square): precise, ruled lines
  squareCorner: [LH, STRAIGHT, 0.03, 0.6, 0], squareThrust: [RH, STRAIGHT, 0.08, 0.8, F_STEP], squareSwipe: [LH, SWING, 0.04, 0.8, 0],
  squareRise: [RH, UPPER, 0.02, 1.1, F_RISE], squareRule: [RH, STRAIGHT, 0.14, 1.1, F_STEP], squareBackhand: [LH, BACKH, 0.04, 1.1, 0],
  groundLine: [RH, STRAIGHT, 0.04, 1.0, F_LOW], doorEntrance: [SHO, CHARGE, 0.12, 1.1, F_GLOW], airPanePush: [BH, PALM, 0, 0.9, F_OPEN | F_GLOW],
  airSquareDrop: [RH, DOWN, 0, 1.1, 0], airSquareTurn: [RH, SWING, 0, 0.8, 0], squareFlick: [LH, STRAIGHT, 0.02, 0.4, 0],
  paneRaise: [BH, LIFT, 0, 0.7, F_OPEN | F_GLOW], lowTap: [LF, KICK, 0.02, 0.4, 0], lintelHop: [BH, DOWN, 0.04, 1.0, F_HOP | F_GLOW],
  panePair: [LH, PALM, 0.04, 0.7, F_TWO | F_OPEN | F_GLOW], paneShatter: [BH, PALM, 0.04, 1.0, F_OPEN | F_GLOW], floorLine: [RH, UNDER, 0.02, 0.8, F_LOW],
  windowShove: [BH, PORTAL, 0.06, 1.2, F_OPEN | F_GLOW], gableRaise: [BH, LIFT, 0, 1.1, F_OPEN | F_GLOW | F_RISE],
  elevationRise: [RH, UPPER, 0.02, 1.1, F_OPEN | F_GLOW | F_RISE], airPaneDrop: [BF, STOMP, 0, 1.0, F_GLOW], airPaneUp: [BH, LIFT, 0, 0.9, F_OPEN | F_GLOW],
  paneDraw: [BH, PORTAL, 0.04, 1.2, F_OPEN | F_GLOW], paneBreak: [BH, PORTAL, 0.02, 1.0, F_GLOW], bindDraw: [RH, SIDE, 0.04, 1.0, F_GLOW],
  keystoneRise: [BH, LIFT, 0, 1.3, F_RISE | F_GLOW | F_OPEN], thresholdDraw: [RH, AIM, 0, 1.0, F_LOW | F_GLOW], cantileverRule: [LH, AIM, 0, 1.2, F_GLOW],
  airPaneBreak: [RH, DOWN, 0, 1.0, F_GLOW], superEveryDoor: [BH, SPIN, 0, 1.5, F_GLOW | F_OPEN], superVanishing: [RH, AIM, 0, 1.4, F_GLOW | F_LOW],
  traitDrawDoor: [BH, PORTAL, 0, 0.7, F_GLOW | F_OPEN], traitStepThrough: [BODY, BRACE, 0, 0.6, F_GLOW | F_OPEN], vowTangent: [RH, PALM, 0.12, 1.2, F_OPEN | F_GLOW],
  doorThrowForward: [BH, GRABP, 0.06, 0.8, F_GLOW], doorThrowBack: [BH, GRABP, 0.06, 0.8, F_GLOW],

  // ---- Caber (rage giant): huge committed swings, the floor shakes
  giantSwing: [RH, SWING, 0.06, 1.3, 0], braceHook: [LH, HOOK, 0.04, 1.0, 0], giantUppercut: [RH, UPPER, 0.04, 1.3, F_DIP],
  giantHammerFist: [RH, DOWN, 0.04, 1.3, 0], timberChop: [BH, DOWN, 0.06, 1.4, 0], giantSweep: [RF, SWEEP, 0, 1.2, 0],
  giantShoulder: [SHO, CHARGE, 0.14, 1.4, F_STEP], airCairnDrop: [BH, DOWN, 0, 1.3, 0], airBackhandGiant: [RH, BACKH, 0, 1.1, 0],
  braceKnock: [LH, STRAIGHT, 0.04, 0.6, 0], giantHandUp: [RH, PALM, 0.02, 0.9, F_RISE | F_OPEN], toePoke: [LF, KICK, 0.02, 0.5, 0],
  overhandClout: [RH, DOWN, 0.08, 1.3, F_STEP], giantLeftRight: [LH, HOOK, 0.04, 1.1, F_TWO], slidingBoot: [LF, SWEEP, 0, 1.1, F_SLIDE],
  tugPull: [BH, PULL, 0.04, 1.2, 0], airRockfall: [BF, STOMP, 0, 1.3, 0], airOverhandClout: [BH, DOWN, 0, 1.2, 0],
  caberToss: [BH, THROWP, 0.04, 1.5, 0], upSheGoes: [BH, UPPER, 0.02, 1.4, F_RISE | F_DIP | F_GLOW], heaveGrab: [BH, GRABP, 0.06, 1.3, 0],
  stonePut: [RH, THROWP, 0.02, 1.3, 0], cairnStomp: [RF, STOMP, 0, 1.5, F_GLOW], glenCharge: [SHO, CHARGE, 0.2, 1.5, F_GLOW],
  superMuirTemper: [LH, HOOK, 0.06, 1.5, F_TWO | F_GLOW], superNineteen: [BH, GRABP, 0.1, 1.5, F_GLOW], traitGritTeeth: [BODY, BRACE, 0, 1.0, F_GLOW],
  traitBoilOver: [BODY, BURST, 0, 1.4, F_GLOW], vowCaber: [RH, PALM, 0.12, 1.2, F_GLOW | F_OPEN],
  giantThrowForward: [BH, GRABP, 0.06, 1.0, 0], giantThrowBack: [BH, GRABP, 0.06, 1.0, 0],

  // ---- Ossuary (bone blades past the fists): hunched, raking, hauling
  clawPoke: [LH, STRAIGHT, 0.04, 0.5, 0], clawReach: [RH, STRAIGHT, 0.1, 0.9, F_STEP], clawUppercut: [RH, UPPER, 0.04, 1.2, F_DIP],
  anchorDrop: [BH, DOWN, 0.04, 1.2, 0], clawRakeWide: [BH, SWING, 0.06, 1.2, 0], clawHaul: [BH, PULL, 0.04, 1.2, 0],
  clawLow: [RH, CLAW, 0.03, 0.9, F_LOW], airClaws: [BH, CLAW, 0, 1.0, 0], airClawSpin: [BH, SPIN, 0, 0.8, 0],
  boneFlick: [LH, BACKH, 0.02, 0.6, 0], clawDrop: [RH, CLAW, 0.06, 1.1, F_HOP], takeTheHit: [BH, CLAW, 0.02, 1.0, 0],
  risingClaws: [BH, LIFT, 0, 1.2, F_RISE], dredgeDrag: [RH, PULL, 0.02, 1.1, 0], undertowDrag: [RH, PULL, 0.04, 1.2, F_LOW],
  clawDive: [BH, CLAW, 0.1, 1.3, F_HOP], superRequiem: [LH, CLAW, 0.08, 1.5, F_TWO | F_GLOW], traitHeal: [BODY, BRACE, 0, 0.6, F_GLOW],
  traitBerserk: [BODY, BURST, 0, 1.3, F_GLOW], vowClaw: [RH, STRAIGHT, 0.12, 1.2, F_GLOW],

  // ---- Redline (speedster): almost no wind-up, everything leans forward
  quickTap: [LH, STRAIGHT, 0.02, 0.3, 0], quickTapTriple: [LH, STRAIGHT, 0.08, 0.5, F_STEP], fullLockKick: [RF, KICK, 0.02, 1.2, 0],
  spinOutKick: [RF, KICK, 0.02, 1.2, F_SPIN], slingshot: [SHO, CHARGE, 0.14, 1.2, F_STEP], corkscrew: [RF, KICK, 0, 0.9, F_SPIN],
  speedBump: [LF, DOWN, 0.04, 1.0, F_HOP], driftSlide: [LF, SWEEP, 0, 1.1, F_SLIDE], spinOutSweep: [RF, SWEEP, 0, 1.2, F_SPIN],
  speedRush: [RH, STRAIGHT, 0.2, 1.2, F_TWO | F_STEP], apexKnee: [RK, KNEE, 0.02, 1.3, F_RISE], flipKick: [LF, FLIP, 0, 1.2, F_FLIPF],
  lapFlurry: [LH, STRAIGHT, 0.04, 0.9, F_TWO], burnoutSpin: [BH, SPIN, 0, 1.0, 0], superPitLane: [RH, STRAIGHT, 0.12, 1.5, F_TWO | F_GLOW],
  traitRev: [RF, STOMP, 0, 0.6, 0], traitVent: [BODY, BURST, 0, 0.7, 0], vowGrid: [SHO, CHARGE, 0.14, 1.2, F_GLOW],

  // ---- Glasswing / Carillon (bells on lines, hip reels): flicks and swings from the wrist, acrobatic legs
  bellHook: [LH, HOOK, 0.04, 0.6, 0], climberKick: [LF, KICK, 0.04, 0.8, 0], swingHeel: [RF, KICK, 0.02, 0.9, F_SPIN],
  ropeUppercut: [RH, UPPER, 0.04, 1.0, F_DIP | F_RISE], clapperStrike: [RH, DOWN, 0.04, 0.9, 0], bellLine: [RH, WHIP, 0.04, 0.9, F_LOW],
  bellLineBack: [RH, BACKH, 0.02, 1.0, 0], lineSweep: [RH, WHIP, 0, 0.9, F_LOW], swingIn: [BF, KICK, 0.1, 1.1, F_HOP],
  airBell: [RH, WHIP, 0, 0.8, 0], airBellDrop: [BH, DOWN, 0, 1.0, 0], airBackBell: [RH, BACKH, 0, 0.9, 0],
  bellFlick: [RH, WHIP, 0.02, 0.5, 0], bellOverhead: [RH, UNDER, 0, 0.8, F_RISE], heelTap: [LF, STOMP, 0.02, 0.4, 0],
  leapfrogKick: [BF, STOMP, 0.08, 1.0, F_HOP], doubleClapper: [LH, STRAIGHT, 0.04, 0.8, F_TWO], slideUnder: [LF, SWEEP, 0, 1.0, F_SLIDE],
  dropkick: [BF, KICK, 0.12, 1.2, F_HOP], spireKick: [LF, KICK, 0, 1.1, F_RISE], lowSwing: [BF, SWEEP, 0, 1.2, F_SLIDE],
  airBellDropDown: [BH, DOWN, 0, 1.1, 0], airUpwardClapper: [RH, UNDER, 0, 0.9, F_RISE], clapperThrow: [RH, THROWP, 0.02, 1.0, 0],
  zipKick: [LF, KICK, 0.2, 1.2, F_HOP], steepleRise: [RK, KNEE, 0, 1.2, F_RISE], snareLay: [RH, UNDER, 0.02, 0.7, F_LOW],
  swingKick: [BF, KICK, 0, 1.1, 0], bellRopeToss: [RH, WHIP, 0.04, 1.2, F_SPIN], superFullPeal: [RH, WHIP, 0.06, 1.5, F_TWO | F_GLOW],
  superSevenSpires: [BF, STOMP, 0, 1.5, F_GLOW], traitSwingOut: [BF, KICK, 0.1, 1.0, F_HOP], traitZipUp: [RH, CATCH, 0, 0.6, F_RISE],
  traitPitchLine: [RH, WHIP, 0, 0.6, F_LOW], vowCarillon: [RH, PALM, 0.12, 1.2, F_GLOW | F_OPEN],
  lineThrowForward: [BH, GRABP, 0.06, 1.0, 0], lineThrowBack: [BH, GRABP, 0.06, 1.0, 0],

  // ---- Velvet Hammer (boxer with a steam-piston maul): boxing hands, two-handed maul arcs
  tripleJab: [LH, STRAIGHT, 0.06, 0.4, F_TWO | F_STEP], maulPush: [BH, PALM, 0.1, 0.9, F_STEP], shortHook: [LH, HOOK, 0.02, 0.7, 0],
  boxerUppercut: [RH, UPPER, 0.04, 1.1, F_DIP], maulOverhead: [BH, DOWN, 0.04, 1.2, 0], maulLong: [BH, SWING, 0.08, 1.3, 0],
  maulBackhand: [BH, BACKH, 0.02, 1.2, 0], shinKick: [LF, STOMP, 0.04, 0.6, 0], risingHook: [LH, HOOK, 0.02, 1.0, F_RISE],
  maulSweep: [BH, SWING, 0.02, 1.2, F_LOW], cornerRush: [SHO, CHARGE, 0.16, 1.2, F_STEP], airHammerFist: [BH, DOWN, 0, 1.1, 0],
  airBackElbow: [RE, ELBOW, 0, 0.9, F_SPIN], airTurnHook: [LH, HOOK, 0, 0.9, F_TWO], slipCross: [RH, STRAIGHT, 0.06, 0.9, F_DIP],
  liverShot: [LH, HOOK, 0.03, 0.9, F_DIP], bigHook: [LH, HOOK, 0.06, 1.3, 0], overhandRight: [RH, DOWN, 0.06, 1.2, F_STEP],
  crouchHook: [LH, HOOK, 0.02, 0.9, F_RISE], stiffJab: [LH, STRAIGHT, 0.1, 0.6, 0], leanBackJab: [LH, UPPER, 0, 0.6, 0],
  maulToeTap: [BH, DOWN, 0.02, 0.6, F_LOW], haftRise: [BH, LIFT, 0.02, 0.9, F_RISE], overTheTop: [RH, DOWN, 0.08, 1.2, F_STEP],
  oneTwo: [LH, STRAIGHT, 0.04, 0.7, F_TWO], pistonDrive: [BH, STRAIGHT, 0.16, 1.3, F_STEP | F_GLOW], airDoubleFist: [BH, DOWN, 0, 1.1, 0],
  airUpwardHook: [RH, UPPER, 0, 0.9, F_RISE], maulThrow: [BH, THROWP, 0.04, 1.4, F_SPIN], thunderclapPoint: [RH, AIM, 0, 0.9, F_GLOW],
  stormUppercut: [RH, UPPER, 0.04, 1.4, F_DIP | F_RISE | F_GLOW], maulSlam: [BH, DOWN, 0.04, 1.5, F_GLOW], thunderDive: [RH, STRAIGHT, 0, 1.3, F_GLOW],
  stormRush: [LH, HOOK, 0.24, 1.3, F_STEP | F_GLOW], superLastRound: [LH, STRAIGHT, 0.1, 1.5, F_TWO | F_GLOW], superTenCount: [RH, CAST, 0, 1.5, F_RISE | F_GLOW],
  traitMaulRecall: [LH, CATCH, 0, 0.7, F_OPEN], traitStormCharge: [BODY, BRACE, 0, 1.0, F_GLOW], traitRideLightning: [BODY, BURST, 0, 1.3, F_GLOW | F_RISE],
  vowVelvet: [RH, STRAIGHT, 0.08, 1.1, F_GLOW], clinchThrowForward: [BH, GRABP, 0.06, 1.0, 0], clinchThrowBack: [BH, GRABP, 0.06, 1.0, 0],

  // ---- Tremolo (flyer with a great tuning fork): thrusts and chops with the fork, notes cast from its tines
  forkPoke: [LH, STRAIGHT, 0.04, 0.5, 0], forkThrust: [BH, STRAIGHT, 0.1, 1.0, F_STEP], forkSwing: [RH, SWING, 0.04, 0.8, 0],
  forkShear: [RH, DOWN, 0.04, 1.0, 0], forkSwingWide: [BH, SWING, 0.06, 1.2, 0], forkSwingFull: [BH, BACKH, 0.02, 1.2, F_SPIN],
  forkRise: [BH, UPPER, 0.02, 1.1, F_RISE], spanCharge: [BH, FLY, 0.14, 1.1, F_HOVER], airForkDown: [BH, DOWN, 0, 1.1, 0],
  airForkSpin: [BH, SPIN, 0, 0.9, 0], forkHammer: [BH, DOWN, 0.06, 1.2, F_HOP], forkBrace: [BH, PALM, 0.06, 1.0, 0],
  forkSweep: [BH, SWING, 0, 1.1, F_LOW], airForkPlumb: [BH, DOWN, 0, 1.2, 0], airForkHeatNote: [BH, BEAM, 0, 1.1, F_GLOW],
  forkHeatNote: [BH, BEAM, 0.02, 1.2, F_GLOW], forkFrostNote: [BH, GROUND, 0, 1.1, F_GLOW], forkLift: [BH, UPPER, 0, 1.3, F_RISE | F_GLOW],
  forkHoldNote: [RH, CAST, 0.02, 0.8, F_GLOW], forkLoadTest: [BH, GRABP, 0.06, 1.2, F_RISE], forkKeystone: [BH, DOWN, 0.04, 1.3, F_HOP | F_GLOW],
  superEveryStone: [BH, CAST, 0.06, 1.5, F_GLOW], traitTakeOff: [BODY, BRACE, 0, 0.7, F_GLOW | F_RISE], traitLand: [BODY, BRACE, 0, 0.6, 0],
  traitStrikeFork: [RH, PALM, 0.02, 0.5, F_GLOW], vowFork: [RH, CATCH, 0, 0.8, F_GLOW],

  // ---- Tin Prophet (clockwork automaton): locked-arm sweeps, palms like mallets, bellows lurches
  palmThrust: [RH, PALM, 0.08, 0.9, 0], doublePalmDrop: [BH, DOWN, 0.04, 1.1, F_OPEN], armSweep: [RH, SWING, 0.04, 1.2, F_OPEN],
  armSweepBack: [LH, BACKH, 0.02, 1.1, F_OPEN], bellowsRam: [SHO, CHARGE, 0.16, 1.2, F_GLOW], airPendulum: [BF, SWEEP, 0, 0.9, 0],
  clapperDrop: [RH, DOWN, 0.08, 1.2, F_STEP], bronzeGuard: [BODY, BRACE, 0.04, 1.0, 0], counterweightSweep: [RF, SWEEP, 0, 1.2, F_SPIN],
  lampFlame: [RH, BREATH, 0.02, 1.1, F_OPEN | F_GLOW], masonPalm: [RH, PALM, 0.12, 1.3, F_STEP], clapperSwing: [RH, UPPER, 0.02, 1.3, F_RISE],
  bellowsRise: [RH, UPPER, 0.02, 1.4, F_RISE | F_DIP | F_GLOW], tollStomp: [RF, STOMP, 0, 1.4, F_GLOW], belfryCarry: [BH, GRABP, 0.06, 1.3, F_RISE],
  hourHandSweep: [RH, SWING, 0.02, 1.2, F_OPEN | F_GLOW], traitArmSwap: [BH, BRACE, 0, 0.6, 0], traitBellows: [BODY, BURST, 0, 1.0, F_RISE],
  vowClockwork: [RH, CATCH, 0, 0.8, F_GLOW],

  // ---- Bramble and Burr (archer with a bicycle bow and a mechanical bird): bow as a club, arrows drawn and loosed
  bowPoke: [LH, STRAIGHT, 0.04, 0.5, 0], bowButt: [BH, STRAIGHT, 0.06, 0.8, 0], bowSwing: [RH, SWING, 0.04, 0.8, 0],
  bootStomp: [RF, STOMP, 0.02, 1.0, 0], bowSwingWide: [BH, SWING, 0.06, 1.1, 0], bowSwingBack: [BH, BACKH, 0.02, 1.0, 0],
  airBowSlam: [BH, DOWN, 0, 1.1, 0], bowBell: [RH, UPPER, 0, 0.7, F_RISE], bowGuard: [BH, PALM, 0.04, 0.9, 0],
  panniersSwing: [RH, SWING, 0.04, 1.1, F_SPIN], bowLoose: [BH, AIM, 0, 0.9, F_RECOIL], bowLooseDown: [BH, AIM, 0, 0.9, F_RECOIL | F_LOW],
  bowLooseUp: [BH, AIM, 0, 0.9, F_RECOIL | F_RISE], chainWhirl: [RH, WHIP, 0, 1.1, F_RISE], superNinthLine: [BH, AIM, 0, 1.5, F_GLOW | F_RECOIL],
  traitPointFetch: [RH, AIM, 0, 0.6, F_OPEN | F_LOW], traitPointSnatch: [RH, AIM, 0, 0.6, F_OPEN], traitCallBack: [LH, CATCH, 0, 0.5, F_RISE | F_OPEN],
  traitMendBurr: [LH, CATCH, 0, 0.6, 0], vowSpoke: [RH, PALM, 0.06, 1.0, F_GLOW | F_RISE],

  // ---- Mirrorjack (shape-shifter in a coat of steel scales): stretched limbs, coat flares, showman's bows
  stretchJab: [LH, STRAIGHT, 0.06, 0.6, 0], stretchUppercut: [RH, UPPER, 0.02, 1.0, F_RISE], stretchSweep: [RH, SWING, 0.04, 1.1, 0],
  coatTurn: [LH, BACKH, 0.02, 1.1, F_SPIN], airStretchDown: [RH, DOWN, 0, 1.0, 0], airCoatSpin: [BH, SPIN, 0, 0.9, 0],
  hatTrick: [RH, DOWN, 0.04, 1.0, F_OPEN], coatGuard: [BODY, BRACE, 0.04, 0.9, 0], coatRipple: [BH, CAST, 0.02, 1.0, F_GLOW],
  doubleTake: [RH, PALM, 0.04, 0.8, F_OPEN], encore: [RH, STRAIGHT, 0.08, 1.1, F_STEP], pickpocketLift: [BH, GRABP, 0.06, 1.0, F_SPIN],
  stretchOverhead: [RH, DOWN, 0.02, 1.3, 0], superHallOfMirrors: [RH, STRAIGHT, 0.1, 1.5, F_TWO | F_GLOW], traitMirror: [BODY, BRACE, 0, 0.6, F_GLOW | F_OPEN],
  traitQuickChange: [BODY, BURST, 0, 0.9, F_GLOW], vowBow: [RH, PALM, 0.04, 0.9, F_GLOW | F_OPEN | F_DIP],

  // ---- Svalla (ice climber with an ice axe and crampons): pecks, hooks and chops, stamps that crack the floor
  axeHandle: [RH, STRAIGHT, 0.04, 0.6, 0], axeHook: [RH, HOOK, 0.04, 0.8, 0], axeUpPick: [RH, UPPER, 0.02, 1.0, F_DIP],
  axeSwing: [BH, SWING, 0.06, 1.2, 0], axeBackSwing: [BH, BACKH, 0.02, 1.1, 0], cramponKick: [LF, KICK, 0.02, 0.7, F_LOW],
  iceSkateRam: [SHO, CHARGE, 0.2, 1.2, F_SLIDE], airAxeDrop: [RH, DOWN, 0, 1.1, 0], axePick: [RH, STRAIGHT, 0.08, 0.7, F_STEP],
  axeHammer: [RH, DOWN, 0.06, 1.1, F_HOP], iceSweep: [RF, SWEEP, 0, 1.1, F_SPIN], iceSpikeCall: [RH, GROUND, 0.02, 1.0, F_GLOW],
  iceWallRise: [BH, LIFT, 0.02, 1.2, F_RISE | F_GLOW], frostBreathAxe: [RH, BREATH, 0, 1.0, F_GLOW], crevasseStamp: [RF, STOMP, 0, 1.4, F_GLOW],
  axeLeap: [RH, DOWN, 0.1, 1.3, F_HOP], superWhiteout: [BH, CAST, 0, 1.5, F_GLOW], traitSpreadIce: [RH, GROUND, 0, 0.9, F_GLOW],
  traitRimeArmour: [BODY, BRACE, 0, 1.0, F_GLOW], vowIceAxe: [BH, GROUND, 0, 0.8, F_GLOW],

  // ---- The Regent (moon-crowned tyrant): barely moves; long palms, mantle sweeps, everything unhurried
  fingerFlick: [LH, STRAIGHT, 0.02, 0.3, F_OPEN], longPalm: [LH, PALM, 0.04, 0.6, 0], judgementPalm: [RH, DOWN, 0.02, 1.1, F_OPEN],
  mantleSweep: [BH, SWING, 0.02, 1.2, F_OPEN], trainSweep: [RF, SWEEP, 0, 1.0, F_SPIN], procession: [BODY, FLY, 0.12, 1.0, F_HOVER],
  airMantleSpin: [BH, SPIN, 0, 0.9, F_OPEN], mantleWall: [BODY, BRACE, 0.04, 1.0, 0], moonThrow: [RH, THROWP, 0.02, 1.0, F_GLOW],
  moonOrbit: [BH, CAST, 0, 0.9, F_GLOW | F_RISE], eclipseRise: [RH, LIFT, 0, 1.1, F_OPEN | F_GLOW], edictWrite: [RH, AIM, 0, 0.6, F_GLOW],
  kneelGrab: [RH, GRABP, 0.06, 1.2, F_OPEN], titheCall: [RH, CAST, 0, 1.0, F_RISE | F_GLOW], superNineMoons: [RH, CAST, 0, 1.5, F_RISE | F_GLOW],
  traitDecree: [RH, PALM, 0, 0.7, F_GLOW | F_OPEN], vowCrown: [RH, CATCH, 0, 0.8, F_GLOW | F_RISE],

  // ---- shared additions
  dustCanister: [RH, UNDER, 0.02, 0.8, 0], handspringStrike: [BF, ROLL, 0, 1.1, F_FLIPF],
};
// two-handed spear: the rear hand rides the haft behind the lead hand
const SPEAR = new Set(['spearThrust', 'spearThrustLong', 'spearLow', 'spearLift', 'spearDoubleThrust', 'spearLowLunge', 'spearLunge',
  'risingAria', 'superActThree', 'airSpearDown', 'airSpearPlunge', 'airSpearDive', 'spearChopLeap', 'leapingSlam', 'haftHammer']);
// throws that lift the victim and slam them down in front
const SLAM_THROWS = new Set(['grabSlam', 'superGrab', 'heaveThrow', 'heaveGrab', 'lineThrowForward', 'superNineteen', 'tkThrowLift', 'chainGrab', 'superMastFire']);
// Other names that reuse a shared motion. Keep in step with combat's anim list (docs/combat.md section 22).
const ALIASES = {
  castDown: 'castForward', castRoll: 'castForward', chainCast: 'castForward', drumArc: 'overheadSmash',
  drumHammer: 'hammerFist', drumRaise: 'palmHigh', gateLift: 'uppercut', gatePush: 'palmPush', gateRise: 'risingShoulder',
  shutterBrace: 'traitBrace', shutterRam: 'shoulderCharge', shutterSwing: 'swingWide', sirenWail: 'traitBurst',
  slotJab: 'jabLong', superShutters: 'superWave', traitRollUp: 'traitPull', traitShutter: 'castUp', vowKey: 'vowPalm',
  airThrow: 'throwRock', overheadStick: 'overheadChop', pulseRing: 'traitBurst', risingCrash: 'risingUppercut', runOverhead: 'overheadSmash',
  runSlide: 'slide', shuffleKick: 'lowKick', stickCrash: 'hookHeavy', stickDouble: 'doubleHook', stickRoll: 'doubleHook',
  superSolo: 'superWave', repulsor: 'palmBlast', heatBeam: 'eyeBeam', webShot: 'lineShot', clawSlash: 'clawSwipe',
};
for (const k in ALIASES) if (!STYLES[k] && STYLES[ALIASES[k]]) STYLES[k] = STYLES[ALIASES[k]];
export const KNOWN_ANIMS = Object.keys(STYLES);
const PATH_NAMES = ['', 'straight', 'hook', 'upper', 'down', 'swing', 'backhand', 'palm', 'sweep', 'kick', 'knee', 'elbow', 'charge', 'cast',
  'grab', 'stomp', '', 'throw', 'burst', 'brace', 'splash', 'pull', 'beam', 'aim', 'under', 'side', 'ground', 'lift', 'portal', 'whip',
  'claw', 'fly', 'spin', 'flip', 'roll', 'rise', 'breath', 'catch'];
const LIMB_NAMES = ['', 'leadHand', 'rearHand', 'bothHands', 'leadFoot', 'rearFoot', 'leadKnee', 'rearKnee', 'leadElbow', 'rearElbow', 'shoulder', 'body', 'bothFeet', 'head'];
/** Readable description of an anim id's motion (tests, docs): { limb, path, flags } or null. */
export function animInfo(anim) {
  const st = STYLES[anim];
  return st ? { limb: LIMB_NAMES[st[0]], path: PATH_NAMES[st[1]], lunge: st[2], power: st[3], flags: st[4] } : null;
}

// keyword guesses for anim ids the animator has no motion for yet (new fighters land often)
const KEYWORDS = [
  ['super', 'superWave'], ['vow', 'vowPalm'], ['trait', 'traitBurst'], ['brace', 'traitBrace'], ['beam', 'beamLong'], ['blast', 'palmBlast'],
  ['claw', 'clawSwipe'], ['shield', 'shieldBash'], ['portal', 'portalCast'], ['fly', 'flyDash'], ['whip', 'chainWhip'], ['lash', 'vineLash'],
  ['sweep', 'sweep'], ['slide', 'slide'], ['air', 'airPunch'], ['overhead', 'overheadSmash'], ['ram', 'shoulderCharge'],
  ['charge', 'shoulderCharge'], ['rising', 'risingUppercut'], ['up', 'uppercut'], ['lift', 'uppercut'], ['thrust', 'straightLong'],
  ['poke', 'jabLong'], ['swing', 'swingWide'], ['twirl', 'swingWide'], ['spin', 'sweepSpin'], ['drag', 'pullBack'], ['pull', 'pullBack'],
  ['push', 'palmPush'], ['lob', 'castUp'], ['spray', 'castForward'], ['cast', 'castForward'], ['rope', 'castForward'],
  ['pour', 'castForward'], ['throw', 'throwForward'], ['toss', 'gasCanister'], ['low', 'lowKick'], ['kick', 'lowKick'], ['knee', 'knee'], ['elbow', 'elbow'],
  ['hammer', 'hammerFist'], ['slam', 'overheadSmash'], ['snip', 'jab'], ['jab', 'jab'], ['hook', 'hook'], ['palm', 'palmHigh'],
];
function guessByName(anim) {
  const a = (anim || '').toLowerCase();
  if (!a) return null;
  for (let i = 0; i < KEYWORDS.length; i++) if (a.indexOf(KEYWORDS[i][0].toLowerCase()) >= 0 && STYLES[KEYWORDS[i][1]]) return STYLES[KEYWORDS[i][1]];
  return null;
}
function guessStyle(move) {
  const inp = (move.input || move.id || '') + '';
  const air = (move.from && move.from.indexOf('air') >= 0) || inp.indexOf('j.') === 0;
  if (move.anim) {
    const g = guessByName(move.anim);
    if (g && !(air && g === STYLES.lowKick)) return g;
  }
  const low = inp.indexOf('2') === 0 || inp.indexOf('1') === 0 || inp.indexOf('3') === 0;
  const H = inp.indexOf('H') >= 0, M = inp.indexOf('M') >= 0;
  if (move.kind === 'throw') return STYLES.throwForward;
  if (move.kind === 'super') return STYLES.superWave;
  if (move.projectile) return STYLES.castForward;
  if (air) return H ? STYLES.airHammer : M ? STYLES.airElbow : STYLES.airKnee;
  if (low) return H ? STYLES.sweep : M ? STYLES.lowKick : STYLES.lowJab;
  return H ? STYLES.hookHeavy : M ? STYLES.cross : STYLES.jab;
}

// ---------------------------------------------------------------- compile (load time)

const MAX_BEATS = 12;

/** Body-space strike point (1.8 m scale) of a hitbox: the part of the box the limb drives into. */
function strikePoint(box, sc, out) {
  let tx = (box[0] + box[2] * 0.85) / 100, ty = (box[1] + box[3] * 0.5) / 100;
  if (box[0] + box[2] <= 10) tx = (box[0] + box[2] * 0.15) / 100; // behind (back kick)
  out[0] = tx / sc; out[1] = ty / sc;
}

/**
 * Arm paths: write chamber (K1), strike (K2) and follow-through (K3) for the hand(s) of `limb`.
 * K0 is the base. (tx, ty) = body-space strike point.
 */
function buildArms(K0, K1, K2, K3, limb, path, tx, ty, pw, flags, lunge, air, crouch, anim, sc) {
  // striking hand(s) go to absolute body-space targets; the guard hand rides with the body
  for (const K of [K1, K2, K3]) {
    K[P_HFOL] = 0;
    K[P_HLY] += K0[P_HY]; K[P_HRY] += K0[P_HY];
  }
  const hand = limb === LH ? P_HLX : P_HRX, other = limb === LH ? P_HRX : P_HLX;
  const shp = limb === LH ? P_SHL : P_SHR;
  const elb = limb === LH ? P_ELL : P_ELR;
  const fistIx = limb === LH ? P_FISTL : P_FISTR;
  const zs = limb === LH ? -1 : 1;
  const hz = limb === LH ? -0.05 : 0.06;
  const reach = 0.14 / sc;
  const open = (flags & F_OPEN) !== 0;
  const both = limb === BH;
  switch (path) {
    case STRAIGHT: case PALM: {
      const high = path === PALM && ty > 1.5;
      K1[hand] = 0.1; K1[hand + 1] = (high ? 1.05 : Math.min(ty, 1.45)) + K0[P_HY] * 0.5; K1[hand + 2] = hz * 2;
      K2[hand] = tx - reach; K2[hand + 1] = ty - 0.02; K2[hand + 2] = hz * 0.4;
      K2[shp] = 0.07 * pw; K2[elb] = 0.15;
      K3[hand] = tx - reach - 0.08; K3[hand + 1] = ty - 0.04; K3[hand + 2] = hz;
      if (path === PALM) { K2[fistIx] = 0; K3[fistIx] = 0.3; if (high) { K2[P_CPITCH] -= 0.2; K2[P_NPITCH] -= 0.3; K2[P_HY] += 0.04; } }
      if (flags & F_RISE) { K2[P_FRY] += 0.04; K2[P_FRP] = -0.4; }
      if (both) {
        K2[P_HLX] = tx - reach; K2[P_HLY] = ty + 0.06; K2[P_HLZ] = -0.08;
        K2[P_HRX] = tx - reach - 0.02; K2[P_HRY] = ty - 0.06; K2[P_HRZ] = 0.08;
        K1[P_HLX] = 0.0; K1[P_HLY] = 1.2 + K0[P_HY]; K1[P_HLZ] = -0.2; K1[P_HRX] = -0.05; K1[P_HRY] = 1.15 + K0[P_HY]; K1[P_HRZ] = 0.22;
        K2[P_FISTL] = 0; K2[P_FISTR] = 0; K2[P_SHL] = 0.06; K2[P_SHR] = 0.06;
        if (anim === 'spearThrust' || anim === 'clap') { K2[P_FISTL] = anim === 'clap' ? 0 : 1; K2[P_FISTR] = K2[P_FISTL]; K2[P_HRX] = tx - reach - 0.3; K2[P_HRY] = ty - 0.1; }
        if (anim === 'clap') { K1[P_HLZ] = -0.55; K1[P_HRZ] = 0.55; K1[P_HLY] = ty + 0.1; K1[P_HRY] = ty + 0.1; K1[P_HLX] = 0.25; K1[P_HRX] = 0.25; K2[P_HRX] = tx - reach; K2[P_HRY] = ty; K2[P_HLZ] = -0.02; K2[P_HRZ] = 0.04; }
        copy(K3, K2); K3[P_HLX] -= 0.08; K3[P_HRX] -= 0.08;
      }
      if (air) { K2[P_HPITCH] += 0.15; }
      break;
    }
    case HOOK: {
      K1[hand] = 0.05; K1[hand + 1] = ty + 0.02; K1[hand + 2] = zs * 0.42;
      K1[P_ELUP] = 0.6; K2[P_ELUP] = 1; K3[P_ELUP] = 0.7;
      K2[hand] = tx - 0.16; K2[hand + 1] = ty; K2[hand + 2] = zs * 0.02;
      K2[elb] = 1; K1[elb] = 1;
      K2[P_HYAW] += (limb === LH ? 0.35 : 0.2) * pw; K2[P_CYAW] += (limb === LH ? 0.7 : 0.4) * pw;
      K3[hand] = tx - 0.3; K3[hand + 1] = ty - 0.05; K3[hand + 2] = -zs * 0.28;
      K3[P_HYAW] = K2[P_HYAW] + 0.15; K3[P_CYAW] = K2[P_CYAW] + 0.3; K3[elb] = 0.8;
      break;
    }
    case UPPER: {
      // dip low, drive up through the legs
      K1[P_HY] += -0.12 * pw; K1[P_CPITCH] += 0.15; K1[hand] = 0.12; K1[hand + 1] = 0.95 + K0[P_HY]; K1[hand + 2] = hz * 1.5;
      K2[P_HY] += 0.12 * pw; K2[P_CPITCH] -= 0.25; K2[hand] = tx - 0.12; K2[hand + 1] = ty + 0.22; K2[hand + 2] = hz * 0.3;
      K2[P_NPITCH] -= 0.25; K2[elb] = 0.05; K2[P_FRP] = -0.45; K2[P_FRY] += 0.03;
      if (flags & F_RISE) { K2[P_FRY] += 0.06; K2[P_FLP] = -0.3; }
      if (both) { K1[P_HLX] = 0.1; K1[P_HLY] = 0.9 + K0[P_HY]; K2[P_HLX] = tx - 0.14; K2[P_HLY] = ty + 0.25; K2[P_HLZ] = -0.06; K2[P_HRZ] = 0.08; }
      if (open) { K2[fistIx] = 0; if (both) { K2[P_FISTL] = 0; K2[P_FISTR] = 0; } }
      copy(K3, K2); K3[hand] = tx - 0.18; K3[hand + 1] = ty + 0.3; K3[P_CPITCH] = K2[P_CPITCH] - 0.05;
      break;
    }
    case DOWN: {
      // hammer / chop / smash: hand(s) high behind the head, then down through the target
      K1[hand] = -0.08; K1[hand + 1] = 1.95; K1[hand + 2] = hz; K1[P_CPITCH] -= 0.25; K1[P_HY] += 0.02; K1[elb] = 0.5;
      K2[hand] = tx - 0.12; K2[hand + 1] = Math.max(ty - 0.12, 0.25); K2[hand + 2] = hz * 0.3;
      K2[P_CPITCH] += 0.45 * pw; K2[P_HY] += -0.08 * pw; K2[P_HPITCH] += 0.2;
      copy(K3, K2); K3[hand] = tx - 0.2; K3[hand + 1] = Math.max(ty - 0.3, 0.2); K3[P_CPITCH] = K2[P_CPITCH] + 0.1; K3[P_HY] = K2[P_HY] - 0.03;
      if (both) {
        K1[P_HLX] = -0.05; K1[P_HLY] = 1.98; K1[P_HLZ] = 0.0; K1[P_HRX] = -0.08; K1[P_HRY] = 1.95; K1[P_HRZ] = 0.06;
        K2[P_HLX] = tx - 0.12; K2[P_HLY] = K2[hand + 1] + 0.03; K2[P_HLZ] = -0.02;
        K2[P_HRX] = tx - 0.14; K2[P_HRY] = K2[hand + 1]; K2[P_HRZ] = 0.04;
        copy(K3, K2); K3[P_HLY] -= 0.12; K3[P_HRY] -= 0.12; K3[P_CPITCH] += 0.1;
      }
      if (open) { K2[P_FISTL] = 0; K2[P_FISTR] = 0; K3[P_FISTL] = 0; K3[P_FISTR] = 0; }
      if (air) { K1[P_HPITCH] -= 0.25; K2[P_HPITCH] += 0.35; K3[P_HPITCH] += 0.4; }
      break;
    }
    case SWING: case BACKH: case PULL: {
      if (path === BACKH) {
        // spinning backfist: hips turn away, lead arm whips out from across the chest
        K1[hand] = 0.1; K1[hand + 1] = ty; K1[hand + 2] = 0.3; K1[P_HYAW] -= 0.5; K1[P_CYAW] -= 0.6;
        K2[hand] = tx - 0.1; K2[hand + 1] = ty; K2[hand + 2] = -0.18; K2[P_HYAW] -= 0.25; K2[P_CYAW] -= 0.5; K2[elb] = 1; K2[P_ELUP] = 0.6;
        copy(K3, K2); K3[hand] = tx - 0.2; K3[hand + 2] = -0.45; K3[P_CYAW] = K2[P_CYAW] - 0.2;
      } else if (path === PULL) {
        K1[hand] = 0.25; K1[hand + 1] = ty; K1[hand + 2] = -0.1;
        K2[hand] = tx - 0.08; K2[hand + 1] = ty; K2[hand + 2] = -0.05; K2[fistIx] = 0.3;
        copy(K3, K2); K3[hand] = 0.05; K3[hand + 1] = ty - 0.05; K3[hand + 2] = -0.2; K3[P_HX] -= 0.1; K3[P_CYAW] -= 0.4; K3[fistIx] = 1;
        if (both) {
          // both hands reach, then haul back to the hip (rug pull, line yank, bands)
          K1[P_HLX] = 0.3; K1[P_HLY] = ty + 0.05; K1[P_HLZ] = -0.14; K1[P_HRX] = 0.25; K1[P_HRY] = ty; K1[P_HRZ] = 0.12;
          K2[P_HLX] = tx - 0.08; K2[P_HLY] = ty + 0.04; K2[P_HLZ] = -0.06; K2[P_HRX] = tx - 0.14; K2[P_HRY] = ty - 0.02; K2[P_HRZ] = 0.07;
          K2[P_FISTL] = 0.4; K2[P_FISTR] = 0.4;
          copy(K3, K2); K3[P_HLX] = 0.0; K3[P_HRX] = -0.12; K3[P_HLY] = ty - 0.05; K3[P_HRY] = ty - 0.08; K3[P_HX] -= 0.12; K3[P_HY] -= 0.06;
          K3[P_CPITCH] -= 0.15; K3[P_FISTL] = 1; K3[P_FISTR] = 1;
        }
        if (open) { K1[fistIx] = 0; K2[fistIx] = 0; }
      } else {
        K1[hand] = -0.3; K1[hand + 1] = ty + 0.1; K1[hand + 2] = zs * 0.5; K1[P_CYAW] -= 0.4; K1[P_HYAW] -= 0.2; K1[elb] = 0.8;
        K2[hand] = tx - 0.1; K2[hand + 1] = ty; K2[hand + 2] = zs * 0.05; K2[P_CYAW] += 0.4 * pw; K2[elb] = 0.7;
        copy(K3, K2); K3[hand] = tx - 0.3; K3[hand + 1] = ty - 0.06; K3[hand + 2] = -zs * 0.5; K3[P_CYAW] = K2[P_CYAW] + 0.5; K3[P_HYAW] = K2[P_HYAW] + 0.25;
        if (both) {
          // two-handed swing (girder, two sticks): both hands together on the same arc
          K1[P_HLX] = -0.28; K1[P_HLY] = ty + 0.14; K1[P_HLZ] = 0.42; K1[P_HRX] = -0.32; K1[P_HRY] = ty + 0.08; K1[P_HRZ] = 0.5;
          K2[P_HLX] = tx - 0.12; K2[P_HLY] = ty + 0.04; K2[P_HLZ] = 0.0; K2[P_HRX] = tx - 0.2; K2[P_HRY] = ty - 0.02; K2[P_HRZ] = 0.08;
          copy(K3, K2); K3[P_HLX] = tx - 0.32; K3[P_HLZ] = -0.5; K3[P_HRX] = tx - 0.38; K3[P_HRZ] = -0.42; K3[P_CYAW] = K2[P_CYAW] + 0.5;
        }
        if (open) { K2[fistIx] = 0; K3[fistIx] = 0; }
        if (flags & F_LOW) { for (const K of [K1, K2, K3]) { K[P_HY] = Math.min(K[P_HY], crouch ? -0.45 : -0.35); K[P_CPITCH] += 0.25; } }
      }
      break;
    }
    case CAST: {
      const up = flags & F_RISE;
      K1[P_HLX] = -0.08; K1[P_HLY] = 1.12 + K0[P_HY]; K1[P_HLZ] = 0.02; K1[P_HRX] = -0.12; K1[P_HRY] = 1.05 + K0[P_HY]; K1[P_HRZ] = 0.16;
      K1[P_HY] -= 0.06; K1[P_CYAW] -= 0.3;
      if (up) {
        K2[P_HLX] = 0.25; K2[P_HLY] = 2.0; K2[P_HLZ] = -0.08; K2[P_HRX] = 0.2; K2[P_HRY] = 1.98; K2[P_HRZ] = 0.1; K2[P_CPITCH] -= 0.25; K2[P_NPITCH] -= 0.4;
      } else if (anim === 'traitPush' || anim === 'shardFan') {
        // both arms sweep outward: palms wide to the sides
        K2[P_HLX] = 0.45; K2[P_HLY] = 1.25; K2[P_HLZ] = -0.55; K2[P_HRX] = 0.45; K2[P_HRY] = 1.25; K2[P_HRZ] = 0.55;
      } else if (limb === RH) {
        // one hand: the other stays in guard
        K2[P_HRX] = tx; K2[P_HRY] = ty; K2[P_HRZ] = 0.05; K1[P_HLX] = K0[P_HLX]; K1[P_HLY] = K0[P_HLY] + K0[P_HY]; K1[P_HLZ] = K0[P_HLZ];
        K2[P_HLX] = K0[P_HLX] - 0.08; K2[P_HLY] = K0[P_HLY] + K0[P_HY] - 0.1; K2[P_HLZ] = K0[P_HLZ] - 0.08; K2[P_HY] -= 0.05;
      } else {
        K2[P_HLX] = tx; K2[P_HLY] = ty + 0.05; K2[P_HLZ] = -0.04; K2[P_HRX] = tx - 0.02; K2[P_HRY] = ty - 0.05; K2[P_HRZ] = 0.08;
        K2[P_HY] -= 0.08; K2[P_FLX] += 0.08;
      }
      K2[P_FISTL] = 0; K2[P_FISTR] = 0; K2[P_SHL] = 0.07; K2[P_SHR] = 0.07; K2[P_ELL] = 0.3; K2[P_ELR] = 0.3;
      if (limb === RH && !up) { K2[P_FISTL] = K0[P_FISTL]; K2[P_SHL] = 0; }
      copy(K3, K2); K3[P_HLX] -= 0.06; K3[P_HRX] -= 0.06;
      break;
    }
    case GRABP: {
      copy(K1, GRAB); K1[P_HLX] = 0.15; K1[P_HRX] = 0.12; K1[P_HY] -= 0.05; K1[P_HX] -= 0.03;
      copy(K2, GRAB); K2[P_HLX] = tx - 0.05; K2[P_HLY] = Math.min(ty, 1.4); K2[P_HRX] = tx - 0.07; K2[P_HRY] = Math.min(ty, 1.4) - 0.04;
      K2[P_HX] += lunge;
      copy(K3, K2); K3[P_HLX] -= 0.15; K3[P_HRX] -= 0.15; K3[P_HX] -= 0.04;
      if (air) { for (const K of [K1, K2, K3]) { K[P_FLOC] = 1; K[P_HY] = AIR_DROP; K[P_FLY] = AIR[P_FLY]; K[P_FRY] = AIR[P_FRY]; K[P_FLX] = AIR[P_FLX]; K[P_FRX] = AIR[P_FRX]; } }
      break;
    }
    case THROWP: {
      // overhand throw: hand cocked behind the head, released forward and down
      K1[hand] = -0.32; K1[hand + 1] = 1.78; K1[hand + 2] = 0.22; K1[P_CYAW] -= 0.45; K1[P_HYAW] -= 0.25; K1[P_CPITCH] -= 0.15; K1[elb] = 0.8; K1[P_ELUP] = 0.8;
      K2[hand] = 0.5; K2[hand + 1] = 1.42; K2[hand + 2] = 0.05; K2[P_CYAW] += 0.6; K2[P_HYAW] += 0.35; K2[P_CPITCH] += 0.3; K2[fistIx] = 0;
      copy(K3, K2); K3[hand] = 0.42; K3[hand + 1] = 0.95; K3[hand + 2] = -0.15; K3[P_CPITCH] = K2[P_CPITCH] + 0.2; K3[P_CYAW] = K2[P_CYAW] + 0.25;
      if (both) {
        K1[P_HLX] = -0.15; K1[P_HLY] = 1.95; K1[P_HLZ] = -0.08; K1[P_HRX] = -0.18; K1[P_HRY] = 1.92; K1[P_HRZ] = 0.12;
        K2[P_HLX] = 0.5; K2[P_HLY] = 1.6; K2[P_HLZ] = -0.08; K2[P_HRX] = 0.48; K2[P_HRY] = 1.56; K2[P_HRZ] = 0.1;
        copy(K3, K2); K3[P_HLY] -= 0.3; K3[P_HRY] -= 0.3;
      }
      break;
    }
    case BEAM: {
      // braced stance, hand(s) thrust along the beam, body leaning against the recoil
      const bx = tx, by = ty;
      K1[P_HLX] = -0.06; K1[P_HLY] = 1.12 + K0[P_HY]; K1[P_HLZ] = 0.04; K1[P_HRX] = -0.1; K1[P_HRY] = 1.08 + K0[P_HY]; K1[P_HRZ] = 0.14;
      K1[P_HY] -= 0.07; K1[P_CYAW] -= 0.35; K1[P_FISTL] = 0.6; K1[P_FISTR] = 0.6;
      for (const K of [K2, K3]) { K[P_FLX] += 0.07; K[P_FRX] -= 0.07; K[P_HY] -= 0.08; K[P_KNL] += 0.15; K[P_KNR] += 0.15; }
      if (limb === RH) {
        K2[P_HRX] = bx; K2[P_HRY] = by; K2[P_HRZ] = 0.06; K2[P_CYAW] += 0.25; K2[P_SHR] = 0.08; K2[P_ELR] = 0.1;
        K2[P_HLX] = 0.18; K2[P_HLY] = by - 0.12; K2[P_HLZ] = 0.0; // other hand braces the forearm
        K1[P_HLX] = K0[P_HLX]; K1[P_HLY] = K0[P_HLY] + K0[P_HY]; K1[P_HLZ] = K0[P_HLZ];
      } else {
        K2[P_HLX] = bx; K2[P_HLY] = by + 0.04; K2[P_HLZ] = -0.04; K2[P_HRX] = bx - 0.03; K2[P_HRY] = by - 0.04; K2[P_HRZ] = 0.07;
        K2[P_SHL] = 0.08; K2[P_SHR] = 0.08; K2[P_ELL] = 0.15; K2[P_ELR] = 0.15;
      }
      K2[P_FISTL] = open ? 0 : 1; K2[P_FISTR] = open ? 0 : 1;
      if (flags & F_RECOIL) { K2[P_HX] -= 0.05; K2[P_CPITCH] -= 0.12; K2[P_NPITCH] += 0.1; }
      if (flags & F_RISE) { K2[P_HLX] = 0.3; K2[P_HLY] = 2.0; K2[P_HRX] = 0.26; K2[P_HRY] = 1.96; K2[P_CPITCH] -= 0.3; K2[P_NPITCH] -= 0.45; }
      if (by < 0.6 && !air) { K2[P_CPITCH] += 0.3; K2[P_NPITCH] += 0.2; }
      copy(K3, K2); K3[P_HLX] -= 0.05; K3[P_HRX] -= 0.05; K3[P_HLY] -= 0.04; K3[P_HRY] -= 0.04;
      break;
    }
    case AIM: {
      // gun / grapple / bow: arm locked straight toward the aim point, the other supports; recoil on release
      let ax = tx, ay = ty;
      if (!(ax > 0.2)) { ax = 0.7; ay = 1.5; }
      if (flags & F_RISE) { ax = 0.42; ay = 2.05; } else if (flags & F_LOW) { ay = Math.min(ay, 0.55); }
      if (anim === 'grappleFire' || anim === 'lineZip') { ax = 0.55; ay = 1.95; }
      if (limb === BH && anim.indexOf('bow') >= 0) {
        // bow: lead arm out to the aim, rear hand draws to the cheek, then releases
        K1[P_HLX] = ax * 0.6 + 0.1; K1[P_HLY] = ay * 0.7 + 0.35; K1[P_HLZ] = -0.08; K1[P_HRX] = ax * 0.55; K1[P_HRY] = ay * 0.7 + 0.3; K1[P_HRZ] = -0.02;
        K2[P_HLX] = ax; K2[P_HLY] = ay; K2[P_HLZ] = -0.1; K2[P_HRX] = 0.05; K2[P_HRY] = 1.58 + (ay - 1.5) * 0.3; K2[P_HRZ] = 0.04;
        K2[P_ELR] = 1; K2[P_ELUP] = 0.4; K2[P_HYAW] += 0.3; K2[P_CYAW] += 0.3; K2[P_FISTR] = 0.6;
        copy(K3, K2); K3[P_HRX] = -0.12; K3[P_HRY] = K2[P_HRY] + 0.04; K3[P_HRZ] = 0.2; K3[P_FISTR] = 0;
      } else {
        const ah = limb === LH ? P_HLX : P_HRX, oh = limb === LH ? P_HRX : P_HLX;
        K1[ah] = 0.12; K1[ah + 1] = ay * 0.5 + 0.6; K1[ah + 2] = zs * 0.12;
        K2[ah] = ax; K2[ah + 1] = ay; K2[ah + 2] = zs * 0.02; K2[limb === LH ? P_ELL : P_ELR] = 0.05; K2[shp] = 0.09;
        if (limb === BH) { K2[P_HLX] = ax; K2[P_HLY] = ay + 0.03; K2[P_HLZ] = -0.04; K2[P_HRX] = ax - 0.06; K2[P_HRY] = ay - 0.04; K2[P_HRZ] = 0.05; }
        else { K2[oh] = ax * 0.55; K2[oh + 1] = ay * 0.85 + 0.1; K2[oh + 2] = -zs * 0.02; }
        K2[P_CYAW] += limb === LH ? -0.05 : 0.3; K2[P_HYAW] += 0.15;
        if (open) { K2[P_FISTL] = 0; K2[P_FISTR] = 0; }
        copy(K3, K2); K3[ah] -= 0.08; K3[ah + 1] += 0.14; K3[P_HX] -= 0.04; K3[P_CPITCH] -= 0.12;
        if (flags & F_RECOIL) { K3[ah + 1] += 0.06; K3[P_HX] -= 0.03; }
      }
      break;
    }
    case UNDER: {
      // underhand toss / bowl: hand swings from behind the hip forward, low or up
      const low = (flags & F_LOW) !== 0;
      for (const K of [K1, K2, K3]) if (low) { K[P_HY] = Math.min(K[P_HY], crouch ? -0.45 : -0.3); K[P_CPITCH] += 0.25; }
      K1[hand] = -0.35; K1[hand + 1] = low ? 0.45 : 0.78; K1[hand + 2] = zs * 0.28; K1[P_CYAW] -= 0.35; K1[P_HX] -= 0.04; K1[elb] = 0.2;
      K2[hand] = 0.48; K2[hand + 1] = low ? 0.32 : (flags & F_RISE ? 1.55 : 0.95); K2[hand + 2] = zs * 0.05; K2[P_CYAW] += 0.35; K2[P_HX] += 0.04; K2[fistIx] = 0;
      copy(K3, K2); K3[hand] = 0.4; K3[hand + 1] = K2[hand + 1] + 0.35; K3[hand + 2] = -zs * 0.05;
      break;
    }
    case SIDE: {
      // sidearm / frisbee: arm wound across the chest, whips out level
      K1[hand] = 0.06; K1[hand + 1] = 1.3; K1[hand + 2] = -zs * 0.32; K1[P_CYAW] += zs > 0 ? -0.55 : 0.4; K1[P_HYAW] -= 0.2; K1[elb] = 0.9; K1[P_ELUP] = 0.4;
      K2[hand] = 0.56; K2[hand + 1] = Math.min(Math.max(ty, 1.1), 1.45); K2[hand + 2] = zs * 0.06; K2[P_CYAW] += zs > 0 ? 0.45 : -0.15; K2[P_HYAW] += 0.25; K2[fistIx] = 0; K2[elb] = 0.3;
      copy(K3, K2); K3[hand] = 0.36; K3[hand + 2] = zs * 0.42; K3[P_CYAW] = K2[P_CYAW] + (zs > 0 ? 0.3 : -0.3);
      if (air) { K2[P_HPITCH] += 0.1; }
      break;
    }
    case GROUND: {
      // palm / fist driven into the floor
      const gx = tx > 0.25 && ty < 0.5 ? tx - 0.1 : 0.42;
      K1[hand] = 0.12; K1[hand + 1] = 1.55; K1[hand + 2] = hz; K1[P_HY] += 0.02; K1[P_CPITCH] -= 0.15;
      for (const K of [K2, K3]) { K[P_HY] = crouch ? -0.55 : -0.5; K[P_HPITCH] = 0.55; K[P_CPITCH] = 0.45; K[P_NPITCH] = -0.35; K[P_FRY] = 0.07; K[P_FRP] = -1.1; K[P_FRX] = -0.36; K[P_KNR] = 0.1; }
      K2[hand] = gx; K2[hand + 1] = 0.06; K2[hand + 2] = hz; K2[fistIx] = open ? 0 : 1;
      if (both) { K1[P_HLX] = 0.05; K1[P_HLY] = 1.8; K1[P_HRX] = 0.02; K1[P_HRY] = 1.78; K2[P_HLX] = gx; K2[P_HLY] = 0.06; K2[P_HLZ] = -0.12; K2[P_HRX] = gx - 0.04; K2[P_HRY] = 0.06; K2[P_HRZ] = 0.12; K2[P_FISTL] = open ? 0 : 1; K2[P_FISTR] = open ? 0 : 1; }
      copy(K3, K2); K3[P_HY] += 0.04;
      break;
    }
    case LIFT: {
      // telekinetic lift / rising sweep: palms low, then up past the shoulders
      for (const K of [K1, K2, K3]) { K[P_FISTL] = open ? 0 : 1; K[P_FISTR] = open ? 0 : 1; }
      K1[P_HLX] = 0.34; K1[P_HLY] = 0.72; K1[P_HLZ] = -0.14; K1[P_HRX] = 0.3; K1[P_HRY] = 0.7; K1[P_HRZ] = 0.16;
      K1[P_HY] -= 0.14; K1[P_CPITCH] += 0.3; K1[P_NPITCH] += 0.1;
      const top = clamp(Math.max(ty, 1.35) + 0.15, 1.4, 2.05);
      K2[P_HLX] = clamp(tx - 0.12, 0.15, 0.5); K2[P_HLY] = top; K2[P_HLZ] = -0.18; K2[P_HRX] = clamp(tx - 0.16, 0.12, 0.46); K2[P_HRY] = top - 0.04; K2[P_HRZ] = 0.2;
      K2[P_HY] += 0.02; K2[P_CPITCH] -= 0.28; K2[P_NPITCH] -= 0.35; K2[P_ELL] = 0.4; K2[P_ELR] = 0.4;
      if (flags & F_RISE) { K2[P_FRY] += 0.06; K2[P_FRP] = -0.45; }
      copy(K3, K2); K3[P_HLY] = Math.min(top + 0.12, 2.1); K3[P_HRY] = Math.min(top + 0.08, 2.1);
      break;
    }
    case PORTAL: {
      // hands meet in front, trace a ring (procedural, during the wind-up), then push through it
      K1[P_HLX] = 0.36; K1[P_HLY] = 1.36; K1[P_HLZ] = -0.06; K1[P_HRX] = 0.34; K1[P_HRY] = 1.3; K1[P_HRZ] = 0.08;
      K1[P_FISTL] = 0; K1[P_FISTR] = 0; K1[P_ELL] = 0.5; K1[P_ELR] = 0.5;
      K2[P_HLX] = 0.56; K2[P_HLY] = 1.4; K2[P_HLZ] = -0.12; K2[P_HRX] = 0.54; K2[P_HRY] = 1.32; K2[P_HRZ] = 0.14;
      K2[P_FISTL] = 0; K2[P_FISTR] = 0; K2[P_SHL] = 0.08; K2[P_SHR] = 0.08; K2[P_HY] -= 0.06; K2[P_FLX] += 0.06;
      copy(K3, K2); K3[P_HLX] -= 0.08; K3[P_HRX] -= 0.08; K3[P_HLZ] -= 0.2; K3[P_HRZ] += 0.2;
      break;
    }
    case WHIP: {
      // lash: arm raised high behind, cracks forward and down (low lash bends the body)
      const low = (flags & F_LOW) !== 0 || ty < 0.6;
      K1[hand] = -0.28; K1[hand + 1] = 1.88; K1[hand + 2] = zs * 0.24; K1[P_CYAW] -= 0.4; K1[P_HYAW] -= 0.2; K1[P_CPITCH] -= 0.15; K1[elb] = 0.6; K1[P_ELUP] = 0.7;
      K2[hand] = 0.6; K2[hand + 1] = low ? 0.62 : Math.max(ty, 0.95); K2[hand + 2] = zs * 0.02; K2[P_CYAW] += 0.5; K2[P_HYAW] += 0.3; K2[P_CPITCH] += low ? 0.4 : 0.2;
      if (low) { K2[P_HY] -= 0.18; K2[P_FLX] += 0.08; }
      if (open) K2[fistIx] = 0.4;
      copy(K3, K2); K3[hand] = 0.34; K3[hand + 1] = K2[hand + 1] - 0.15; K3[hand + 2] = -zs * 0.3; K3[P_CYAW] = K2[P_CYAW] + 0.25;
      break;
    }
    case CLAW: {
      // raking swipe: from high on its own side down and across through the target (open hand or blades past the fist)
      if (open) for (const K of [K1, K2, K3]) { K[P_FISTL] = 0; K[P_FISTR] = 0; }
      K1[hand] = 0.08; K1[hand + 1] = Math.min(ty + 0.42, 1.95); K1[hand + 2] = zs * 0.38; K1[P_CYAW] += zs > 0 ? -0.45 : 0.25; K1[elb] = 0.9; K1[P_ELUP] = 0.6;
      K2[hand] = tx - 0.1; K2[hand + 1] = ty; K2[hand + 2] = zs * 0.04; K2[P_CYAW] += zs > 0 ? 0.45 : -0.2; K2[P_HYAW] += 0.2; K2[elb] = 0.6; K2[P_ELUP] = 0.3;
      copy(K3, K2); K3[hand] = tx - 0.28; K3[hand + 1] = Math.max(ty - 0.38, 0.3); K3[hand + 2] = -zs * 0.3; K3[P_CYAW] = K2[P_CYAW] + (zs > 0 ? 0.35 : -0.35);
      if (both) {
        K1[P_HLX] = 0.05; K1[P_HLY] = ty + 0.4; K1[P_HLZ] = -0.42; K1[P_HRX] = 0.02; K1[P_HRY] = ty + 0.4; K1[P_HRZ] = 0.42;
        K2[P_HLX] = tx - 0.1; K2[P_HLY] = ty + 0.02; K2[P_HLZ] = -0.08; K2[P_HRX] = tx - 0.14; K2[P_HRY] = ty - 0.04; K2[P_HRZ] = 0.1;
        copy(K3, K2); K3[P_HLY] -= 0.3; K3[P_HRY] -= 0.3; K3[P_HLZ] = 0.15; K3[P_HRZ] = -0.15;
      }
      if (flags & F_LOW) { for (const K of [K1, K2, K3]) { K[P_HY] = Math.min(K[P_HY], crouch ? -0.45 : -0.3); K[P_CPITCH] += 0.3; } }
      break;
    }
    case CATCH: {
      // arm out, open palm: the returning object (shield, hammer, bird) lands in the hand
      const cy = flags & F_RISE ? 1.95 : 1.55;
      K1[hand] = 0.3; K1[hand + 1] = cy - 0.15; K1[hand + 2] = zs * 0.1; K1[fistIx] = 0;
      K2[hand] = 0.58; K2[hand + 1] = cy; K2[hand + 2] = zs * 0.06; K2[fistIx] = 0; K2[elb] = 0.1; K2[shp] = 0.08;
      copy(K3, K2); K3[hand] = 0.4; K3[hand + 1] = cy - 0.08; K3[fistIx] = 1; K3[P_HX] -= 0.05; K3[P_CPITCH] -= 0.1;
      break;
    }
    case FLY: {
      // flying punch: body tips toward horizontal, lead fist (or shoulder) forward, legs trail
      copy(K1, FLY_POSE); K1[P_HPITCH] = 0.45; K1[P_HLX] = 0.2; K1[P_HLY] = 1.35; K1[P_HY] = 0.0;
      copy(K2, FLY_POSE); K2[P_HLX] = Math.max(tx - 0.1, 0.55); K2[P_HLY] = clamp(ty, 0.9, 1.5);
      copy(K3, FLY_POSE); K3[P_HPITCH] = 0.8;
      break;
    }
    default: break;
  }
  if (open && path !== AIM && path !== CATCH && path !== CLAW) { K2[fistIx] = 0; if (both) { K2[P_FISTL] = 0; K2[P_FISTR] = 0; } }
  // the guard hand follows the hips' shift
  if (!both) for (const K of [K1, K2, K3]) { K[other] += K[P_HX] - K0[P_HX]; K[other + 1] += K[P_HY] - K0[P_HY]; }
}

/** Kick / knee / elbow / shoulder / body / head paths. */
function buildBody(K0, K1, K2, K3, limb, path, tx, ty, pw, flags, lunge, air, crouch, anim, sc) {
  if (limb === LF || limb === RF || limb === BF) {
    const foot = limb === LF ? P_FLX : P_FRX, stand = limb === LF ? P_FRX : P_FLX;
    const fp = limb === LF ? P_FLP : P_FRP;
    const kn = limb === LF ? P_KNL : P_KNR;
    for (const K of [K1, K2, K3]) { K[P_HLZ] -= 0.08; K[P_HRZ] += 0.08; } // arms counterbalance
    if (path === SWEEP) {
      // drop very low, the leg sweeps the floor in an arc, a hand plants on the ground
      for (const K of [K1, K2, K3]) { K[P_HY] = -0.55; K[P_HPITCH] = 0.45; K[P_CPITCH] = 0.25; }
      K1[foot] = -0.35; K1[foot + 1] = ANK; K1[foot + 2] = 0.3;
      K2[foot] = tx - 0.1; K2[foot + 1] = ANK + 0.02; K2[foot + 2] = 0.05; K2[fp] = 0.6; K2[kn] = 0.1;
      K2[P_HYAW] += (flags & F_SPIN) ? 0.9 : 0.5; K2[P_CYAW] += 0.3;
      copy(K3, K2); K3[foot] = tx - 0.25; K3[foot + 2] = -0.25; K3[P_HYAW] = K2[P_HYAW] + 0.4;
      for (const K of [K2, K3]) { K[P_HFOL] = 0; K[P_HLX] = 0.18; K[P_HLY] = 0.1; K[P_HLZ] = -0.25; K[P_HRY] += K0[P_HY] - 0.15; K[P_FISTL] = 0; }
      K2[stand] = 0.12; K3[stand] = 0.12;
      if (flags & F_SLIDE) {
        for (const K of [K1, K2, K3]) { K[P_HY] = -0.62; K[P_HPITCH] = -0.35; K[P_CPITCH] = 0.35; }
        K2[foot] = tx - 0.05; K2[foot + 1] = ANK + 0.03; K2[foot + 2] = -0.05; K2[fp] = 0.8;
        K2[stand] = -0.05; K2[stand + 1] = ANK; K2[P_KNR] = 0.9;
        copy(K3, K2);
      }
    } else if (path === STOMP) {
      const fz = limb === BF ? 0 : (limb === LF ? -0.1 : 0.12);
      if (air) {
        for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
        K1[P_FLY] = 0.55; K1[P_FRY] = 0.5; K1[P_FLX] = 0.1; K1[P_FRX] = 0.05;
        K2[P_FLX] = 0.05; K2[P_FLY] = 0.0; K2[P_FRX] = -0.02; K2[P_FRY] = 0.02; K2[P_FLP] = -0.1; K2[P_FRP] = -0.1; K2[P_HY] = -0.05;
        copy(K3, K2);
      } else {
        K1[foot] = 0.05; K1[foot + 1] = 0.55; K1[foot + 2] = fz; K1[fp] = 0.2; K1[kn] = 0.6; K1[P_HY] += 0.04; K1[P_CPITCH] -= 0.1;
        K2[foot] = 0.25; K2[foot + 1] = ANK; K2[foot + 2] = fz; K2[fp] = 0; K2[P_HY] += -0.14 * pw; K2[P_CPITCH] += 0.25;
        copy(K3, K2); K3[P_HY] -= 0.04;
      }
    } else if (path === DOWN) {
      // axe kick / leap axe: leg raised high and straight, then the heel drops through the target
      K1[foot] = 0.42; K1[foot + 1] = 1.7; K1[foot + 2] = -0.05; K1[fp] = 0.6; K1[P_HPITCH] -= 0.35; K1[P_CPITCH] -= 0.15;
      K2[foot] = tx - 0.05; K2[foot + 1] = Math.max(ty - 0.1, air ? -0.2 : ANK); K2[foot + 2] = -0.05; K2[fp] = 0.3; K2[P_HPITCH] += 0.15; K2[P_CPITCH] += 0.25;
      copy(K3, K2); K3[foot + 1] = Math.max(K2[foot + 1] - 0.15, air ? -0.3 : ANK);
      if (air) { for (const K of [K1, K2, K3]) K[P_FLOC] = 0; K1[foot + 1] += K0[P_HY]; K1[P_FRY] = 0.45; K1[P_FRX] = -0.05; }
    } else if (path === FLIP) {
      // flip kick: the body rotation is procedural; legs extend away from the pelvis at the strike
      for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
      copy(K1, PREJUMP); K1[P_HLY] = 1.85; K1[P_HRY] = 1.8; K1[P_HLX] = 0.05; K1[P_HRX] = -0.05; K1[P_FLOC] = 0;
      K2[P_HY] = -0.1; K2[P_FLX] = 0.12; K2[P_FLY] = 0.0; K2[P_FLP] = 0.2; K2[P_FRX] = -0.02; K2[P_FRY] = limb === BF ? 0.04 : 0.55; K2[P_FRP] = -0.4;
      K2[P_HLX] = 0.0; K2[P_HLY] = 1.2; K2[P_HLZ] = -0.45; K2[P_HRX] = -0.05; K2[P_HRY] = 1.2; K2[P_HRZ] = 0.45;
      K2[P_KNL] = 0.05; K2[P_KNR] = 0.2; K2[P_FISTL] = 0.5; K2[P_FISTR] = 0.5;
      copy(K3, AIR_TUCK);
    } else if (path === ROLL) {
      // cartwheel / handspring: hands to the floor while the body turns over (procedural), lands into the strike
      copy(K1, PREJUMP); K1[P_HFOL] = 0; K1[P_HLX] = 0.45; K1[P_HLY] = 0.08; K1[P_HRX] = 0.4; K1[P_HRY] = 0.08; K1[P_HLZ] = -0.16; K1[P_HRZ] = 0.16;
      K1[P_HY] = -0.4; K1[P_HPITCH] = 0.9; K1[P_CPITCH] = 0.4; K1[P_FISTL] = 0; K1[P_FISTR] = 0;
      if (flags & F_LOW) {
        // lands low: slide in feet first
        for (const K of [K2, K3]) { K[P_HY] = -0.62; K[P_HPITCH] = -0.35; K[P_CPITCH] = 0.35; }
        K2[P_FLX] = tx - 0.05; K2[P_FLY] = ANK + 0.03; K2[P_FLP] = 0.8; K2[P_FRX] = -0.05; K2[P_FRY] = ANK; K2[P_KNR] = 0.9;
        K2[P_HFOL] = 0; K2[P_HLX] = -0.25; K2[P_HLY] = 0.08; K2[P_HRX] = -0.3; K2[P_HRY] = 0.5;
        copy(K3, K2);
      } else {
        // lands into a heel drop / overhead
        K2[P_FLX] = tx - 0.05; K2[P_FLY] = Math.max(ty - 0.1, 0.4); K2[P_FLP] = 0.3; K2[P_HPITCH] = 0.2; K2[P_CPITCH] = 0.35; K2[P_HY] = -0.12;
        K2[P_HLX] = 0.1; K2[P_HLY] = 1.0; K2[P_HLZ] = -0.4; K2[P_HRX] = -0.1; K2[P_HRY] = 1.1; K2[P_HRZ] = 0.4;
        copy(K3, K2); K3[P_FLY] = ANK; K3[P_FLX] = 0.3;
      }
    } else {
      // straight / side kick; air kicks use pelvis space
      const zs = limb === LF ? -0.08 : 0.1;
      let kx = tx, ky = ty;
      if (air) ky -= AIR_DROP; // pelvis-space feet (FLOC) sit relative to the stand height of the dropped pelvis
      if (limb === BF) {
        // two-foot kick (line swing, vault): both legs together
        for (const K of [K1, K2, K3]) K[P_FLOC] = air ? 1 : K[P_FLOC];
        K1[P_FLX] = 0.05; K1[P_FLY] = Math.max(ky * 0.6, 0.4); K1[P_FRX] = 0.0; K1[P_FRY] = Math.max(ky * 0.6, 0.38); K1[P_KNL] = 0.4; K1[P_KNR] = 0.4;
        K2[P_FLX] = kx - 0.1; K2[P_FLY] = Math.max(ky, ANK); K2[P_FRX] = kx - 0.16; K2[P_FRY] = Math.max(ky - 0.06, ANK); K2[P_FLP] = 0.2; K2[P_FRP] = 0.2;
        K2[P_HPITCH] -= 0.35; K2[P_HFOL] = 0; K2[P_HLX] = 0.0; K2[P_HLY] = 1.95; K2[P_HLZ] = -0.12; K2[P_HRX] = -0.02; K2[P_HRY] = 1.92; K2[P_HRZ] = 0.12;
        copy(K3, K2); K3[P_FLX] -= 0.12; K3[P_FRX] -= 0.12;
      } else {
        K1[foot] = 0.1; K1[foot + 1] = Math.max(ky * 0.6, 0.35); K1[foot + 2] = zs; K1[fp] = 0.3; K1[kn] = 0.5;
        K2[foot] = kx - 0.1; K2[foot + 1] = Math.max(ky, ANK); K2[foot + 2] = zs * 0.5; K2[fp] = 0.1; K2[kn] = 0.1;
        if (!air) {
          const lean = clamp((ky - 0.6) * 0.5, -0.2, 0.55);
          K2[P_HPITCH] -= lean; K2[P_CPITCH] -= lean * 0.3; K2[P_HX] -= 0.04; K2[stand] = K0[stand] - 0.04;
          K2[P_HY] = Math.max(K2[P_HY], crouch ? -0.3 : -0.1);
          if (ky < 0.5) { K2[P_HY] = crouch ? -0.42 : -0.18; K2[P_HPITCH] += 0.15; }
          K2[P_HYAW] += limb === RF ? 0.6 : 0.15;
          // the standing foot pivots on the ball
          K2[stand === P_FLX ? P_FYL : P_FYR] += limb === RF ? -0.5 : -0.25;
        } else {
          for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
          if (anim === 'airBackKick') { K2[P_HPITCH] += 0.5; K2[foot] = kx; }
          if (flags & F_SPIN) { K2[P_HYAW] += 0.9; K2[P_CYAW] += 0.4; }
          if (anim === 'diveKick') { K2[P_HPITCH] += 0.25; K2[P_CPITCH] += 0.15; }
        }
        copy(K3, K2); K3[foot] -= 0.12; K3[foot + 1] = Math.max(K3[foot + 1] - 0.08, ANK); K3[kn] = 0.35;
      }
    }
  } else if (limb === LK || limb === RK) {
    // knee: knee drives forward/up to the target, foot tucked under, hands pull the head down
    const foot = limb === LK ? P_FLX : P_FRX, fp = limb === LK ? P_FLP : P_FRP;
    const ky = air ? ty - AIR_DROP : ty;
    K1[foot] = -0.05; K1[foot + 1] = 0.25; K1[foot + 2] = limb === LK ? -0.08 : 0.1; K1[fp] = -0.3;
    K2[foot] = tx - 0.42; K2[foot + 1] = Math.max(ky - 0.32, 0.2); K2[foot + 2] = K1[foot + 2]; K2[fp] = -0.9;
    K2[P_HPITCH] -= 0.15; K2[P_HX] += 0.06; K2[P_HY] = Math.max(K2[P_HY], -0.06);
    if (flags & F_RISE) K2[P_HY] += 0.06;
    for (const K of [K2, K3]) { K[P_HFOL] = 0; K[P_HLX] = tx - 0.05; K[P_HLY] = 1.35; K[P_HLZ] = -0.12; K[P_HRX] = tx - 0.08; K[P_HRY] = 1.3; K[P_HRZ] = 0.12; K[P_FISTL] = 0.5; K[P_FISTR] = 0.5; }
    if (air) {
      for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
      K2[P_HY] = AIR_DROP;
      K2[foot] = tx - 0.42; K2[foot + 1] = ky - 0.25;
      K2[P_HFOL] = 1; K2[P_HLX] = 0.3; K2[P_HLY] = 1.5; K2[P_HRX] = 0.1; K2[P_HRY] = 1.45;
      if (anim === 'airKneeDown') K2[P_HPITCH] += 0.3;
    }
    copy(K3, K2); K3[foot + 1] -= 0.08;
  } else if (limb === LE || limb === RE) {
    const hand = limb === LE ? P_HLX : P_HRX;
    for (const K of [K1, K2, K3]) { K[P_HFOL] = 0; K[P_HLY] += K0[P_HY]; K[P_HRY] += K0[P_HY]; }
    K1[hand] = -0.1; K1[hand + 1] = ty + 0.05; K1[hand + 2] = limb === LE ? -0.25 : 0.3; K1[P_ELUP] = 1;
    // elbow forward: hand near the opposite shoulder, elbow raised and out
    K2[hand] = tx - 0.38; K2[hand + 1] = ty + 0.08; K2[hand + 2] = limb === LE ? 0.12 : -0.12;
    K2[P_ELUP] = 1; K2[limb === LE ? P_ELL : P_ELR] = 1;
    K2[P_CYAW] += 0.3; K2[P_HYAW] += 0.2;
    if (flags & F_RISE) { K2[hand + 1] = ty + 0.25; K2[P_CPITCH] -= 0.2; }
    if (air) { K2[hand + 1] = ty - AIR_DROP; K2[P_HPITCH] += 0.25; K2[P_CPITCH] += 0.2; }
    copy(K3, K2); K3[hand] -= 0.05;
  } else if (limb === SHO) {
    if (path === FLY) {
      copy(K1, FLY_POSE); K1[P_HPITCH] = 0.4; K1[P_HY] = -0.05;
      copy(K2, FLY_POSE); K2[P_HLX] = 0.2; K2[P_HLY] = 1.1; K2[P_HRX] = 0.1; K2[P_HRY] = 1.05; K2[P_HPITCH] = 1.15; K2[P_SHL] = 0.12;
      copy(K3, FLY_POSE); K3[P_HPITCH] = 0.75;
    } else {
      // shoulder charge: lead shoulder first, chest low, arms tucked, weight on the front leg
      for (const K of [K1, K2, K3]) K[P_HFOL] = 1;
      K1[P_HY] -= 0.08; K1[P_CPITCH] += 0.25; K1[P_HYAW] -= 0.3; K1[P_CYAW] -= 0.35; K1[P_HX] -= 0.06;
      K2[P_HY] -= 0.1; K2[P_HPITCH] += 0.3; K2[P_CPITCH] += 0.35; K2[P_HYAW] = -1.05; K2[P_CYAW] = -0.45; K2[P_SHL] = 0.12;
      K2[P_NYAW] = 1.2; K2[P_HLX] = 0.28; K2[P_HLY] = 1.3; K2[P_HLZ] = 0.1; K2[P_HRX] = 0.12; K2[P_HRY] = 1.32; K2[P_HRZ] = 0.15;
      K2[P_FLX] += 0.18; K2[P_FRX] -= 0.08; K2[P_FRP] = -0.6;
      if (flags & F_RISE) { K2[P_HY] += 0.15; K2[P_CPITCH] -= 0.3; K2[P_HLY] = 1.75; K2[P_HLX] = 0.3; }
      if (flags & F_LOW) { K2[P_HY] -= 0.18; K2[P_HPITCH] += 0.25; }
      copy(K3, K2); K3[P_HX] -= 0.04;
    }
  } else if (limb === HEAD) {
    if (path === BEAM || path === BREATH) {
      // eyes / breath lead: head toward the target, fists pulled back, chest forward and braced
      K1[P_CPITCH] -= 0.25; K1[P_NPITCH] -= 0.2; K1[P_SQUASH] = 0.05; K1[P_HY] -= 0.04;
      for (const K of [K1, K2, K3]) { K[P_HFOL] = 1; K[P_HLX] = 0.0; K[P_HLY] = 1.1; K[P_HLZ] = -0.3; K[P_HRX] = -0.04; K[P_HRY] = 1.08; K[P_HRZ] = 0.3; K[P_ELL] = 0.6; K[P_ELR] = 0.6; }
      K2[P_CPITCH] += 0.3; K2[P_HY] -= 0.08; K2[P_FLX] += 0.06; K2[P_FRX] -= 0.06; K2[P_HYAW] = -0.25; K2[P_CYAW] = 0.0;
      const look = clamp(Math.atan2(1.62 - ty, Math.max(tx, 0.4)) * 0.8, -0.4, 0.9);
      K2[P_NPITCH] = look; K2[P_NYAW] = 0.25;
      if (path === BREATH) { K2[P_SQUASH] = -0.04; K2[P_HLX] = 0.2; K2[P_HLY] = 1.5; K2[P_HLZ] = -0.12; K2[P_FISTL] = 0.2; }
      copy(K3, K2); K3[P_NPITCH] += 0.08;
    } else {
      // headbutt: chest and head drive forward
      K1[P_CPITCH] -= 0.3; K1[P_NPITCH] -= 0.3; K1[P_HX] -= 0.05;
      K2[P_CPITCH] += 0.55; K2[P_NPITCH] += 0.25; K2[P_HX] += 0.08; K2[P_HPITCH] += 0.2; K2[P_FLX] += 0.1;
      K2[P_HFOL] = 1; K2[P_HLX] = 0.4; K2[P_HLY] = 1.35; K2[P_HLZ] = -0.2; K2[P_HRX] = 0.38; K2[P_HRY] = 1.32; K2[P_HRZ] = 0.22;
      copy(K3, K2); K3[P_CPITCH] -= 0.1;
    }
  } else if (limb === BODY) {
    if (path === BURST) {
      copy(K1, CROUCH); K1[P_HLX] = 0.2; K1[P_HLZ] = 0.15; K1[P_HRX] = 0.22; K1[P_HRZ] = -0.12;
      copy(K2, BREAK); copy(K3, BREAK); K3[P_HY] -= 0.05;
      if (flags & F_RISE) { K2[P_HY] += 0.1; K2[P_HLY] = 1.7; K2[P_HRY] = 1.7; K2[P_CPITCH] -= 0.15; K2[P_NPITCH] -= 0.2; }
    } else if (path === BRACE) {
      // arms crossed in front, braced low
      copy(K1, SIG.armsCrossed); K1[P_HY] = -0.12;
      copy(K2, SIG.armsCrossed); K2[P_HY] = -0.18; K2[P_CPITCH] = 0.3; K2[P_HLY] = 1.45; K2[P_HRY] = 1.42; K2[P_HLX] = 0.3; K2[P_HRX] = 0.32;
      K2[P_FLX] = 0.3; K2[P_FRX] = -0.3; K2[P_SQUASH] = -0.04; K2[P_GLOW] = 0.8; K2[P_NYAW] = 0.6; K2[P_HYAW] = -0.55;
      if (flags & F_OPEN) { K2[P_HLX] = 0.4; K2[P_HLY] = 1.5; K2[P_HLZ] = -0.14; K2[P_HRX] = 0.3; K2[P_HRY] = 1.4; K2[P_HRZ] = 0.16; K2[P_FISTL] = 0; K2[P_FISTR] = 0; K2[P_ELL] = 0.3; K2[P_ELR] = 0.3; }
      if (flags & F_LOW) { K2[P_HY] = -0.45; K2[P_CPITCH] = 0.45; K2[P_KNL] = 0.7; K2[P_KNR] = 0.7; }
      copy(K3, GRAB); K3[P_FISTL] = 0; K3[P_FISTR] = 0;
    } else if (path === RISE) {
      // burrowed low, then bursts up out of the ground arms first
      copy(K1, CROUCH); K1[P_HY] = -0.62; K1[P_HPITCH] = 0.6; K1[P_CPITCH] = 0.5; K1[P_NPITCH] = -0.5; K1[P_HFOL] = 0;
      K1[P_HLX] = 0.3; K1[P_HLY] = 0.15; K1[P_HLZ] = -0.2; K1[P_HRX] = 0.25; K1[P_HRY] = 0.15; K1[P_HRZ] = 0.2; K1[P_FISTL] = 0; K1[P_FISTR] = 0;
      copy(K2, STANCE); K2[P_HY] = 0.04; K2[P_HPITCH] = -0.1; K2[P_CPITCH] = -0.3; K2[P_NPITCH] = -0.4; K2[P_HFOL] = 0;
      K2[P_HLX] = clamp(tx - 0.1, 0.15, 0.45); K2[P_HLY] = 2.0; K2[P_HLZ] = -0.2; K2[P_HRX] = clamp(tx - 0.14, 0.12, 0.4); K2[P_HRY] = 1.95; K2[P_HRZ] = 0.22;
      K2[P_FRY] = ANK + 0.12; K2[P_FRP] = -0.6; K2[P_FISTL] = 0; K2[P_FISTR] = 0;
      copy(K3, K2); K3[P_HY] = 0.0;
    } else {
      // splash / vault: spread out, belly down
      for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
      K2[P_HPITCH] = 0.9; K2[P_CPITCH] = 0.3; K2[P_HLX] = 0.4; K2[P_HLY] = 1.3; K2[P_HLZ] = -0.45; K2[P_HRX] = 0.4; K2[P_HRY] = 1.3; K2[P_HRZ] = 0.45;
      K2[P_FLX] = -0.1; K2[P_FLY] = 0.2; K2[P_FRX] = -0.15; K2[P_FRY] = 0.25; K2[P_FISTL] = 0; K2[P_FISTR] = 0;
      copy(K3, K2);
    }
  } else if (limb === BH && path === SPIN) {
    // whole-body spin, arms flung out (sticks, halos, ribbons); the yaw turn is procedural
    for (const K of [K1, K2, K3]) { K[P_HFOL] = 1; K[P_ELL] = 0.4; K[P_ELR] = 0.4; }
    K1[P_HLX] = 0.2; K1[P_HLY] = 1.32; K1[P_HLZ] = 0.08; K1[P_HRX] = 0.18; K1[P_HRY] = 1.3; K1[P_HRZ] = -0.06; K1[P_HY] -= 0.06; K1[P_CYAW] -= 0.4;
    const sy = clamp(ty, 0.9, 1.5);
    K2[P_HLX] = 0.1; K2[P_HLY] = sy; K2[P_HLZ] = -0.62; K2[P_HRX] = 0.1; K2[P_HRY] = sy - 0.04; K2[P_HRZ] = 0.62;
    if (flags & F_OPEN) { K2[P_FISTL] = 0; K2[P_FISTR] = 0; }
    copy(K3, K2); K3[P_HLY] -= 0.1; K3[P_HRY] -= 0.1;
  } else if (limb === RH && path === SPIN) {
    // one-arm spin overhead (chain, lasso)
    K1[P_HFOL] = 0; K1[P_HRX] = 0.0; K1[P_HRY] = 1.9; K1[P_HRZ] = 0.2;
    K2[P_HFOL] = 0; K2[P_HRX] = 0.15; K2[P_HRY] = 2.0; K2[P_HRZ] = 0.05; K2[P_ELUP] = 0.6; K2[P_HLY] += K0[P_HY]; K1[P_HLY] += K0[P_HY];
    copy(K3, K2);
  }
}

/** Compile one move's animation (call at load). sc = fighter height / 1.8. style from compileStyle(). */
export function compileMoveAnim(move, sc, mass, style) {
  const Sx = style || DEFAULT_STYLE;
  const known = !!STYLES[move.anim];
  const st = known ? STYLES[move.anim] : guessStyle(move);
  const limb = st[0], path = st[1], lunge = st[2], pw0 = st[3], flags = st[4];
  const anim = move.anim || '';
  const from = move.from || ['stand'];
  const air = from.indexOf('air') >= 0;
  const crouch = !air && from.indexOf('crouch') >= 0;
  const base = air ? Sx.AIR : crouch ? Sx.CROUCH : Sx.STANCE;
  const pw = pw0 * (0.85 + 0.15 * Sx.weight);
  const K0 = fresh(base), K1 = fresh(base), K2 = fresh(base), K3 = fresh(base), K4 = fresh(base), K5 = fresh(base);
  const T1 = fresh(base), T3 = fresh(base);

  // strike point (body space, metres at the 1.8 m scale) from the first hitbox
  const sp = [0.6, 1.35];
  const hits = move.hits || [];
  const hit = hits[0];
  const box = hit && hit.box && hit.box[0];
  let strength = hit ? (hit.strength | 0) : 1;
  if (box) strikePoint(box, sc, sp);
  else if (move.projectile) {
    const off = move.projectile.offset;
    sp[0] = off ? off[0] / 100 / sc : 0.55; sp[1] = off ? off[1] / 100 / sc : 1.25; strength = 3;
  }
  let tx = sp[0], ty = sp[1];
  // second strike point (second hit's box, or the first again)
  const box2 = hits[1] && hits[1].box && hits[1].box[0];
  const sp2 = [tx, ty];
  if (box2) strikePoint(box2, sc, sp2);
  const lastBox = hits.length > 1 && hits[hits.length - 1].box && hits[hits.length - 1].box[0];
  const spE = [tx, ty];
  if (lastBox) strikePoint(lastBox, sc, spE);

  // ---- shared body mechanics
  // chamber: weight back, coil hips and shoulders
  const sideL = limb === LH || limb === LF || limb === LK || limb === LE;
  K1[P_HX] += -0.05 * pw; K1[P_HY] += -0.03 * pw; K1[P_HYAW] += -0.18 * pw; K1[P_CYAW] += -0.28 * pw;
  K1[P_CPITCH] += 0.04 * pw;
  // strike: weight forward, hips lead, shoulders follow
  K2[P_HX] += 0.05 * pw + lunge; K2[P_HY] += -0.035 * pw;
  K2[P_HYAW] += (sideL ? 0.05 : 0.38) * pw; K2[P_CYAW] += (sideL ? -0.25 : 0.55) * pw;
  K2[P_CPITCH] += 0.05 * pw;
  K2[P_NPITCH] += 0.06;
  if (!air && lunge > 0) { K2[P_FLX] += lunge * 0.9; K2[P_FRX] += lunge * 0.35; }
  if (!air && (limb === RH || limb === BH) && path !== GROUND && path !== LIFT) {
    // rear heel lifts and the rear foot pivots behind a rear-hand blow
    K2[P_FRP] += -0.22 * pw; K2[P_FYR] += 0.35 * pw; K2[P_KNR] -= 0.12 * pw;
  }
  if (!air && (flags & F_STEP)) { K2[P_FLX] += 0.08; K2[P_HY] -= 0.03; }
  if (!air && pw >= 1.1 && !(flags & F_HOVER)) { K2[P_HY] -= 0.03 * (pw - 0.9); }
  copy(K3, K2);
  K3[P_HX] = lerp(K2[P_HX], K0[P_HX], 0.3);
  copy(T1, K1); copy(T3, K3);
  const hands = limb === LH || limb === RH || limb === BH;
  const armPath = hands && path !== SPIN;
  if (armPath) buildArms(K0, K1, K2, K3, limb, path, tx, ty, pw, flags, lunge, air, crouch, anim, sc);
  else buildBody(K0, K1, K2, K3, limb, path, tx, ty, pw, flags, lunge, air, crouch, anim, sc);

  // low body for standing moves that stay low
  if ((flags & F_LOW) && !crouch && limb !== SHO && path !== UNDER && path !== SWING && path !== CLAW && path !== ROLL && path !== AIM && path !== BRACE) {
    for (const K of [K1, K2, K3]) { K[P_HY] = Math.min(K[P_HY], -0.42); K[P_HPITCH] += 0.25; K[P_CPITCH] += 0.2; K[P_KNL] += 0.3; K[P_KNR] += 0.3; }
  }
  // two-handed spear: rear hand on the haft about a forearm behind the lead hand
  if (limb === BH && SPEAR.has(anim) && (path === STRAIGHT || path === UPPER)) {
    for (const K of [K1, K2, K3]) {
      K[P_FISTL] = 1; K[P_FISTR] = 1;
      K[P_HRX] = K[P_HLX] - 0.34; K[P_HRY] = K[P_HLY] - (path === UPPER ? 0.2 : 0.05); K[P_HRZ] = 0.12; K[P_HLZ] = -0.04;
      K[P_ELR] = 0.5;
    }
    K2[P_HYAW] -= 0.25; K2[P_CYAW] -= 0.2; // spear lines up along the body
  }
  // reaching for a low target: the chest folds over toward it
  if (armPath && !air && (path === STRAIGHT || path === PALM) && ty < 0.75) {
    const d = 0.75 - ty;
    for (const K of [K2, K3]) { K[P_CPITCH] += d * 0.55; K[P_HPITCH] += d * 0.3; K[P_NPITCH] -= d * 0.6; }
  }
  // hover moves: feet off the floor, toes pointed
  if ((flags & F_HOVER) && !air) for (const K of [K1, K2, K3]) { K[P_FLY] = Math.max(K[P_FLY], ANK + 0.16); K[P_FRY] = Math.max(K[P_FRY], ANK + 0.22); K[P_FLP] = -0.7; K[P_FRP] = -0.8; }
  // hop: both feet leave the floor during the strike (overhead hops, vaults)
  const hop = (flags & F_HOP) !== 0 && !air;

  // ---- multi-hit: second key (other hand, second box, or end of sweep)
  const nHits = hits.length;
  let mode = 0; // 0 single, 1 alternate (K2/K4 by beat), 2 sweep K2 -> K4 across the beats
  const sweepPath = path === SPIN || path === BURST || path === BEAM || path === LIFT || path === WHIP || path === ROLL || path === RISE ||
    path === CHARGE || path === CAST || path === GROUND || path === PORTAL || path === FLY || path === BREATH || path === FLIP || path === GRABP ||
    path === BRACE || path === SWEEP || path === SPLASH || path === STOMP || limb === SHO;
  copy(K4, K2); copy(K5, K3);
  if (nHits > 1) {
    if ((flags & F_TWO) && armPath && limb !== BH) {
      mode = 1;
      const ol = limb === LH ? RH : LH;
      copy(T1, K0); const t2 = fresh(K0); copy(T3, K0);
      for (const K of [T1, t2, T3]) { K[P_HX] = K2[P_HX]; K[P_HY] = K2[P_HY]; K[P_CPITCH] = K2[P_CPITCH]; K[P_FLX] = K2[P_FLX]; K[P_FRX] = K2[P_FRX]; }
      t2[P_HYAW] = K0[P_HYAW] + (ol === RH ? 0.38 : 0.05) * pw; t2[P_CYAW] = K0[P_CYAW] + (ol === RH ? 0.55 : -0.25) * pw;
      buildArms(K0, T1, t2, T3, ol, path, sp2[0], sp2[1], pw, flags, lunge, air, crouch, anim, sc);
      copy(K4, t2); copy(K5, T3);
    } else if (sweepPath || (flags & (F_SPIN | F_ARC | F_FLIPB | F_FLIPF))) {
      mode = 2;
      if (path === BEAM && (flags & F_ARC)) {
        // beam sweeps along the floor from near to far
        const hx = limb === LH ? P_HLX : P_HRX;
        K2[hx] = clamp(tx * 0.45, 0.3, 0.6); K2[hx + 1] = Math.max(ty - 0.05, 0.2);
        K4[hx] = Math.max(spE[0], tx); K4[hx + 1] = spE[1] + 0.05;
      } else if (path === LIFT) { K4[P_HLY] = Math.min(K2[P_HLY] + 0.15, 2.1); K4[P_HRY] = Math.min(K2[P_HRY] + 0.15, 2.1); }
      else if (path === WHIP) { const hx = limb === LH ? P_HLX : P_HRX; K4[hx + 1] = K2[hx + 1] + 0.1; K4[hx] = K2[hx] + 0.04; }
      else if (path === CHARGE || limb === SHO) { K4[P_HX] += 0.04; }
    } else if (armPath && box2) {
      // same limb re-strikes the second box (REPEAT)
      mode = 1;
      copy(T1, K0); const t2 = fresh(K0); copy(T3, K0);
      for (let i = 0; i < POSE_N; i++) { if (CLS[i] !== 0) { t2[i] = K2[i]; T1[i] = K1[i]; T3[i] = K3[i]; } }
      buildArms(K0, T1, t2, T3, limb, path, sp2[0], sp2[1], pw, flags, lunge, air, crouch, anim, sc);
      copy(K4, t2); copy(K5, T3);
    } else if (!armPath && box2) { mode = 2; }
  }

  // ---- style: wind-up depth, follow-through, weight
  const wu = Sx.windup, fo = Sx.follow;
  for (let i = 0; i < POSE_N; i++) {
    K1[i] = K0[i] + (K1[i] - K0[i]) * wu;
    K3[i] = K2[i] + (K3[i] - K2[i]) * fo;
    K5[i] = K4[i] + (K5[i] - K4[i]) * fo;
  }
  // head keeps looking at the opponent whatever the hips and chest do
  for (const K of [K1, K2, K3, K4, K5]) {
    if (limb === HEAD) continue;
    K[P_NYAW] = clamp(K0[P_NYAW] - (K[P_HYAW] - K0[P_HYAW] + K[P_CYAW] - K0[P_CYAW]) * 0.8, -1.3, 1.3);
  }
  if (flags & F_GLOW) { K2[P_GLOW] = Math.max(K2[P_GLOW], 1); K4[P_GLOW] = Math.max(K4[P_GLOW], 1); K1[P_GLOW] = Math.max(K1[P_GLOW], 0.6); K3[P_GLOW] = Math.max(K3[P_GLOW], 0.5); K5[P_GLOW] = Math.max(K5[P_GLOW], 0.5); }
  if (move.kind === 'super' || move.kind === 'oath' || move.kind === 'vow') {
    K1[P_GLOW] = Math.max(K1[P_GLOW], 0.8); K2[P_GLOW] = 1; K4[P_GLOW] = 1; K3[P_GLOW] = Math.max(K3[P_GLOW], 0.7); K5[P_GLOW] = Math.max(K5[P_GLOW], 0.7);
  }
  // heavier fighters settle deeper into the chamber; impact squash on heavy blows
  const m = clamp(mass || 1, 0.7, 1.6);
  K1[P_HY] += -(m - 1) * 0.04;
  if (strength >= 2 && path !== FLIP && path !== ROLL) { K2[P_SQUASH] -= 0.02 * strength * 0.5; K4[P_SQUASH] = K2[P_SQUASH]; }

  // ---- timing
  const S = (move.startup | 0) || 4, A = (move.active | 0) || 2, R = (move.recovery | 0) || 8;
  const total = S + A + R;
  const beats = new Float32Array(MAX_BEATS * 2);
  let nb = 0;
  for (let i = 0; i < hits.length && nb < MAX_BEATS; i++) {
    const h = hits[i];
    const at = (h.at | 0) || (S + 1);
    if (nb > 0 && at <= beats[(nb - 1) * 2]) continue;
    beats[nb * 2] = at; beats[nb * 2 + 1] = Math.max(1, (h.len | 0) || A);
    nb++;
  }
  if (nb === 0) {
    const pj = move.projectile;
    const at = pj && pj.spawnAt ? pj.spawnAt | 0 : S + 1;
    beats[0] = clamp(at, 2, total); beats[1] = Math.max(1, Math.min(A, total + 1 - beats[0])); nb = 1;
  }
  const at0 = beats[0];
  const lastEnd = beats[(nb - 1) * 2] + beats[(nb - 1) * 2 + 1];
  // frames from chamber to contact: short for light blows, longer for heavy ones, sharper with snap
  let strikeT = (strength <= 0 ? 2 : strength === 1 ? 2.6 : strength === 2 ? 3.4 : 3.8) / Sx.snap;
  if (path === BEAM || path === CAST || path === LIFT || path === PORTAL || path === BREATH || path === BURST || path === BRACE) strikeT += 1;
  strikeT = clamp(strikeT, 1, Math.max(1, (at0 - 1) * 0.6));

  // ---- procedural rotations
  let spinA = 0, spinB = 0, spinYaw = 0, flipA = 0, flipB = 0, flipPitch = 0;
  if (path === SPIN || (flags & F_SPIN) && (path === SWEEP || path === BACKH || path === SWING || (path === KICK && !air))) {
    // full turns: one per beat for spins; a single 360 for spinning backfists and sweeps
    const turns = path === SPIN ? Math.max(1, nb) : 1;
    spinYaw = -TAU * turns;
    spinA = Math.max(1, at0 - strikeT - 1); spinB = path === SPIN ? lastEnd : at0 + 2;
    if (path !== SPIN) { spinA = Math.max(1, at0 - strikeT - 3); spinB = at0; spinYaw = -TAU; } // the turn completes as the limb lands
  }
  if (path === FLIP || (flags & (F_FLIPB | F_FLIPF))) {
    if (path === FLIP) {
      // the foot meets the target part-way through the turn
      const back = (flags & F_FLIPB) !== 0;
      const frac = back ? 0.36 : 0.67;
      flipA = Math.max(1, at0 - (back ? 4 : 6));
      flipB = flipA + (at0 - flipA) / frac;
      flipPitch = back ? -TAU : TAU;
    } else if (path === ROLL) {
      flipA = Math.max(1, at0 * 0.15); flipB = Math.max(flipA + 2, at0 - 1); flipPitch = TAU;
    }
  } else if (path === ROLL) { flipA = Math.max(1, at0 * 0.15); flipB = Math.max(flipA + 2, at0 - 1); flipPitch = TAU; }

  const cls = new Uint8Array(CLS);
  if (limb === LF || limb === LK || limb === BF) { cls[P_FLX] = 0; cls[P_FLY] = 0; cls[P_FLZ] = 0; cls[P_FLP] = 0; cls[P_KNL] = 0; }
  if (limb === RF || limb === RK || limb === BF) { cls[P_FRX] = 0; cls[P_FRY] = 0; cls[P_FRZ] = 0; cls[P_FRP] = 0; cls[P_KNR] = 0; }
  if (limb === SHO || limb === BODY || limb === HEAD) cls.fill(0); // the whole body is the weapon
  return {
    K0, K1, K2, K3, K4, K5, cls, limb, path, power: pw, flags, air, crouch, strength, known, mode,
    S, A, R, total, beats, nb, at0, lastEnd, strikeT, hop,
    spinA, spinB, spinYaw, flipA, flipB, flipPitch,
    circle: path === PORTAL ? 1 : 0, vib: path === BEAM || path === BREATH ? 1 : 0,
    anim, kind: move.kind || 'normal',
    throwFrames: (move.throw && move.throw.frames) || 0, throwAt: (move.throw && move.throw.damageAt) || 0,
    throwBack: !!(move.throw && move.throw.swapSides) || /(Back|Behind)$/.test(anim), throwSlam: SLAM_THROWS.has(anim),
  };
}

const TB = new Float32Array(POSE_N);

/** The move frame for attackPoseAt (a scratch register, so the frame number is not boxed on the call). */
export const ATTACK_FRAME = new Float64Array(1);

/** attackPoseAt with the frame as an argument (tools and tests). */
export function attackPose(out, M, f) { ATTACK_FRAME[0] = f; return attackPoseAt(out, M); }

/**
 * Attack pose at move frame ATTACK_FRAME[0] (1-based, fractional). out receives the target pose.
 * Startup: K0 -> K1 (anticipation), then K1 -> K2 accelerating so the limb is fully out on the first
 * active frame of the first hit. Each later hit lands on its own first active frame. Recovery: through the
 * follow-through back to the stance, ending exactly on the last recovery frame.
 * Garbage-free: no computed number is passed to a helper (see blend).
 */
export function attackPoseAt(out, M) {
  const f = ATTACK_FRAME[0];
  const at0 = M.at0, sT = M.strikeT;
  if (f < at0) {
    const aEnd = at0 - sT;
    if (f <= aEnd) {
      // anticipation: settle into the coil, creeping deeper at the end
      const u = aEnd > 0 ? Math.min(Math.max(f / aEnd, 0), 1) : 1;
      const v = 1 - u;
      W[0] = (1 - v * v) * (0.94 + 0.06 * u); blend(out, M.K0, M.K1, RAW);
    } else {
      // strike: accelerates into contact (still moving at v = 1); hips and legs arrive about a frame before the fist
      const v = Math.min(Math.max((f - aEnd) / sT, 0), 1);
      const lead = 1 / sT;
      const v1 = Math.min(v + lead, 1), v2 = Math.min(v + lead * 0.4, 1);
      MW[0] = v * v * (2 - v); MW[1] = v1 * v1 * (3 - 2 * v1); MW[2] = v2 * v2 * (3 - 2 * v2);
      mixW(out, M.K1, M.K2, M.cls);
    }
    if (M.circle) {
      // portal: hands trace a ring during the wind-up
      const u = Math.min(Math.max(f / (at0 > 2 ? at0 - 1 : 1), 0), 1);
      const a = u * TAU, r = 0.16 * Math.sin(u * PI);
      out[P_HLY] += Math.sin(a) * r; out[P_HLZ] -= Math.cos(a) * r * 0.8;
      out[P_HRY] -= Math.sin(a) * r; out[P_HRZ] += Math.cos(a) * r * 0.8;
    }
  } else if (f < M.lastEnd) {
    // inside the hits: hold each strike while it is live, re-strike between beats
    const B = M.beats, nb = M.nb;
    let i = 0;
    while (i + 1 < nb && f >= B[(i + 1) * 2]) i++;
    const bi = B[i * 2], bl = B[i * 2 + 1] > 1 ? B[i * 2 + 1] : 1, be = bi + B[i * 2 + 1];
    if (M.mode === 2) {
      const span = M.lastEnd - at0 > 1 ? M.lastEnd - at0 : 1;
      W[0] = (f - at0) / span; blend(out, M.K2, M.K4, SMOOTH);
      const pulse = Math.sin(Math.min(Math.max((f - bi) / bl, 0), 1) * PI) * 0.05;
      if (pulse > 0) { W[0] = pulse; addDeltaW(out, M.K1, M.K2); }
    } else {
      const cur = M.mode === 1 && (i & 1) ? M.K4 : M.K2;
      if (f < be || i + 1 >= nb) {
        // live: hold with a small snap past the target right after contact
        copy(out, cur);
        const snap = Math.sin(Math.min(Math.max((f - bi) / bl * 2.5, 0), 1) * PI) * 0.06;
        if (snap > 0) { W[0] = snap; addDeltaW(out, M.K1, cur); }
      } else {
        // between beats: pull back toward the chamber (K1), then drive into the next strike on its frame
        const nxt = M.mode === 1 && ((i + 1) & 1) ? M.K4 : M.K2;
        const gap = B[(i + 1) * 2] - be;
        const g = Math.min(Math.max((f - be) / (gap > 0.5 ? gap : 0.5), 0), 1);
        W[0] = g * g * (2 - g); blend(out, cur, nxt, RAW);
        const back = Math.sin(Math.min(g * 1.25, 1) * PI) * (M.mode === 1 && cur !== nxt ? 0.32 : 0.55);
        const K1 = M.K1;
        for (let k = 0; k < POSE_N; k++) out[k] += (K1[k] - out[k]) * back;
      }
    }
  } else {
    // recovery: follow-through carries, then the body settles back into the stance on the last frame
    const last = M.nb - 1;
    const endK = M.mode === 1 && (last & 1) ? M.K4 : M.mode === 2 ? M.K4 : M.K2;
    const follow = M.mode === 1 && (last & 1) ? M.K5 : M.K3;
    const rl = M.total + 1 - M.lastEnd > 1 ? M.total + 1 - M.lastEnd : 1;
    const w = Math.min(Math.max((f - M.lastEnd) / rl, 0), 1);
    const hold = M.strength >= 2 ? 0.42 : 0.3;
    let from = follow;
    if (M.mode === 2) {
      // a sweep's follow-through is relative to where it ended
      const K2 = M.K2, K3 = M.K3;
      for (let k = 0; k < POSE_N; k++) TB[k] = endK[k] + (K3[k] - K2[k]);
      from = TB;
    }
    if (w < hold) { W[0] = w / hold; blend(out, endK, from, OUT3); }
    else { W[0] = (w - hold) / (1 - hold); blend(out, from, M.K0, INOUT); }
  }
  // beams and breath shudder while live
  if (M.vib && f >= at0 && f < M.lastEnd) {
    const s = Math.sin(f * 2.9) * 0.008;
    out[P_HLY] += s; out[P_HRY] -= s; out[P_HX] -= 0.004 + s * 0.5;
  }
  // hops: both feet leave the floor between the wind-up and the landing strike
  if (M.hop) {
    const knee = M.limb === LK || M.limb === RK;
    const h0 = Math.max(0, at0 - M.strikeT - (knee ? 5 : 7)), h1 = knee ? at0 * 2 - h0 : at0;
    if (f > h0 && f < h1) {
      const lift = Math.sin((f - h0) / (h1 - h0) * PI) * 0.2;
      out[P_FLY] += lift; out[P_FRY] += lift * 1.1; out[P_HY] += lift * 0.7; out[P_FLP] -= lift * 1.5; out[P_FRP] -= lift * 2;
    }
  }
  // procedural turns
  if (M.spinYaw !== 0 && f > M.spinA && f < M.spinB) {
    const u = (f - M.spinA) / (M.spinB - M.spinA);
    const a = M.spinYaw * u * u * (3 - 2 * u);
    out[P_HYAW] += a; out[P_CYAW] += a * 0.06;
  }
  if (M.flipPitch !== 0 && f > M.flipA && f < M.flipB) {
    const p = (f - M.flipA) / (M.flipB - M.flipA);
    out[P_HPITCH] += M.flipPitch * p * p * (3 - 2 * p);
    const tuck = Math.sin(p * PI);
    if (out[P_FLOC] < tuck) out[P_FLOC] = tuck;
    out[P_HY] += tuck * 0.12;
  }
  return out;
}

// ---------------------------------------------------------------- state poses

/** Context for statePose (one per animator, filled each frame). */
export function createPoseCtx(style) {
  return {
    style: style || DEFAULT_STYLE,
    t: 0, ts: 0, dur: 0, vy: 0, walk: 0, walkDir: 0, dash: 0, hitY: 0.8, strength: 1, prog: 0, spin: 0, back: 0,
    launch: 0, counter: 0, alt: 0, faceDown: 0, hard: 0, wake: 0, from: 0, phase: 0, flip: 0, slam: 0, atFrac: 0.85, sc: 1, variant: 0,
    fly: 0, lean: 0, air: 0,
  };
}

/** Hover the feet (in place) by W[1] metres; bob with time. */
function hoverOn(out, c) {
  const h = W[1];
  const b = Math.sin(c.t * 2.1) * 0.025;
  out[P_HY] += h + b;
  out[P_FLY] += h + b + 0.03; out[P_FRY] += h + b + 0.08;
  out[P_FLP] = -0.65; out[P_FRP] = -0.8;
  out[P_FLX] *= 0.65; out[P_FRX] *= 0.55; out[P_KNL] += 0.1; out[P_KNR] += 0.15;
}

/**
 * Pose for a non-attack state. ctx from createPoseCtx: t (seconds), ts (frames in state), dur (expected
 * frames or 0), vy (m/frame), walk (gait phase), dash (dash cycle phase), walkDir, hitY (0..1 of height),
 * strength, prog (0..1), launch, counter, alt, faceDown, hard, wake, from, flip, back, slam.
 */
export function statePose(out, state, c) {
  const S = c.style || DEFAULT_STYLE;
  const t = c.t, ts = c.ts;
  switch (state) {
    case 'walkF': case 'walkB': {
      copy(out, S.STANCE);
      const dir = c.walkDir;
      if (S.walk === 'glide' || S.hover > 0.03) {
        // flyers and casters drift: no steps, a lean into the direction
        W[1] = S.hover > 0.03 ? S.hover : 0.05; hoverOn(out, c);
        out[P_HPITCH] += 0.12 * dir; out[P_CPITCH] += 0.05 * dir; out[P_HX] += 0.03 * dir;
        out[P_FLX] -= 0.06 * dir; out[P_FRX] -= 0.08 * dir;
        breathe(out, c, 0.4, S); return out;
      }
      // fighting-stance shuffle. Phase c.walk = signed distance travelled / (GAIT_D * stride * scale): it grows
      // walking forward, shrinks walking back. Each foot moves only during its swing window, so planted feet
      // stay fixed in the world; walking back the rear foot steps first automatically.
      {
        const D = GAIT_D * S.stride;
        const phase = c.walk;
        const ph = phase === phase ? phase - Math.floor(phase) : 0;
        // left foot swings over phase 0..0.42, right over 0.5..0.92
        const uL = Math.min(ph / 0.42, 1), uR = Math.min(Math.max((ph - 0.5) / 0.42, 0), 1);
        const sL = uL * uL * (3 - 2 * uL), sR = uR * uR * (3 - 2 * uR);
        const lL = uL < 1 ? Math.sin(uL * PI) : 0, lR = uR > 0 && uR < 1 ? Math.sin(uR * PI) : 0;
        const lift = 0.07 * S.lift;
        out[P_FLX] = S.STANCE[P_FLX] + D * (sL - ph) - D * 0.29;
        out[P_FRX] = S.STANCE[P_FRX] + D * (sR - ph) + D * 0.21;
        out[P_FLY] = S.STANCE[P_FLY] + lL * lift;
        out[P_FRY] = S.STANCE[P_FRY] + lR * lift;
        out[P_FLP] = lL * 0.25; out[P_FRP] = -lR * 0.35;
        out[P_HY] += (-0.018 + Math.cos(ph * PI * 4) * 0.012) * S.walkBob;
        const sw = Math.sin(ph * TAU);
        out[P_HROLL] += sw * (0.025 + 0.05 * S.roll);
        out[P_CYAW] += sw * 0.04;
        // lumbering: the whole body rolls over each planted foot
        const r = sw * S.roll;
        out[P_CROLL] -= r * 0.05; out[P_HZ] += r * 0.025;
        out[P_HLY] += r * 0.03; out[P_HRY] -= r * 0.03;
        const w = S.walk;
        if (w === 'stalk') { out[P_HY] -= 0.02; out[P_CPITCH] += 0.04; }
        else if (w === 'prowl') { out[P_HY] -= 0.06; out[P_CPITCH] += 0.08; out[P_HPITCH] += 0.06; }
        else if (w === 'bounce') { const b = Math.sin(ph * PI * 2); out[P_HY] += (b < 0 ? -b : b) * 0.015; }
      }
      out[P_HX] += (0.03 + S.walkLean * 0.3) * dir; out[P_HPITCH] += (0.06 + S.walkLean) * dir;
      if (dir < 0) { out[P_CPITCH] -= 0.04; out[P_HLY] += 0.04; out[P_HRY] += 0.04; } // walking back: guard up, chest back
      breathe(out, c, 0.4, S); return out;
    }
    case 'crouch': copy(out, S.CROUCH); breathe(out, c, 0.6, S); return out;
    case 'guard': {
      copy(out, S.GUARD);
      if (S.hover > 0.03) { W[1] = S.hover * 0.6; hoverOn(out, c); }
      breathe(out, c, 0.3, S); return out;
    }
    case 'guardCrouch': copy(out, S.GUARD_LOW); return out;
    case 'block': case 'blockCrouch': {
      copy(out, state === 'block' ? S.GUARD : S.GUARD_LOW);
      // the blow drives the guard into the body, then it pushes back out over blockstun
      const p = c.prog;
      let k;
      if (p < 0.12) { const u = 1 - p / 0.12; k = 1 - u * u; } else { const u = Math.min((p - 0.12) / 0.88, 1); k = 1 - u * u * (3 - 2 * u); }
      const s = (0.5 + 0.28 * c.strength) * S.blockReact * k;
      out[P_HX] -= 0.07 * s; out[P_CPITCH] -= 0.12 * s; out[P_NPITCH] -= 0.15 * s; out[P_HY] -= 0.03 * s;
      out[P_HLX] -= 0.07 * s; out[P_HRX] -= 0.06 * s; out[P_HLY] -= 0.03 * s;
      out[P_FRX] -= 0.04 * s; out[P_KNR] += 0.1 * s; out[P_SQUASH] -= 0.02 * s;
      if (c.strength >= 2) { out[P_FLP] += 0.25 * k; out[P_HPITCH] -= 0.08 * k; }
      return out;
    }
    case 'prejump': W[0] = ts / 3; blend(out, S.STANCE, PREJUMP, OUT); if (S.tuck > 1) out[P_HY] *= 1.1; return out;
    case 'jump': {
      if (c.fly > 0) {
        // trait flight: held up over the hips, legs hanging loose from the pelvis (so they trail when it leans),
        // a slow bob with the arms a beat behind; leans into the travel, knees draw up as it sinks
        const L = c.lean, b = Math.sin(c.t * 2.1), s2 = Math.sin(c.t * 1.3 + 0.7);
        const vu = Math.min(Math.max(c.vy * 30, -1), 1), sink = vu < 0 ? -vu : 0;
        copy(out, S.STANCE);
        out[P_HX] = 0; out[P_HY] = 0.03 * b - 0.02; out[P_HZ] = 0;
        out[P_HPITCH] = 0.06 + 0.5 * L - 0.06 * vu;
        out[P_CPITCH] = out[P_CPITCH] * 0.5 + 0.1 * L;
        out[P_NPITCH] -= 0.55 * L;
        out[P_FLX] = 0.06 + 0.02 * s2; out[P_FLY] = 0.04 + 0.1 * sink; out[P_FLZ] = -0.09; out[P_FLP] = -0.8; out[P_FYL] = -0.2;
        out[P_FRX] = -0.07 - 0.02 * s2; out[P_FRY] = 0.13 + 0.14 * sink; out[P_FRZ] = 0.1; out[P_FRP] = -0.95; out[P_FYR] = -0.5;
        out[P_KNL] = 0.12; out[P_KNR] = 0.2; out[P_FLOC] = 1;
        const ab = Math.sin(c.t * 2.1 - 0.9) * 0.02;
        out[P_HLY] += ab; out[P_HRY] += ab; out[P_HLX] += 0.04 * L; out[P_HRX] += 0.03 * L;
        return out;
      }
      // rising: stretch then tuck; falling: legs reach for the floor
      const k = Math.min(Math.max(0.5 - c.vy * 4, 0), 1);
      if (S.hover > 0.03 || S.dash === 'fly') {
        // flyers rise without tucking
        W[0] = k; blend(out, AIR_RISE, AIR_FALL, SMOOTH); out[P_HY] = -0.05; out[P_FLY] += 0.1; out[P_FRY] += 0.15;
      } else if (k < 0.5) { W[0] = k * 2; blend(out, AIR_RISE, AIR_TUCK, SMOOTH); }
      else { W[0] = k * 2 - 1; blend(out, AIR_TUCK, AIR_FALL, SMOOTH); }
      if (S.tuck > 1.05 && k > 0.2 && k < 0.8) { const tk = 0.24 * (S.tuck - 1); out[P_FLY] += tk; out[P_FRY] += tk; }
      if (c.dur <= 0) return out;
      const p = Math.min(Math.max(ts / c.dur, 0), 1);
      const dir = c.walkDir;
      if (dir !== 0 && S.jumpFlip > 0.5) {
        // acrobats flip: forward jumps somersault forward, back jumps flip backward
        const u = Math.min(Math.max((p - 0.12) / 0.66, 0), 1);
        out[P_HPITCH] += dir * TAU * u * u * (3 - 2 * u);
        const tk = Math.sin(u * PI);
        out[P_FLY] += 0.12 * tk; out[P_FRY] += 0.14 * tk; out[P_HLY] -= 0.2 * tk; out[P_HRY] -= 0.2 * tk;
      } else if (dir > 0) out[P_HPITCH] += Math.sin(p * PI) * 0.45;
      else if (dir < 0) out[P_HPITCH] -= Math.sin(p * PI) * 0.25;
      return out;
    }
    case 'psych': {
      // a feint: the strike is pulled before it lands; a quick shrug (chest back, hands open up by the
      // shoulders, head cocked), then straight back to the guard. c.prog runs 0..1 over the feint recovery.
      const p = c.prog, u = p < 0.3 ? p / 0.3 : 1 - (p - 0.3) / 0.7;
      const k = u * u * (3 - 2 * u);
      copy(out, c.air > 0 ? AIR_FALL : S.STANCE);
      out[P_HY] += 0.03 * k; out[P_HPITCH] -= 0.06 * k; out[P_CPITCH] -= 0.16 * k; out[P_CROLL] += 0.08 * k;
      out[P_NPITCH] -= 0.12 * k; out[P_NYAW] += 0.25 * k;
      out[P_HLX] -= 0.06 * k; out[P_HLY] += 0.1 * k; out[P_HLZ] -= 0.08 * k;
      out[P_HRX] -= 0.04 * k; out[P_HRY] += 0.14 * k; out[P_HRZ] += 0.08 * k;
      out[P_ELL] += 0.4 * k; out[P_ELR] += 0.4 * k; out[P_FISTL] -= 0.7 * k; out[P_FISTR] -= 0.7 * k; out[P_SQUASH] += 0.03 * k;
      return out;
    }
    case 'land': {
      W[0] = ts / 6; blend(out, LAND, S.STANCE, SMOOTH);
      if (S.weight > 1.2 || S.tuck > 1.1) out[P_HY] -= 0.05 * (1 - Math.min(ts / 6, 1));
      return out;
    }
    case 'dashF': case 'dashB': case 'tagIn': {
      // dashes by the fighter's dash style; a tag partner runs in from the near edge
      const dir = state === 'dashB' ? -1 : 1, tag = state === 'tagIn';
      const p = !tag && c.dur > 0 ? Math.min(Math.max(ts / c.dur, 0), 1) : 0.5;
      const kind = tag ? 'run' : dir > 0 ? S.dash : S.backdash;
      if (kind === 'fly' || kind === 'glide') {
        // flight: tip toward horizontal (forward) or lean back (backward), legs trailing
        const k = Math.sin(Math.min(p * 1.2, 1) * PI * 0.5 + (p > 0.8 ? -(p - 0.8) * 4 : 0));
        copy(out, S.STANCE);
        W[1] = S.hover > 0.08 ? S.hover : 0.08; hoverOn(out, c);
        if (dir > 0) { W[0] = Math.min(Math.max(k, 0), 1) * (kind === 'fly' ? 0.8 : 0.4); blend(out, out, FLY_POSE, LIN); }
        else { out[P_HPITCH] -= 0.3 * k; out[P_CPITCH] -= 0.15 * k; out[P_FLX] += 0.1 * k; out[P_FRX] += 0.06 * k; out[P_FLY] += 0.08 * k; }
        return out;
      }
      if (dir < 0 && kind === 'flip') {
        // back handspring: hands reach back to the floor while the body turns over backward
        copy(out, S.STANCE);
        const u = Math.min(Math.max((p - 0.05) / 0.85, 0), 1);
        out[P_HPITCH] -= TAU * u * u * (3 - 2 * u);
        const tk = Math.sin(u * PI);
        out[P_FLOC] = tk; out[P_FLY] += 0.25 * tk; out[P_FRY] += 0.25 * tk; out[P_HY] += 0.2 * tk;
        out[P_HLY] += 0.4 * tk; out[P_HRY] += 0.4 * tk;
        return out;
      }
      if (dir < 0 || kind === 'hop') {
        // a quick hop: both feet leave the floor in the middle, land braced
        const k = Math.sin(p * PI);
        W[0] = k; blend(out, S.STANCE, DASH_B, LIN);
        if (dir > 0) { out[P_HPITCH] += 0.3 * k; out[P_HX] += 0.05 * k; out[P_FLY] = ANK + k * 0.12; out[P_FRY] = ANK + k * 0.16; }
        if (p > 0.82) out[P_HY] -= Math.sin((p - 0.82) / 0.18 * PI) * 0.07;
        return out;
      }
      // running: real steps driven by the distance travelled (phase c.dash = distance / stride), so planted
      // feet do not slide. Each foot is planted for half a cycle, moving back under the body exactly as fast
      // as the body moves forward, then swings forward lifted. Phase 0 = the fighting stance.
      let amt = 1, stride = 1.15;
      if (tag) copy(out, DASH_F);
      else {
        amt = Math.sin(Math.min(p * 1.6, 1) * PI * 0.5) * (p > 0.85 ? 1 - (p - 0.85) / 0.15 * 0.6 : 1);
        W[0] = amt; blend(out, S.STANCE, DASH_F, LIN);
        stride = kind === 'charge' ? 0.9 : kind === 'blur' ? 1.25 : 1;
      }
      {
        const D = RUN_D * stride;
        const phase = c.dash;
        const ph = phase === phase ? phase - Math.floor(phase) : 0; // NaN-safe
        const uR = ph < 0.5 ? ph + 0.5 : ph - 0.5;
        const lL = ph < 0.5 ? 0 : Math.sin((ph - 0.5) * 2 * PI), lR = uR < 0.5 ? 0 : Math.sin((uR - 0.5) * 2 * PI);
        const vL = (ph - 0.5) * 2, vR = (uR - 0.5) * 2;
        out[P_FLX] = (ph < 0.5 ? D * (0.25 - ph) : D * (0.5 * vL * vL * (3 - 2 * vL) - 0.25)) - 0.01;
        out[P_FRX] = (uR < 0.5 ? D * (0.25 - uR) : D * (0.5 * vR * vR * (3 - 2 * vR) - 0.25)) - 0.01;
        out[P_FLY] = ANK + lL * 0.16 * amt; out[P_FRY] = ANK + lR * 0.16 * amt;
        out[P_FLP] = lL * 0.4 * amt; out[P_FRP] = -lR * 0.6 * amt;
        out[P_FYL] = -0.1; out[P_FYR] = -0.35;
        out[P_FLZ] = -0.06; out[P_FRZ] = 0.08;
        out[P_HY] += (-0.03 + Math.cos(ph * PI * 4) * 0.025) * amt;
        // arms pump opposite to the legs
        const sw = Math.sin(ph * TAU);
        out[P_HLX] += sw * 0.12 * amt; out[P_HRX] -= sw * 0.12 * amt;
        out[P_CYAW] += sw * 0.08 * amt;
      }
      if (tag) { out[P_HPITCH] += 0.05; return out; }
      if (kind === 'blur') {
        // speedster: deep lean, arms swept back
        out[P_HPITCH] += 0.3 * amt; out[P_CPITCH] += 0.15 * amt; out[P_NPITCH] -= 0.35 * amt;
        out[P_HFOL] = 1; out[P_HLX] -= 0.45 * amt; out[P_HLY] -= 0.35 * amt; out[P_HRX] -= 0.5 * amt; out[P_HRY] -= 0.35 * amt;
        out[P_FISTL] = 1 - amt; out[P_FISTR] = 1 - amt;
      } else if (kind === 'charge') {
        out[P_HYAW] -= 0.35 * amt; out[P_CYAW] -= 0.2 * amt; out[P_SHL] += 0.08 * amt; out[P_HY] -= 0.04 * amt;
      }
      // brake: lead foot plants, body pitches back over it
      if (p > 0.82) {
        const br = Math.sin((p - 0.82) / 0.18 * PI);
        out[P_HPITCH] -= 0.15 * br * (kind === 'blur' ? 1.5 : kind === 'charge' ? 1.1 : 1); out[P_HY] -= 0.05 * br;
      }
      return out;
    }
    case 'hitHigh': case 'hitLow': case 'hitCrouch': {
      let reel = HIT_HEAD;
      if (state === 'hitLow') reel = HIT_LOW;
      else if (state === 'hitCrouch') reel = HIT_CROUCH;
      else if (c.hitY < 0.62) reel = HIT_GUT;
      else if (c.alt & 1) reel = HIT_HEAD2;
      const amp = Math.min(Math.max((0.55 + c.strength * 0.2) * (c.counter ? 1.15 : 1) * S.hitReact, 0.4), 1.5);
      // snap in over two frames, hold, then recover over the last part of hitstun
      const p = c.prog;
      const v = 1 - Math.min(ts / 2, 1);
      const snapIn = 1 - v * v * v;
      let k;
      if (p < 0.62) { const u = 1 - p / 0.62; k = 1 - 0.2 * (1 - u * u); } else { const u = Math.min((p - 0.62) / 0.38, 1); k = 0.8 * (1 - u * u * (3 - 2 * u)); }
      W[0] = k * snapIn * amp; blend(out, state === 'hitCrouch' ? S.CROUCH : S.STANCE, reel, RAW);
      return out;
    }
    case 'crumple': {
      // spun round, knees go, falls forward onto the face
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 60), 1);
      if (p < 0.4) { W[0] = p / 0.4; blend(out, HIT_GUT, KNEES, SMOOTH); }
      else { W[0] = (p - 0.4) / 0.6; blend(out, KNEES, PRONE, IN); }
      const u = Math.min(p / 0.45, 1);
      out[P_HYAW] -= TAU * u * u * (3 - 2 * u);
      out[P_NPITCH] += Math.sin(p * 9) * 0.1 * (1 - p);
      return out;
    }
    case 'hitAir': {
      // tumbling: orientation follows the arc (back first rising, flat at the top, back-down falling)
      W[0] = 0.5 - c.vy * 3.5; blend(out, HIT_AIR, FALL_FLAT, SMOOTH);
      out[P_HPITCH] -= 0.12 * c.strength;
      if (c.launch && c.strength >= 2) { const u = Math.min(ts / (22 + c.strength * 4), 1); out[P_HPITCH] -= TAU * u * u * (3 - 2 * u); }
      if (c.spin) { const u = Math.min(ts / 24, 1); out[P_HYAW] -= TAU * u * u * (3 - 2 * u); }
      // limbs flail a little
      const fl = Math.sin(ts * 0.45) * 0.08;
      out[P_HLY] += fl; out[P_HRY] -= fl; out[P_FLY] += fl * 0.5; out[P_FRY] -= fl * 0.5;
      // a fresh juggle hit snaps the body
      const snap = (1 - Math.min(ts / 6, 1)) * 0.25;
      out[P_CPITCH] -= snap; out[P_NPITCH] -= snap;
      return out;
    }
    case 'wallSplat': {
      copy(out, WALLSPLAT);
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 40), 1);
      const imp = 1 - Math.min(ts / 5, 1);
      out[P_SQUASH] -= imp * 0.08; out[P_HX] -= imp * 0.04;
      out[P_HY] -= p * p * 0.3; out[P_NPITCH] += p * p * 0.5;
      return out;
    }
    case 'knockdown': {
      copy(out, c.faceDown ? PRONE : LYING);
      // impact: the body bounces once and settles (harder for hard knockdowns)
      const amp = c.hard ? 0.1 : 0.06;
      const b = ts < 12 ? Math.sin(ts / 12 * PI) * amp * (1 - ts / 12) : 0;
      out[P_HY] += b; out[P_CPITCH] -= b * 2; out[P_NPITCH] += b * 3;
      out[P_FLY] += b * 1.5; out[P_FRY] += b; out[P_HLY] += b * 2; out[P_HRY] += b * 1.5;
      // breathing on the floor
      out[P_CPITCH] += Math.sin(t * 3) * 0.015;
      return out;
    }
    case 'ko': {
      if (c.from === 1) {
        // knocked out on the feet: knees go, then the body topples back
        const p = Math.min(ts / 48, 1);
        if (p < 0.38) { W[0] = p / 0.38; blend(out, HIT_HEAD, KNEES, SMOOTH); }
        else { W[0] = (p - 0.38) / 0.62; blend(out, KNEES, LYING_KO, IN); }
        if (p > 0.95) out[P_HY] += Math.sin(Math.min(Math.max((ts - 46) / 10, 0), 1) * PI) * 0.04;
        return out;
      }
      copy(out, c.faceDown ? PRONE : LYING_KO);
      const b = ts < 14 ? Math.sin(ts / 14 * PI) * 0.09 * (1 - ts / 14) : 0;
      out[P_HY] += b; out[P_CPITCH] -= b * 2; out[P_FLY] += b * 2; out[P_FRY] += b * 1.5; out[P_HLY] += b * 2.5; out[P_HRY] += b * 2;
      out[P_NYAW] = 0.3 + 0.7 * Math.min(ts / 30, 1);
      return out;
    }
    case 'wakeup': {
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 16), 1);
      if (c.faceDown) {
        // push up, knee under, stand
        if (p < 0.4) { W[0] = p / 0.4; blend(out, PRONE, PUSHUP, SMOOTH); }
        else if (p < 0.75) { W[0] = (p - 0.4) / 0.35; blend(out, PUSHUP, KNEEL, SMOOTH); }
        else { W[0] = (p - 0.75) / 0.25; blend(out, KNEEL, S.STANCE, SMOOTH); }
      } else if (c.wake === 1) {
        // quick rise: kip-up
        if (p < 0.35) { W[0] = p / 0.35; blend(out, LYING, KIPUP, IN); }
        else if (p < 0.7) { W[0] = (p - 0.35) / 0.35; blend(out, KIPUP, CROUCH, OUT); }
        else { W[0] = (p - 0.7) / 0.3; blend(out, CROUCH, S.STANCE, SMOOTH); }
      } else if (c.wake === 3) {
        // after a back roll: rise from a crouch
        W[0] = p; blend(out, KNEEL, S.STANCE, SMOOTH);
      } else if (p < 0.35) { W[0] = p / 0.35; blend(out, LYING, SITUP, SMOOTH); }
      else if (p < 0.75) { W[0] = (p - 0.35) / 0.4; blend(out, SITUP, CROUCH, SMOOTH); }
      else { W[0] = (p - 0.75) / 0.25; blend(out, CROUCH, S.STANCE, SMOOTH); }
      return out;
    }
    case 'backRoll': {
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 30), 1);
      copy(out, AIR);
      out[P_HY] = -0.55 + Math.sin(p * PI) * 0.05; out[P_HPITCH] = -1.5 - p * (TAU - 1.5);
      out[P_FLX] = 0.15; out[P_FLY] = 0.55; out[P_FRX] = 0.1; out[P_FRY] = 0.5; out[P_CPITCH] = 0.5;
      out[P_HFOL] = 0; out[P_HLX] = -0.15; out[P_HLY] = 0.3; out[P_HRX] = -0.12; out[P_HRY] = 0.3;
      if (p > 0.8) { W[0] = (p - 0.8) / 0.2; blend(out, out, KNEEL, LIN); }
      return out;
    }
    case 'throwing': {
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 30), 1), d = c.atFrac;
      if (c.slam) {
        // lift overhead, slam down at the damage frame
        const d1 = d * 0.55;
        if (p < d1) { W[0] = p / d1; blend(out, GRAB, LIFT_HOLD, SMOOTH); }
        else if (p < d) {
          const u = (p - d1) / (d - d1);
          W[0] = u; blend(out, LIFT_HOLD, HURL, IN);
          out[P_HYAW] = LIFT_HOLD[P_HYAW] + (-0.3 - LIFT_HOLD[P_HYAW]) * u;
        } else { W[0] = (p - d) / (1 - d); blend(out, HURL, S.STANCE, SMOOTH); }
        return out;
      }
      const d1 = d * 0.4;
      if (p < d1) copy(out, GRAB);
      else if (p < d) { W[0] = (p - d1) / (d - d1); blend(out, GRAB, HURL, SMOOTH); }
      else { W[0] = (p - d) / (1 - d); blend(out, HURL, S.STANCE, SMOOTH); }
      if (c.back) out[P_HYAW] += Math.sin(Math.min(Math.max((p - 0.2) / (d - 0.1), 0), 1) * PI) * 1.4;
      return out;
    }
    case 'thrown': {
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 44), 1), d = c.atFrac;
      copy(out, HELD);
      const u = Math.min(p / d, 1);
      out[P_HPITCH] -= u * u * (3 - 2 * u) * 1.2;
      if (p >= d) { W[0] = (p - d) / (1 - d); blend(out, out, FALL_FLAT, OUT); }
      const kick = Math.sin(ts * 0.6) * 0.06 * (1 - p);
      out[P_FLY] += kick; out[P_FRY] -= kick;
      return out;
    }
    case 'throwTech': W[0] = ts / 16; blend(out, GRAB, TECH, OUT); return out;
    case 'breakaway': W[0] = ts / 14; blend(out, CROUCH, BREAK, OUT3); out[P_GLOW] = 1; return out;
    case 'pgWhiff': {
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 20), 1);
      W[0] = Math.sin(Math.min(p * 1.3, 1) * PI * 0.5 + 0.2); blend(out, S.STANCE, STAGGER, LIN);
      return out;
    }
    case 'parry': {
      const p = Math.min(ts / 14, 1);
      if (p < 0.35) { W[0] = p / 0.35; blend(out, S.GUARD, PARRY, OUT3); }
      else { W[0] = (p - 0.35) / 0.65; blend(out, PARRY, S.GUARD, SMOOTH); }
      return out;
    }
    case 'intro': {
      // signature pose, breathing, settling into the stance at the end
      let k = 0;
      if (c.dur > 0) { const u = Math.min(Math.max((ts / c.dur - 0.62) / 0.3, 0), 1); k = u * u * (3 - 2 * u); }
      W[0] = k; blend(out, S.introPose, S.STANCE, LIN);
      if (S.hover > 0.03 && k > 0) { W[1] = S.hover * k; hoverOn(out, c); }
      breathe(out, c, 0.5, S);
      return out;
    }
    case 'win': {
      // two victory poses: the animator alternates them round by round (c.variant)
      W[0] = ts / 22; blend(out, S.STANCE, c.variant ? S.winPose2 : S.winPose, OUT3);
      const wm = c.variant ? S.winMotion2 : S.winMotion;
      if (wm === 'pump') {
        // punches the air twice, then holds
        const pumps = Math.min(Math.max((ts - 18) / 40, 0), 1);
        const v = Math.sin(pumps * TAU * 2) * (1 - pumps) * 0.12;
        out[P_HRY] += v; out[P_HLY] += v * 0.3; out[P_HY] += (v < 0 ? -v : v) * 0.15;
      } else if (wm === 'float') {
        const f = Math.sin(t * 1.6) * 0.03;
        out[P_HY] += f; out[P_FLY] += f; out[P_FRY] += f;
      } else if (wm === 'turn') {
        // a flourish: half a turn toward the camera and back
        out[P_HYAW] -= Math.sin(Math.min(ts / 40, 1) * PI) * 0.6;
      } else if (wm === 'breathe') breathe(out, c, 1.2, S);
      breathe(out, c, 0.5, S);
      return out;
    }
    case 'lose': {
      if (c.from === 2) {
        // was lying knocked out: rises slowly to the defeated pose
        const p = Math.min(ts / 70, 1);
        if (p < 0.5) { W[0] = p / 0.5; blend(out, LYING_KO, SITUP, SMOOTH); }
        else { W[0] = (p - 0.5) / 0.5; blend(out, SITUP, S.losePose, SMOOTH); }
        return out;
      }
      W[0] = ts / 30; blend(out, S.STANCE, S.losePose, SMOOTH);
      breathe(out, c, 1.4, S);
      return out;
    }
    case 'vow': copy(out, VOW); out[P_GLOW] = 0.6 + 0.4 * Math.sin(t * 9); breathe(out, c, 0.6, S); return out;
    // ---- tag team (contract section 11): partner entering, leaving, jumping in for an assist
    case 'tagOut': case 'tagLeave': {
      // backs off with a hop toward the edge, guard dropping
      const p = Math.min(ts / (c.dur > 0 ? c.dur : 24), 1);
      copy(out, DASH_B);
      const h = Math.sin(Math.min(p * 2, 1) * PI) * 0.12;
      out[P_FLY] += h; out[P_FRY] += h; out[P_HY] += h * 0.6;
      out[P_HLX] -= 0.1 * p; out[P_HRX] -= 0.1 * p;
      return out;
    }
    case 'assistIn': {
      // leaps in: tucked, arms ready, then reaching for the floor
      W[0] = 0.5 - c.vy * 4; blend(out, AIR_TUCK, AIR_FALL, SMOOTH);
      out[P_HPITCH] += 0.25; out[P_HLX] += 0.08;
      return out;
    }
    case 'assistOut': {
      const u = Math.min(ts / (c.dur > 0 ? c.dur : 18), 1);
      const e = u * u * (3 - 2 * u);
      W[0] = e; blend(out, AIR_RISE, AIR_TUCK, LIN);
      out[P_HPITCH] -= TAU * e * 0.5; // half a back flip away
      return out;
    }
    case 'partner': copy(out, S.STANCE); breathe(out, c, 1, S); return out;
    default: {
      copy(out, S.STANCE);
      if (S.hover > 0.03) { W[1] = S.hover; hoverOn(out, c); }
      breathe(out, c, 1, S);
      return out;
    }
  }
}

/** Stride multiplier of the run cycle for a dash style (the animator advances the phase with the same value). */
export function runStride(style, state) {
  const S = style || DEFAULT_STYLE;
  if (state === 'tagIn') return 1.15;
  const k = S.dash;
  return k === 'charge' ? 0.9 : k === 'blur' ? 1.25 : 1;
}

export const RUN_D = 1.1; // metres per full running cycle at 1.8 m

/** Idle breathing and weight shifting (amp 0..1, a constant at every call), shaped by the style; time c.t. */
export function breathe(out, c, amp, S) {
  const t = c.t;
  const r = S.breathRate, a = amp * S.breath, sw = amp * S.sway;
  const b = Math.sin(t * 2.4 * r), s = Math.sin(t * 0.83 * r + 1.3);
  out[P_HY] += b * 0.009 * a;
  out[P_CPITCH] += b * 0.025 * a;
  out[P_HX] += s * 0.012 * sw;
  out[P_HROLL] += s * 0.015 * sw;
  out[P_SHL] += b * 0.006 * a; out[P_SHR] += b * 0.006 * a;
  // hands hanging at the knees (S.hang) stay there through the breath
  const hk = 1 - 0.85 * S.hang;
  out[P_HLY] += Math.sin(t * 2.4 * r + 0.6) * 0.012 * a * hk; out[P_HRY] += Math.sin(t * 2.4 * r + 1.1) * 0.01 * a * hk;
  out[P_NPITCH] += Math.sin(t * 1.1) * 0.02 * amp;
  if (S.heave > 0) {
    // big shoulders rise and fall with each breath
    const hv = b * S.heave * amp;
    out[P_SQUASH] += hv * 0.012; out[P_CPITCH] -= hv * 0.02;
    out[P_HLY] += hv * 0.02 * hk; out[P_HRY] += hv * 0.02 * hk;
  }
  if (S.bounce > 0) {
    // light on the balls of the feet
    const sb = Math.sin(t * 4.4);
    const bb = (sb < 0 ? -sb : sb) * 0.022 * S.bounce * amp;
    out[P_HY] += bb; out[P_FLY] += bb * 0.25; out[P_FRY] += bb * 0.6; out[P_FRP] -= bb * 4;
  }
}

export const GAIT_D = 0.62; // metres per full cycle at 1.8 m (before the style's stride)

export const BASES = { STANCE, CROUCH, AIR, GUARD };
/** Every state name statePose gives its own pose (the rest fall back to the idle stance). */
export const STATE_POSES = ['intro', 'idle', 'walkF', 'walkB', 'crouch', 'guard', 'guardCrouch', 'prejump', 'jump', 'land', 'dashF', 'dashB',
  'block', 'blockCrouch', 'hitHigh', 'hitLow', 'hitCrouch', 'hitAir', 'crumple', 'wallSplat', 'knockdown', 'wakeup', 'backRoll', 'thrown',
  'throwing', 'throwTech', 'breakaway', 'pgWhiff', 'ko', 'win', 'lose', 'vow', 'parry', 'tagIn', 'tagOut', 'tagLeave', 'assistIn', 'assistOut', 'partner', 'psych'];

// ---------------------------------------------------------------- warm-up

let WARMED = false;
/**
 * Run statePose through every state and branch once at load, with fractional numbers, so V8 has type
 * feedback for all of it before it optimises. Otherwise the first knockdown or back roll mid-match
 * throws the optimised code away (a deopt), and a function this size takes many seconds to be optimised
 * again: meanwhile it runs unoptimised, slower and boxing every number it computes. About 1100 calls.
 */
export function warmPoses() {
  if (WARMED) return;
  WARMED = true;
  const styles = [DEFAULT_STYLE];
  // every dash, walk and win word, hover and flips; fractional numbers in every style field
  for (let i = 0; i < 7; i++) {
    const a = { archetype: Object.keys(ARCHETYPES)[i * 3 % 20], dash: { forward: DASH_STYLES[i], back: DASH_STYLES[(i + 3) % 7] },
      walk: { gait: WALK_STYLES[i % 6] }, poses: { winMotion: WIN_MOTIONS[i % 5] } };
    for (const k in STYLE_DEFAULTS) a[k] = STYLE_DEFAULTS[k] + 0.0137 * (i + 1);
    a.hover = i & 1 ? 0.0613 : 0; a.jumpFlip = i % 3 === 0 ? 1 : 0.25; a.heave = i & 2 ? 0.37 : 0; a.bounce = i & 4 ? 0.41 : 0;
    styles.push(compileStyle(null, a));
  }
  const out = new Float32Array(POSE_N), c = createPoseCtx(DEFAULT_STYLE);
  const all = STATE_POSES.concat(['attack', 'off']);
  const styled = ['idle', 'walkF', 'walkB', 'dashF', 'dashB', 'guard', 'jump', 'intro', 'win', 'land', 'prejump'];
  for (let si = 0; si < styles.length; si++) {
    c.style = styles[si];
    const names = si < 2 ? all : styled;
    for (let ni = 0; ni < names.length; ni++) {
      for (let v = 0; v < (si < 2 ? 10 : 4); v++) {
        const q = v + si;
        c.t = 0.31 + q * 0.77; c.ts = [0.5, 1.5, 3.25, 5.5, 7.5, 13.75, 26.5, 47.25, 75.5, 120.5][v];
        c.dur = v & 1 ? 0 : [18, 24, 30, 42, 60][v >> 1]; c.prog = (v + 0.5) / 10;
        c.vy = [-0.12, 0.08, -0.02, 0.15, 0.001, -0.06, 0.03, -0.2, 0.11, -0.31][v];
        c.walk = q * 0.37 + 0.11; c.dash = q * 0.29 + 0.05; c.walkDir = (q % 3) - 1;
        c.hitY = v & 1 ? 0.5 : 0.9; c.strength = q % 4; c.counter = v & 1; c.launch = (v >> 1) & 1; c.spin = (v >> 2) & 1;
        c.alt = q & 1; c.faceDown = (q >> 1) & 1; c.hard = v & 1; c.wake = q % 4; c.from = q % 3; c.back = v & 1;
        c.slam = (q >> 1) & 1; c.atFrac = 0.6 + 0.031 * v; c.variant = (q >> 1) & 1;
        c.fly = (v >> 1) & 1; c.lean = (q % 5) * 0.37 - 0.71; c.air = (v >> 2) & 1;
        statePose(out, names[ni], c);
      }
    }
  }
}
