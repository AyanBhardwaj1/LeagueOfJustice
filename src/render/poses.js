// League of Justice: procedural poses for the grey-box puppets. Owner: render.
//
// Each fighter state (view.p[i].state, names from src/sim/layout.js) and each attack (view.p[i].move ->
// the move's `anim` clip id from the fighter file) produces a target pose vector (see puppet.js).
// Attacks are synthesised from four key poses built once at load:
//   K0 base (stance / crouch / air), K1 chamber (wind-up: weight back, hips and shoulders coiled),
//   K2 strike (limb on the move's own hitbox, hips leading, weight forward), K3 follow-through.
// Startup frames go K0 -> K1 -> K2 (full extension exactly on the first active frame), active holds K2,
// recovery goes K2 -> K3 -> K0. A move's strike point comes from its first hitbox, so the limb
// always lands where the sim's box is, for every fighter and every size.
//
// Nothing here allocates during a round: key poses live in Float32Arrays made at load.

import {
  POSE_N,
  P_HX, P_HY, P_HPITCH, P_HYAW, P_HROLL, P_CPITCH, P_CYAW, P_CROLL, P_NPITCH, P_NYAW,
  P_FLX, P_FLY, P_FLZ, P_FLP, P_FRX, P_FRY, P_FRZ, P_FRP,
  P_HLX, P_HLY, P_HLZ, P_HRX, P_HRY, P_HRZ, P_SHL, P_SHR, P_ELL, P_ELR, P_KNL, P_KNR,
  P_FISTL, P_FISTR, P_FYL, P_FYR, P_HFOL, P_FLOC, P_ELUP, P_GLOW, P_SQUASH,
} from './puppet.js';
import { clamp, lerp, smooth, easeOut, easeIn, easeInOut, easeOut3 } from './mathx.js';

const ANK = 0.081; // ankle height at 1.8 m

function pose(fields) {
  const p = new Float32Array(POSE_N);
  for (const k in fields) p[+k] = fields[k];
  return p;
}
export function copyPose(dst, src) { for (let i = 0; i < POSE_N; i++) dst[i] = src[i]; return dst; }
const copy = copyPose;
export function mix(out, a, b, t) { for (let i = 0; i < POSE_N; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }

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

// airborne (feet in pelvis space)
export const AIR = pose({
  [P_HX]: 0, [P_HY]: 0.0, [P_HPITCH]: 0.1, [P_HYAW]: -0.45,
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

const DASH_F = pose({
  [P_HX]: 0.08, [P_HY]: -0.16, [P_HPITCH]: 0.38, [P_HYAW]: -0.4, [P_CPITCH]: 0.25, [P_CYAW]: -0.1, [P_NPITCH]: -0.2, [P_NYAW]: 0.45,
  [P_FLX]: 0.48, [P_FLY]: ANK + 0.03, [P_FLZ]: -0.08, [P_FYL]: -0.05, [P_FLP]: 0.15,
  [P_FRX]: -0.42, [P_FRY]: ANK + 0.05, [P_FRZ]: 0.1, [P_FYR]: -0.6, [P_FRP]: -0.5,
  [P_HLX]: 0.36, [P_HLY]: 1.36, [P_HLZ]: -0.06, [P_HRX]: 0.2, [P_HRY]: 1.4, [P_HRZ]: 0.14,
  [P_KNL]: 0.2, [P_KNR]: 0.25, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
});
const DASH_B = pose({
  [P_HX]: -0.06, [P_HY]: -0.05, [P_HPITCH]: -0.12, [P_HYAW]: -0.55, [P_CPITCH]: -0.05, [P_CYAW]: -0.25, [P_NPITCH]: 0.1, [P_NYAW]: 0.6,
  [P_FLX]: 0.1, [P_FLY]: ANK + 0.12, [P_FLZ]: -0.08, [P_FYL]: -0.2, [P_FLP]: -0.3,
  [P_FRX]: -0.2, [P_FRY]: ANK + 0.06, [P_FRZ]: 0.12, [P_FYR]: -0.95, [P_FRP]: -0.4,
  [P_HLX]: 0.32, [P_HLY]: 1.48, [P_HLZ]: -0.06, [P_HRX]: 0.14, [P_HRY]: 1.5, [P_HRZ]: 0.14,
  [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1,
});

// hit reels (strength scales the distance from STANCE)
const HIT_HEAD = pose({
  [P_HX]: -0.1, [P_HY]: -0.1, [P_HPITCH]: -0.12, [P_HYAW]: -0.3, [P_HROLL]: 0.06,
  [P_CPITCH]: -0.4, [P_CYAW]: 0.25, [P_CROLL]: -0.1, [P_NPITCH]: -0.6, [P_NYAW]: 0.2,
  [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.09, [P_FYL]: -0.15, [P_FLP]: 0.2,
  [P_FRX]: -0.3, [P_FRY]: ANK, [P_FRZ]: 0.12, [P_FYR]: -0.95,
  [P_HLX]: 0.18, [P_HLY]: 1.25, [P_HLZ]: -0.32, [P_HRX]: -0.1, [P_HRY]: 1.2, [P_HRZ]: 0.34,
  [P_ELL]: 0.6, [P_ELR]: 0.6, [P_KNL]: 0.3, [P_KNR]: 0.35, [P_FISTL]: 0.3, [P_FISTR]: 0.3, [P_HFOL]: 1, [P_SQUASH]: -0.04,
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
const SITUP = pose({
  [P_HX]: -0.15, [P_HY]: -0.68, [P_HPITCH]: -0.5, [P_HYAW]: -0.3, [P_CPITCH]: 0.5, [P_CYAW]: -0.1, [P_NPITCH]: 0.1, [P_NYAW]: 0.4,
  [P_FLX]: 0.35, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FLP]: 0.2, [P_FRX]: 0.25, [P_FRY]: ANK, [P_FRZ]: 0.16, [P_FYR]: -0.5,
  [P_HLX]: -0.35, [P_HLY]: 0.06, [P_HLZ]: -0.3, [P_HRX]: -0.3, [P_HRY]: 0.06, [P_HRZ]: 0.32,
  [P_KNL]: 0.5, [P_KNR]: 0.6, [P_FISTL]: 0.2, [P_FISTR]: 0.2, [P_HFOL]: 0,
});
const KNEEL = pose({
  [P_HX]: -0.05, [P_HY]: -0.42, [P_HPITCH]: 0.1, [P_HYAW]: -0.35, [P_CPITCH]: 0.45, [P_CYAW]: -0.1, [P_NPITCH]: 0.5, [P_NYAW]: 0.3,
  [P_FLX]: 0.3, [P_FLY]: ANK, [P_FLZ]: -0.1, [P_FYL]: -0.1,
  [P_FRX]: -0.42, [P_FRY]: 0.07, [P_FRZ]: 0.12, [P_FRP]: -1.2, [P_FYR]: -0.3,
  [P_HLX]: 0.34, [P_HLY]: 0.58, [P_HLZ]: -0.1, [P_HRX]: 0.26, [P_HRY]: 0.66, [P_HRZ]: 0.08,
  [P_KNL]: 0.3, [P_KNR]: 0.1, [P_FISTL]: 0.3, [P_FISTR]: 0.5, [P_HFOL]: 0,
});
const WIN = pose({
  [P_HX]: 0.0, [P_HY]: -0.04, [P_HPITCH]: -0.04, [P_HYAW]: -0.7, [P_CPITCH]: -0.12, [P_CYAW]: -0.3, [P_CROLL]: -0.08, [P_NPITCH]: -0.25, [P_NYAW]: 0.75,
  [P_FLX]: 0.2, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.2, [P_FRY]: ANK, [P_FRZ]: 0.14, [P_FYR]: -0.9,
  [P_HLX]: 0.12, [P_HLY]: 1.0, [P_HLZ]: -0.22,
  [P_HRX]: 0.06, [P_HRY]: 2.12, [P_HRZ]: 0.12,
  [P_ELL]: 0.3, [P_FISTL]: 1, [P_FISTR]: 1, [P_HFOL]: 1, [P_GLOW]: 0.5,
});
const INTRO = pose({
  [P_HX]: 0.0, [P_HY]: -0.02, [P_HPITCH]: 0.0, [P_HYAW]: -0.75, [P_CPITCH]: -0.06, [P_CYAW]: -0.3, [P_NPITCH]: -0.05, [P_NYAW]: 0.8,
  [P_FLX]: 0.16, [P_FLY]: ANK, [P_FLZ]: -0.12, [P_FYL]: -0.3, [P_FRX]: -0.16, [P_FRY]: ANK, [P_FRZ]: 0.13, [P_FYR]: -0.8,
  // arms crossed over the chest
  [P_HLX]: 0.2, [P_HLY]: 1.36, [P_HLZ]: 0.16, [P_HRX]: 0.24, [P_HRY]: 1.32, [P_HRZ]: -0.14,
  [P_ELL]: 0.6, [P_ELR]: 0.6, [P_FISTL]: 0.6, [P_FISTR]: 0.6, [P_HFOL]: 1,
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

// ---------------------------------------------------------------- attack styles

// limb codes
const LH = 1, RH = 2, BH = 3, LF = 4, RF = 5, LK = 6, RK = 7, LE = 8, RE = 9, SHO = 10, BODY = 11, BF = 12;
// paths
const STRAIGHT = 1, HOOK = 2, UPPER = 3, DOWN = 4, SWING = 5, BACKH = 6, PALM = 7, SWEEP = 8, KICK = 9, KNEE = 10,
  ELBOW = 11, CHARGE = 12, CAST = 13, GRABP = 14, STOMP = 15, THROWP = 17, BURST = 18, BRACE = 19, SPLASH = 20, PULL = 21;

// anim id -> [limb, path, lunge (m), power (0..1.5), flags]  flags: 1 spin, 2 double, 4 rise, 8 dip, 16 glow
const STYLES = {
  jab: [LH, STRAIGHT, 0.03, 0.4, 0], jabLong: [LH, STRAIGHT, 0.08, 0.55, 0], stepJab: [LH, STRAIGHT, 0.14, 0.6, 0],
  lowJab: [LH, STRAIGHT, 0.04, 0.4, 0], cross: [RH, STRAIGHT, 0.06, 0.8, 0], straightLong: [RH, STRAIGHT, 0.14, 1.0, 0],
  rushPunch: [RH, STRAIGHT, 0.2, 1.2, 16], hook: [LH, HOOK, 0.04, 0.9, 0], hookHeavy: [RH, HOOK, 0.08, 1.2, 0],
  doubleHook: [LH, HOOK, 0.04, 0.8, 2], uppercut: [RH, UPPER, 0.05, 1.1, 8], risingUppercut: [RH, UPPER, 0.04, 1.3, 4 | 8 | 16],
  hammerFist: [RH, DOWN, 0.05, 1.0, 0], overheadChop: [RH, DOWN, 0.08, 1.1, 0], overheadSmash: [BH, DOWN, 0.08, 1.4, 0],
  swingWide: [RH, SWING, 0.08, 1.3, 0], backhand: [LH, BACKH, 0.06, 1.2, 1], pullBack: [LH, PULL, 0.0, 0.9, 0],
  palmHigh: [LH, PALM, 0.02, 0.5, 0], risingPalm: [RH, PALM, 0.03, 1.0, 4], palmPush: [BH, PALM, 0.08, 0.8, 0],
  vowPalm: [RH, PALM, 0.12, 1.2, 16], lowKick: [LF, KICK, 0.04, 0.7, 0], sweep: [RF, SWEEP, 0.0, 1.1, 1],
  sweepSpin: [RF, SWEEP, 0.0, 1.3, 1], slide: [LF, SWEEP, 0.0, 1.0, 0], knee: [RK, KNEE, 0.06, 0.9, 0],
  risingKnee: [RK, KNEE, 0.04, 0.9, 4], elbow: [RE, ELBOW, 0.05, 0.9, 0], risingElbow: [LE, ELBOW, 0.03, 0.9, 4],
  shoulderCharge: [SHO, CHARGE, 0.16, 1.2, 0], risingShoulder: [SHO, CHARGE, 0.04, 1.3, 4 | 16],
  castForward: [BH, CAST, 0.06, 1.0, 16], castUp: [BH, CAST, 0.0, 1.0, 4 | 16], superWave: [BH, CAST, 0.1, 1.5, 16],
  throwRock: [RH, THROWP, 0.06, 1.2, 0], stomp: [RF, STOMP, 0.0, 1.2, 0], grabSlam: [BH, GRABP, 0.1, 1.2, 0],
  runGrab: [BH, GRABP, 0.12, 1.0, 0], superGrab: [BH, GRABP, 0.12, 1.4, 16], throwForward: [BH, GRABP, 0.06, 0.8, 0],
  throwBack: [BH, GRABP, 0.06, 0.8, 0], traitPull: [LH, PULL, 0.0, 0.8, 16], traitPush: [BH, CAST, 0.06, 1.1, 16],
  traitBrace: [BODY, BRACE, 0.0, 1.0, 16], traitBurst: [BODY, BURST, 0.0, 1.3, 16],
  airKnee: [RK, KNEE, 0, 0.8, 0], airKneeDown: [RK, KNEE, 0, 0.9, 0], airElbow: [RE, ELBOW, 0, 0.9, 0],
  airPunch: [RH, STRAIGHT, 0, 0.9, 0], airHammer: [BH, DOWN, 0, 1.2, 0], axeKick: [LF, DOWN, 0, 1.2, 0],
  airBackKick: [RF, KICK, 0, 1.1, 0], airSpin: [RH, SWING, 0, 0.9, 1], airStomp: [BF, STOMP, 0, 1.0, 0],
  bodySplash: [BODY, SPLASH, 0, 1.2, 0], diveKick: [LF, KICK, 0, 1.0, 0], leapAxe: [LF, DOWN, 0.0, 1.2, 0],
  obj_throw_overhead: [BH, THROWP, 0.04, 1.0, 0], obj_vault: [BODY, SPLASH, 0, 0.6, 0],
};
// Fighter-specific anim ids that reuse a shared motion (the_curfew, staccato, ...). Keep in step with combat's list.
const ALIASES = {
  armThrust: 'straightLong', castDown: 'castForward', castRoll: 'castForward', chainCast: 'castForward', drumArc: 'overheadSmash',
  drumHammer: 'hammerFist', drumRaise: 'palmHigh', gateLift: 'uppercut', gatePush: 'palmPush', gateRise: 'risingShoulder',
  lowSweepLong: 'sweep', shutterBrace: 'traitBrace', shutterRam: 'shoulderCharge', shutterSwing: 'swingWide', sirenWail: 'traitBurst',
  slotJab: 'jabLong', superShutters: 'superWave', traitRollUp: 'traitPull', traitShutter: 'castUp', vowKey: 'vowPalm',
  airThrow: 'throwRock', overheadStick: 'overheadChop', pulseRing: 'traitBurst', risingCrash: 'risingUppercut', runOverhead: 'overheadSmash',
  runSlide: 'slide', runStrike: 'rushPunch', shuffleKick: 'lowKick', stickCrash: 'hookHeavy', stickDouble: 'doubleHook', stickFlick: 'jabLong',
  stickHammer: 'hammerFist', stickLunge: 'rushPunch', stickRoll: 'doubleHook', stickSweep: 'swingWide', stickTap: 'jab', stickTwirl: 'airSpin',
  stickUp: 'palmHigh', superSolo: 'superWave', traitCount: 'traitBrace', traitDouble: 'traitPush', vowStick: 'vowPalm',
};
for (const k in ALIASES) if (!STYLES[k] && STYLES[ALIASES[k]]) STYLES[k] = STYLES[ALIASES[k]];
export const KNOWN_ANIMS = Object.keys(STYLES);

/** Fallback style from the move's input/kind when the anim id is unknown. */
// keyword guesses for anim ids the renderer has no motion for yet (new fighters land often)
const KEYWORDS = [
  ['super', 'superWave'], ['vow', 'vowPalm'], ['trait', 'traitBurst'], ['brace', 'traitBrace'],
  ['sweep', 'sweep'], ['slide', 'slide'], ['air', 'airPunch'], ['overhead', 'overheadSmash'], ['ram', 'shoulderCharge'],
  ['charge', 'shoulderCharge'], ['rising', 'risingUppercut'], ['up', 'uppercut'], ['lift', 'uppercut'], ['thrust', 'straightLong'],
  ['poke', 'jabLong'], ['swing', 'swingWide'], ['twirl', 'swingWide'], ['spin', 'sweepSpin'], ['drag', 'pullBack'], ['pull', 'pullBack'],
  ['push', 'palmPush'], ['lob', 'castUp'], ['spray', 'castForward'], ['blast', 'castForward'], ['cast', 'castForward'], ['rope', 'castForward'],
  ['pour', 'castForward'], ['throw', 'throwForward'], ['low', 'lowKick'], ['kick', 'lowKick'], ['knee', 'knee'], ['elbow', 'elbow'],
  ['hammer', 'hammerFist'], ['snip', 'jab'], ['jab', 'jab'], ['hook', 'hook'], ['palm', 'palmHigh'],
];
function guessByName(anim) {
  const a = (anim || '').toLowerCase();
  if (!a) return null;
  for (let i = 0; i < KEYWORDS.length; i++) if (a.indexOf(KEYWORDS[i][0]) >= 0 && STYLES[KEYWORDS[i][1]]) return STYLES[KEYWORDS[i][1]];
  return null;
}
function guessStyle(move) {
  if (move.anim) {
    const g = guessByName(move.anim);
    // air moves keep an air motion, projectiles keep a cast
    if (g && !(move.from && move.from.indexOf('air') >= 0 && !(g[4] & 0) && g === STYLES.lowKick)) return g;
  }
  const inp = (move.input || move.id || '') + '';
  const air = (move.from && move.from.indexOf('air') >= 0) || inp.indexOf('j.') === 0;
  const low = inp.indexOf('2') === 0 || inp.indexOf('1') === 0 || inp.indexOf('3') === 0;
  const H = inp.indexOf('H') >= 0, M = inp.indexOf('M') >= 0;
  if (move.kind === 'throw') return STYLES.throwForward;
  if (move.kind === 'super') return STYLES.superWave;
  if (move.projectile) return STYLES.castForward;
  if (air) return H ? STYLES.airHammer : M ? STYLES.airElbow : STYLES.airKnee;
  if (low) return H ? STYLES.sweep : M ? STYLES.lowKick : STYLES.lowJab;
  return H ? STYLES.hookHeavy : M ? STYLES.cross : STYLES.jab;
}

/**
 * Compile one move's animation keys (call at load). sc = fighter height / 1.8.
 * Returns { K0, K1, K2, K3, S, A, R, limb, path, power, flags, air, crouch, strength }.
 */
export function compileMoveAnim(move, sc, mass) {
  const known = !!STYLES[move.anim];
  const st = known ? STYLES[move.anim] : guessStyle(move);
  const limb = st[0], path = st[1], lunge = st[2], pw = st[3], flags = st[4];
  const from = move.from || ['stand'];
  const air = from.indexOf('air') >= 0;
  const crouch = !air && from.indexOf('crouch') >= 0;
  const base = air ? AIR : crouch ? CROUCH : STANCE;
  const K0 = copy(new Float32Array(POSE_N), base);
  const K1 = copy(new Float32Array(POSE_N), base);
  const K2 = copy(new Float32Array(POSE_N), base);
  const K3 = copy(new Float32Array(POSE_N), base);
  // strike point (body space, metres at the 1.8 m scale) from the first hitbox
  let tx = 0.6, ty = 1.35;
  const hit = move.hits && move.hits[0];
  const box = hit && hit.box && hit.box[0];
  let strength = hit ? (hit.strength | 0) : 1;
  if (box) {
    tx = (box[0] + box[2] * 0.85) / 100; ty = (box[1] + box[3] * 0.5) / 100;
    if (box[0] + box[2] <= 0.1 * 100) tx = (box[0] + box[2] * 0.15) / 100; // behind (back kick)
  } else if (move.projectile) {
    tx = 0.55; ty = 1.25; strength = 3;
  }
  tx /= sc; ty /= sc;
  if (air) ty += 0.96; // air boxes are relative to the feet; the air pose is pelvis-local around the stand height
  const sideL = limb === LH || limb === LF || limb === LK || limb === LE;

  // ---- shared body mechanics
  // chamber: weight back, coil hips and shoulders
  K1[P_HX] += -0.05 * pw; K1[P_HY] += -0.03 * pw; K1[P_HYAW] += -0.18 * pw; K1[P_CYAW] += -0.28 * pw;
  K1[P_CPITCH] += 0.04 * pw;
  // strike: weight forward, hips lead, shoulders follow
  K2[P_HX] += 0.05 * pw + lunge; K2[P_HY] += -0.035 * pw;
  K2[P_HYAW] += (sideL ? 0.05 : 0.38) * pw; K2[P_CYAW] += (sideL ? -0.25 : 0.55) * pw;
  K2[P_CPITCH] += 0.05 * pw;
  K2[P_NPITCH] += 0.06;
  if (!air && lunge > 0) { K2[P_FLX] += lunge * 0.9; K2[P_FRX] += lunge * 0.35; }
  copy(K3, K2);
  K3[P_HX] = lerp(K2[P_HX], K0[P_HX], 0.3);

  const hand = limb === LH ? P_HLX : P_HRX, other = limb === LH ? P_HRX : P_HLX;
  const shp = limb === LH ? P_SHL : P_SHR;
  const elb = limb === LH ? P_ELL : P_ELR;
  const fistIx = limb === LH ? P_FISTL : P_FISTR;

  if (limb === LH || limb === RH || limb === BH) {
    // striking hand(s) go to absolute body-space targets; the guard hand rides with the body
    for (const K of [K1, K2, K3]) {
      K[P_HFOL] = 0;
      K[P_HLY] += K0[P_HY]; K[P_HRY] += K0[P_HY];
      K[other] += K[P_HX] - K0[P_HX]; K[other + 1] += K[P_HY] - K0[P_HY];
    }
    const hz = limb === LH ? -0.05 : 0.06;
    const reach = 0.14 / sc;
    switch (path) {
      case STRAIGHT: case PALM: {
        const high = path === PALM && ty > 1.5;
        K1[hand] = 0.1; K1[hand + 1] = (high ? 1.05 : Math.min(ty, 1.45)) + K0[P_HY] * 0.5; K1[hand + 2] = hz * 2;
        K2[hand] = tx - reach; K2[hand + 1] = ty - 0.02; K2[hand + 2] = hz * 0.4;
        K2[shp] = 0.07 * pw; K2[elb] = 0.15;
        K3[hand] = tx - reach - 0.08; K3[hand + 1] = ty - 0.04; K3[hand + 2] = hz;
        if (path === PALM) { K2[fistIx] = 0; K3[fistIx] = 0.3; if (high) { K2[P_CPITCH] -= 0.2; K2[P_NPITCH] -= 0.3; K2[P_HY] += 0.04; } }
        if (flags & 4) { K2[P_FRY] += 0.04; K2[P_FRP] = -0.4; }
        if (limb === BH) {
          K2[P_HLX] = tx - reach; K2[P_HLY] = ty + 0.06; K2[P_HLZ] = -0.08;
          K2[P_HRX] = tx - reach - 0.02; K2[P_HRY] = ty - 0.06; K2[P_HRZ] = 0.08;
          K1[P_HLX] = 0.0; K1[P_HLY] = 1.2 + K0[P_HY]; K1[P_HLZ] = -0.2; K1[P_HRX] = -0.05; K1[P_HRY] = 1.15 + K0[P_HY]; K1[P_HRZ] = 0.22;
          K2[P_FISTL] = 0; K2[P_FISTR] = 0; K2[P_SHL] = 0.06; K2[P_SHR] = 0.06;
          copy(K3, K2); K3[P_HLX] -= 0.08; K3[P_HRX] -= 0.08;
        }
        if (air) { K2[P_HPITCH] += 0.15; }
        break;
      }
      case HOOK: {
        const zs = limb === LH ? -1 : 1;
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
        if (flags & 4) { K2[P_FRY] += 0.06; K2[P_FLP] = -0.3; }
        copy(K3, K2); K3[hand] = tx - 0.18; K3[hand + 1] = ty + 0.3; K3[P_CPITCH] = K2[P_CPITCH] - 0.05;
        break;
      }
      case DOWN: {
        // hammer / chop / smash: hand(s) high behind the head, then down through the target
        K1[hand] = -0.08; K1[hand + 1] = 1.95; K1[hand + 2] = hz; K1[P_CPITCH] -= 0.25; K1[P_HY] += 0.02; K1[elb] = 0.5;
        K2[hand] = tx - 0.12; K2[hand + 1] = Math.max(ty - 0.12, 0.25); K2[hand + 2] = hz * 0.3;
        K2[P_CPITCH] += 0.45 * pw; K2[P_HY] += -0.08 * pw; K2[P_HPITCH] += 0.2;
        copy(K3, K2); K3[hand] = tx - 0.2; K3[hand + 1] = Math.max(ty - 0.3, 0.2); K3[P_CPITCH] = K2[P_CPITCH] + 0.1; K3[P_HY] = K2[P_HY] - 0.03;
        if (limb === BH) {
          K1[P_HLX] = -0.05; K1[P_HLY] = 1.98; K1[P_HLZ] = 0.0; K1[P_HRX] = -0.08; K1[P_HRY] = 1.95; K1[P_HRZ] = 0.06;
          K2[P_HLX] = tx - 0.12; K2[P_HLY] = K2[hand + 1] + 0.03; K2[P_HLZ] = -0.02;
          K2[P_HRX] = tx - 0.14; K2[P_HRY] = K2[hand + 1]; K2[P_HRZ] = 0.04;
          copy(K3, K2); K3[P_HLY] -= 0.12; K3[P_HRY] -= 0.12; K3[P_CPITCH] += 0.1;
        }
        if (air) { K1[P_HPITCH] -= 0.25; K2[P_HPITCH] += 0.35; K3[P_HPITCH] += 0.4; }
        break;
      }
      case SWING: case BACKH: case PULL: {
        const zs = limb === LH ? -1 : 1;
        if (path === BACKH) {
          // spinning backfist: hips turn away, lead arm whips out from across the chest
          K1[hand] = 0.1; K1[hand + 1] = ty; K1[hand + 2] = 0.3; K1[P_HYAW] -= 0.5; K1[P_CYAW] -= 0.6;
          K2[hand] = tx - 0.1; K2[hand + 1] = ty; K2[hand + 2] = -0.18; K2[P_HYAW] -= 0.25; K2[P_CYAW] -= 0.5; K2[elb] = 1; K2[P_ELUP] = 0.6;
          copy(K3, K2); K3[hand] = tx - 0.2; K3[hand + 2] = -0.45; K3[P_CYAW] = K2[P_CYAW] - 0.2;
        } else if (path === PULL) {
          K1[hand] = 0.25; K1[hand + 1] = ty; K1[hand + 2] = -0.1;
          K2[hand] = tx - 0.08; K2[hand + 1] = ty; K2[hand + 2] = -0.05; K2[fistIx] = 0.3;
          copy(K3, K2); K3[hand] = 0.05; K3[hand + 1] = ty - 0.05; K3[hand + 2] = -0.2; K3[P_HX] -= 0.1; K3[P_CYAW] -= 0.4; K3[fistIx] = 1;
        } else {
          K1[hand] = -0.3; K1[hand + 1] = ty + 0.1; K1[hand + 2] = zs * 0.5; K1[P_CYAW] -= 0.4; K1[P_HYAW] -= 0.2; K1[elb] = 0.8;
          K2[hand] = tx - 0.1; K2[hand + 1] = ty; K2[hand + 2] = zs * 0.05; K2[P_CYAW] += 0.4 * pw; K2[elb] = 0.7;
          copy(K3, K2); K3[hand] = tx - 0.3; K3[hand + 1] = ty - 0.06; K3[hand + 2] = -zs * 0.5; K3[P_CYAW] = K2[P_CYAW] + 0.5; K3[P_HYAW] = K2[P_HYAW] + 0.25;
        }
        break;
      }
      case CAST: {
        const up = flags & 4;
        K1[P_HLX] = -0.08; K1[P_HLY] = 1.12 + K0[P_HY]; K1[P_HLZ] = 0.02; K1[P_HRX] = -0.12; K1[P_HRY] = 1.05 + K0[P_HY]; K1[P_HRZ] = 0.16;
        K1[P_HY] -= 0.06; K1[P_CYAW] -= 0.3;
        if (up) {
          K2[P_HLX] = 0.25; K2[P_HLY] = 2.0; K2[P_HLZ] = -0.08; K2[P_HRX] = 0.2; K2[P_HRY] = 1.98; K2[P_HRZ] = 0.1; K2[P_CPITCH] -= 0.25; K2[P_NPITCH] -= 0.4;
        } else if (move.anim === 'traitPush') {
          // both arms sweep outward: palms wide to the sides
          K2[P_HLX] = 0.45; K2[P_HLY] = 1.25; K2[P_HLZ] = -0.55; K2[P_HRX] = 0.45; K2[P_HRY] = 1.25; K2[P_HRZ] = 0.55;
        } else {
          K2[P_HLX] = tx; K2[P_HLY] = ty + 0.05; K2[P_HLZ] = -0.04; K2[P_HRX] = tx - 0.02; K2[P_HRY] = ty - 0.05; K2[P_HRZ] = 0.08;
          K2[P_HY] -= 0.08; K2[P_FLX] += 0.08;
        }
        K2[P_FISTL] = 0; K2[P_FISTR] = 0; K2[P_SHL] = 0.07; K2[P_SHR] = 0.07; K2[P_ELL] = 0.3; K2[P_ELR] = 0.3;
        copy(K3, K2); K3[P_HLX] -= 0.06; K3[P_HRX] -= 0.06;
        break;
      }
      case GRABP: {
        copy(K1, GRAB); K1[P_HLX] = 0.15; K1[P_HRX] = 0.12; K1[P_HY] -= 0.05; K1[P_HX] -= 0.03;
        copy(K2, GRAB); K2[P_HLX] = tx - 0.05; K2[P_HLY] = Math.min(ty, 1.4); K2[P_HRX] = tx - 0.07; K2[P_HRY] = Math.min(ty, 1.4) - 0.04;
        K2[P_HX] += lunge;
        copy(K3, K2); K3[P_HLX] -= 0.15; K3[P_HRX] -= 0.15; K3[P_HX] -= 0.04;
        break;
      }
      case THROWP: {
        // overhand throw: hand cocked behind the head, released forward and down
        K1[hand] = -0.32; K1[hand + 1] = 1.78; K1[hand + 2] = 0.22; K1[P_CYAW] -= 0.45; K1[P_HYAW] -= 0.25; K1[P_CPITCH] -= 0.15; K1[elb] = 0.8; K1[P_ELUP] = 0.8;
        K2[hand] = 0.5; K2[hand + 1] = 1.42; K2[hand + 2] = 0.05; K2[P_CYAW] += 0.6; K2[P_HYAW] += 0.35; K2[P_CPITCH] += 0.3; K2[fistIx] = 0;
        copy(K3, K2); K3[hand] = 0.42; K3[hand + 1] = 0.95; K3[hand + 2] = -0.15; K3[P_CPITCH] = K2[P_CPITCH] + 0.2; K3[P_CYAW] = K2[P_CYAW] + 0.25;
        if (limb === BH) {
          K1[P_HLX] = -0.15; K1[P_HLY] = 1.95; K1[P_HLZ] = -0.08; K1[P_HRX] = -0.18; K1[P_HRY] = 1.92; K1[P_HRZ] = 0.12;
          K2[P_HLX] = 0.5; K2[P_HLY] = 1.6; K2[P_HLZ] = -0.08; K2[P_HRX] = 0.48; K2[P_HRY] = 1.56; K2[P_HRZ] = 0.1;
          copy(K3, K2); K3[P_HLY] -= 0.3; K3[P_HRY] -= 0.3;
        }
        break;
      }
      default: break;
    }
  } else if (limb === LF || limb === RF || limb === BF) {
    const foot = limb === LF ? P_FLX : P_FRX, stand = limb === LF ? P_FRX : P_FLX;
    const fp = limb === LF ? P_FLP : P_FRP;
    const kn = limb === LF ? P_KNL : P_KNR;
    for (const K of [K1, K2, K3]) { K[P_HLZ] -= 0.08; K[P_HRZ] += 0.08; } // arms counterbalance
    if (path === SWEEP) {
      // drop very low, the leg sweeps the floor in an arc, a hand plants on the ground
      for (const K of [K1, K2, K3]) { K[P_HY] = -0.55; K[P_HPITCH] = 0.45; K[P_CPITCH] = 0.25; }
      K1[foot] = -0.35; K1[foot + 1] = ANK; K1[foot + 2] = 0.3;
      K2[foot] = tx - 0.1; K2[foot + 1] = ANK + 0.02; K2[foot + 2] = 0.05; K2[fp] = 0.6; K2[kn] = 0.1;
      K2[P_HYAW] += (flags & 1) ? 0.9 : 0.5; K2[P_CYAW] += 0.3;
      copy(K3, K2); K3[foot] = tx - 0.25; K3[foot + 2] = -0.25; K3[P_HYAW] = K2[P_HYAW] + 0.4;
      for (const K of [K2, K3]) { K[P_HFOL] = 0; K[P_HLX] = 0.18; K[P_HLY] = 0.1; K[P_HLZ] = -0.25; K[P_HRY] += K0[P_HY] - 0.15; K[P_FISTL] = 0; }
      K2[stand] = 0.12; K3[stand] = 0.12;
      if (move.anim === 'slide') {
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
        K2[P_FLX] = 0.05; K2[P_FLY] = 0.0; K2[P_FRX] = -0.02; K2[P_FRY] = 0.02; K2[P_FLP] = -0.1; K2[P_FRP] = -0.1;
        copy(K3, K2);
      } else {
        K1[foot] = 0.05; K1[foot + 1] = 0.55; K1[foot + 2] = fz; K1[fp] = 0.2; K1[kn] = 0.6; K1[P_HY] += 0.04; K1[P_CPITCH] -= 0.1;
        K2[foot] = 0.25; K2[foot + 1] = ANK; K2[foot + 2] = fz; K2[fp] = 0; K2[P_HY] += -0.14 * pw; K2[P_CPITCH] += 0.25;
        copy(K3, K2); K3[P_HY] -= 0.04;
      }
    } else if (path === DOWN) {
      // axe kick / leap axe: leg raised high and straight, then the heel drops through the target
      K1[foot] = 0.42; K1[foot + 1] = 1.7; K1[foot + 2] = -0.05; K1[fp] = 0.6; K1[P_HPITCH] -= 0.35; K1[P_CPITCH] -= 0.15;
      K2[foot] = tx - 0.05; K2[foot + 1] = Math.max(ty - 0.1, ANK); K2[foot + 2] = -0.05; K2[fp] = 0.3; K2[P_HPITCH] += 0.15; K2[P_CPITCH] += 0.25;
      copy(K3, K2); K3[foot + 1] = Math.max(K2[foot + 1] - 0.15, ANK);
      if (air) { for (const K of [K1, K2, K3]) K[P_FLOC] = 1; }
    } else {
      // straight / side kick; air kicks use pelvis space
      const zs = limb === LF ? -0.08 : 0.1;
      K1[foot] = 0.1; K1[foot + 1] = Math.max(ty * 0.6, 0.35); K1[foot + 2] = zs; K1[fp] = 0.3; K1[kn] = 0.5;
      K2[foot] = tx - 0.1; K2[foot + 1] = Math.max(ty, ANK); K2[foot + 2] = zs * 0.5; K2[fp] = 0.1; K2[kn] = 0.1;
      if (!air) {
        const lean = clamp((ty - 0.6) * 0.5, -0.2, 0.55);
        K2[P_HPITCH] -= lean; K2[P_CPITCH] -= lean * 0.3; K2[P_HX] -= 0.04; K2[stand] = K0[stand] - 0.04;
        K2[P_HY] = Math.max(K2[P_HY], crouch ? -0.3 : -0.1);
        if (ty < 0.5) { K2[P_HY] = crouch ? -0.42 : -0.18; K2[P_HPITCH] += 0.15; }
        K2[P_HYAW] += limb === RF ? 0.6 : 0.15;
      } else {
        for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
        if (move.anim === 'airBackKick') { K2[P_HPITCH] += 0.5; K2[foot] = tx; }
        if (flags & 1) { K2[P_HYAW] += 0.9; K2[P_CYAW] += 0.4; }
        if (move.anim === 'diveKick') { K2[P_HPITCH] += 0.25; K2[P_CPITCH] += 0.15; }
      }
      copy(K3, K2); K3[foot] -= 0.12; K3[foot + 1] = Math.max(K3[foot + 1] - 0.08, ANK); K3[kn] = 0.35;
    }
  } else if (limb === LK || limb === RK) {
    // knee: knee drives forward/up to the target, foot tucked under, hands pull the head down
    const foot = limb === LK ? P_FLX : P_FRX, fp = limb === LK ? P_FLP : P_FRP;
    K1[foot] = -0.05; K1[foot + 1] = 0.25; K1[foot + 2] = limb === LK ? -0.08 : 0.1; K1[fp] = -0.3;
    K2[foot] = tx - 0.42; K2[foot + 1] = Math.max(ty - 0.32, 0.2); K2[foot + 2] = K1[foot + 2]; K2[fp] = -0.9;
    K2[P_HPITCH] -= 0.15; K2[P_HX] += 0.06; K2[P_HY] = Math.max(K2[P_HY], -0.06);
    if (flags & 4) K2[P_HY] += 0.06;
    for (const K of [K2, K3]) { K[P_HFOL] = 0; K[P_HLX] = tx - 0.05; K[P_HLY] = 1.35; K[P_HLZ] = -0.12; K[P_HRX] = tx - 0.08; K[P_HRY] = 1.3; K[P_HRZ] = 0.12; K[P_FISTL] = 0.5; K[P_FISTR] = 0.5; }
    if (air) {
      for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
      K2[foot] = tx - 0.45; K2[foot + 1] = ty - 0.25;
      K2[P_HFOL] = 1; K2[P_HLX] = 0.3; K2[P_HLY] = 1.5; K2[P_HRX] = 0.1; K2[P_HRY] = 1.45;
      if (move.anim === 'airKneeDown') K2[P_HPITCH] += 0.3;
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
    if (flags & 4) { K2[hand + 1] = ty + 0.25; K2[P_CPITCH] -= 0.2; }
    if (air) { K2[hand + 1] = ty; K2[P_HPITCH] += 0.25; K2[P_CPITCH] += 0.2; }
    copy(K3, K2); K3[hand] -= 0.05;
  } else if (limb === SHO) {
    // shoulder charge: lead shoulder first, chest low, arms tucked, weight on the front leg
    for (const K of [K1, K2, K3]) K[P_HFOL] = 1;
    K1[P_HY] -= 0.08; K1[P_CPITCH] += 0.25; K1[P_HYAW] -= 0.3; K1[P_CYAW] -= 0.35; K1[P_HX] -= 0.06;
    K2[P_HY] -= 0.1; K2[P_HPITCH] += 0.3; K2[P_CPITCH] += 0.35; K2[P_HYAW] = -1.05; K2[P_CYAW] = -0.45; K2[P_SHL] = 0.12;
    K2[P_NYAW] = 1.2; K2[P_HLX] = 0.28; K2[P_HLY] = 1.3; K2[P_HLZ] = 0.1; K2[P_HRX] = 0.12; K2[P_HRY] = 1.32; K2[P_HRZ] = 0.15;
    K2[P_FLX] += 0.18; K2[P_FRX] -= 0.08; K2[P_FRP] = -0.6;
    if (flags & 4) { K2[P_HY] += 0.15; K2[P_CPITCH] -= 0.3; K2[P_HLY] = 1.75; K2[P_HLX] = 0.3; }
    copy(K3, K2); K3[P_HX] -= 0.04;
  } else if (limb === BODY) {
    if (path === BURST) {
      copy(K1, CROUCH); K1[P_HLX] = 0.2; K1[P_HLZ] = 0.15; K1[P_HRX] = 0.22; K1[P_HRZ] = -0.12;
      copy(K2, BREAK); copy(K3, BREAK); K3[P_HY] -= 0.05;
    } else if (path === BRACE) {
      // arms crossed in front, braced low
      copy(K1, INTRO); K1[P_HY] = -0.12;
      copy(K2, INTRO); K2[P_HY] = -0.18; K2[P_CPITCH] = 0.3; K2[P_HLY] = 1.45; K2[P_HRY] = 1.42; K2[P_HLX] = 0.3; K2[P_HRX] = 0.32;
      K2[P_FLX] = 0.3; K2[P_FRX] = -0.3; K2[P_SQUASH] = -0.04; K2[P_GLOW] = 0.8; K2[P_NYAW] = 0.6; K2[P_HYAW] = -0.55;
      copy(K3, GRAB); K3[P_FISTL] = 0; K3[P_FISTR] = 0;
    } else {
      // splash / vault: spread out, belly down
      for (const K of [K1, K2, K3]) K[P_FLOC] = 1;
      K2[P_HPITCH] = 0.9; K2[P_CPITCH] = 0.3; K2[P_HLX] = 0.4; K2[P_HLY] = 1.3; K2[P_HLZ] = -0.45; K2[P_HRX] = 0.4; K2[P_HRY] = 1.3; K2[P_HRZ] = 0.45;
      K2[P_FLX] = -0.1; K2[P_FLY] = 0.2; K2[P_FRX] = -0.15; K2[P_FRY] = 0.25; K2[P_FISTL] = 0; K2[P_FISTR] = 0;
      copy(K3, K2);
    }
  }
  // head keeps looking at the opponent whatever the hips and chest do
  for (const K of [K1, K2, K3]) K[P_NYAW] = clamp(K0[P_NYAW] - (K[P_HYAW] - K0[P_HYAW] + K[P_CYAW] - K0[P_CYAW]) * 0.8, -1.3, 1.3);
  if (flags & 16) { K2[P_GLOW] = Math.max(K2[P_GLOW], 1); K1[P_GLOW] = Math.max(K1[P_GLOW], 0.6); K3[P_GLOW] = Math.max(K3[P_GLOW], 0.5); }
  if (move.kind === 'super' || move.kind === 'oath' || move.kind === 'vow') { K1[P_GLOW] = Math.max(K1[P_GLOW], 0.8); K2[P_GLOW] = 1; K3[P_GLOW] = Math.max(K3[P_GLOW], 0.7); }
  // heavier fighters settle deeper into the chamber
  const m = clamp(mass || 1, 0.7, 1.6);
  K1[P_HY] += -(m - 1) * 0.04;
  return {
    K0, K1, K2, K3, limb, path, power: pw, flags, air, crouch, strength, known,
    S: (move.startup | 0) || 4, A: (move.active | 0) || 2, R: (move.recovery | 0) || 8,
    anim: move.anim || '', kind: move.kind || 'normal',
  };
}

/**
 * Attack pose at move frame f (1-based, fractional). out receives the target pose.
 * Startup: K0 -> K1 (anticipation), then K1 -> K2 accelerating so the limb is fully out on frame S+1.
 * Active: hold with a small snap. Recovery: K2 -> K3 (follow-through) -> K0.
 */
export function attackPose(out, M, f) {
  const S = M.S, A = M.A, R = M.R;
  if (f <= S + 1) {
    const wind = S <= 4 ? 0.3 : S <= 8 ? 0.5 : 0.6;
    const u = clamp(f / (S + 1), 0, 1);
    if (u < wind) mix(out, M.K0, M.K1, easeOut(u / wind));
    else {
      const v = (u - wind) / (1 - wind);
      mix(out, M.K1, M.K2, v * v * (1.6 - 0.6 * v));
    }
  } else if (f <= S + A + 1) {
    const a = (f - S - 1) / Math.max(A, 1);
    mix(out, M.K1, M.K2, 1 + 0.05 * Math.sin(clamp(a * 2, 0, 1) * Math.PI));
    if (M.flags & 2) {
      // double hook: the rear hand fires in the second half of the active window
      const w = smooth((a - 0.35) / 0.3);
      if (w > 0) {
        out[P_HRX] = lerp(out[P_HRX], M.K2[P_HLX] - 0.04, w); out[P_HRY] = lerp(out[P_HRY], M.K2[P_HLY], w); out[P_HRZ] = lerp(out[P_HRZ], 0.1, w);
        out[P_HLX] = lerp(out[P_HLX], 0.2, w); out[P_HLZ] = lerp(out[P_HLZ], -0.2, w);
        out[P_CYAW] += 0.5 * w; out[P_HYAW] += 0.2 * w;
      }
    }
  } else {
    const w = clamp((f - S - A - 1) / Math.max(R, 1), 0, 1);
    const hold = M.strength >= 2 ? 0.45 : 0.32;
    if (w < hold) mix(out, M.K2, M.K3, easeOut3(w / hold));
    else mix(out, M.K3, M.K0, easeInOut((w - hold) / (1 - hold)));
  }
  return out;
}

// ---------------------------------------------------------------- state poses

/**
 * Pose for a non-attack state. ctx: { t (seconds), ts (frames in state), dur (expected frames or 0),
 * vy (m/frame), walk (gait phase), walkDir, hitY (0..1 of height), strength, prog (0..1), spin, back }
 */
export function statePose(out, state, ctx) {
  const t = ctx.t, ts = ctx.ts;
  switch (state) {
    case 'walkF': case 'walkB':
      copy(out, STANCE); gait(out, ctx.walk); out[P_HX] += 0.03 * ctx.walkDir; out[P_HPITCH] += 0.06 * ctx.walkDir; breathe(out, t, 0.4); return out;
    case 'crouch': copy(out, CROUCH); breathe(out, t, 0.6); return out;
    case 'guard': copy(out, GUARD); breathe(out, t, 0.3); return out;
    case 'guardCrouch': copy(out, GUARD_LOW); return out;
    case 'block': case 'blockCrouch': {
      copy(out, state === 'block' ? GUARD : GUARD_LOW);
      const k = 1 - easeOut(ctx.prog);
      const s = 0.5 + 0.25 * ctx.strength;
      out[P_HX] -= 0.07 * k * s; out[P_CPITCH] -= 0.12 * k * s; out[P_NPITCH] -= 0.15 * k * s; out[P_HY] -= 0.03 * k * s;
      out[P_HLX] -= 0.05 * k * s; out[P_HRX] -= 0.05 * k * s;
      return out;
    }
    case 'prejump': mix(out, STANCE, PREJUMP, easeOut(ts / 3)); return out;
    case 'jump': {
      // rising: stretch then tuck; falling: legs reach for the floor
      const k = clamp(0.5 - ctx.vy * 4, 0, 1);
      if (k < 0.5) mix(out, AIR_RISE, AIR, smooth(k * 2));
      else mix(out, AIR, AIR_FALL, smooth(k * 2 - 1));
      if (ctx.walkDir > 0 && ctx.dur > 0) out[P_HPITCH] += Math.sin(clamp(ts / ctx.dur, 0, 1) * Math.PI) * 0.45;
      if (ctx.walkDir < 0 && ctx.dur > 0) out[P_HPITCH] -= Math.sin(clamp(ts / ctx.dur, 0, 1) * Math.PI) * 0.25;
      return out;
    }
    case 'land': mix(out, LAND, STANCE, easeInOut(ts / 6)); return out;
    case 'dashF': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : 0.5;
      mix(out, STANCE, DASH_F, Math.sin(Math.min(p * 1.15, 1) * Math.PI) * 0.85 + 0.15 * (1 - p));
      out[P_FRX] = lerp(STANCE[P_FRX], DASH_F[P_FRX], Math.sin(p * Math.PI));
      out[P_FRY] = ANK + Math.sin(clamp((p - 0.45) / 0.5, 0, 1) * Math.PI) * 0.12;
      return out;
    }
    case 'dashB': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : 0.5;
      mix(out, STANCE, DASH_B, Math.sin(p * Math.PI));
      return out;
    }
    case 'hitHigh': case 'hitLow': case 'hitCrouch': {
      const reel = state === 'hitLow' ? HIT_LOW : state === 'hitCrouch' ? HIT_CROUCH : (ctx.hitY < 0.66 ? HIT_GUT : HIT_HEAD);
      const base = state === 'hitCrouch' ? CROUCH : STANCE;
      const amp = clamp(0.6 + ctx.strength * 0.22, 0.5, 1.45);
      // snap in, hold, then recover over the last part of hitstun
      const p = ctx.prog;
      const k = p < 0.7 ? 1 - 0.25 * easeOut(p / 0.7) : 0.75 * (1 - easeInOut((p - 0.7) / 0.3));
      mix(out, base, reel, k * amp);
      return out;
    }
    case 'crumple': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : clamp(ts / 60, 0, 1);
      if (p < 0.45) mix(out, HIT_GUT, KNEEL, easeInOut(p / 0.45));
      else mix(out, KNEEL, LYING, easeIn((p - 0.45) / 0.55));
      out[P_HYAW] += Math.sin(p * 3.0) * 0.6;
      return out;
    }
    case 'hitAir': {
      copy(out, HIT_AIR);
      out[P_HPITCH] += clamp(-ctx.vy * 5, -0.6, 0.6) - 0.15 * ctx.strength;
      if (ctx.spin) out[P_HPITCH] -= ts * 0.18;
      return out;
    }
    case 'wallSplat': {
      copy(out, WALLSPLAT);
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : clamp(ts / 40, 0, 1);
      out[P_HY] -= easeIn(p) * 0.3;
      return out;
    }
    case 'knockdown': case 'ko': {
      copy(out, LYING);
      const b = ts < 10 ? Math.sin(ts / 10 * Math.PI) * 0.06 * (1 - ts / 10) : 0;
      out[P_HY] += b; out[P_CPITCH] -= b * 2;
      if (state === 'ko') { out[P_NPITCH] = 0.5; out[P_NYAW] = 0.9; }
      return out;
    }
    case 'wakeup': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : clamp(ts / 24, 0, 1);
      if (p < 0.35) mix(out, LYING, SITUP, easeInOut(p / 0.35));
      else if (p < 0.75) mix(out, SITUP, CROUCH, easeInOut((p - 0.35) / 0.4));
      else mix(out, CROUCH, STANCE, easeInOut((p - 0.75) / 0.25));
      return out;
    }
    case 'backRoll': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : clamp(ts / 30, 0, 1);
      copy(out, AIR);
      out[P_HY] = -0.55 + Math.sin(p * Math.PI) * 0.05; out[P_HPITCH] = -p * Math.PI * 2;
      out[P_FLX] = 0.15; out[P_FLY] = 0.55; out[P_FRX] = 0.1; out[P_FRY] = 0.5; out[P_CPITCH] = 0.5;
      if (p > 0.8) mix(out, out, CROUCH, (p - 0.8) / 0.2);
      return out;
    }
    case 'throwing': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : clamp(ts / 30, 0, 1);
      if (p < 0.35) copy(out, GRAB);
      else if (p < 0.7) mix(out, GRAB, HURL, easeInOut((p - 0.35) / 0.35));
      else mix(out, HURL, STANCE, easeInOut((p - 0.7) / 0.3));
      if (ctx.back) out[P_HYAW] += Math.sin(clamp((p - 0.3) / 0.5, 0, 1) * Math.PI) * 1.2;
      return out;
    }
    case 'thrown': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : clamp(ts / 30, 0, 1);
      copy(out, HELD);
      out[P_HPITCH] -= easeInOut(p) * 1.2;
      return out;
    }
    case 'throwTech': mix(out, GRAB, TECH, easeOut(clamp(ts / 16, 0, 1))); return out;
    case 'breakaway': mix(out, CROUCH, BREAK, easeOut3(clamp(ts / 14, 0, 1))); out[P_GLOW] = 1; return out;
    case 'pgWhiff': {
      const p = ctx.dur > 0 ? clamp(ts / ctx.dur, 0, 1) : clamp(ts / 20, 0, 1);
      mix(out, STANCE, STAGGER, Math.sin(Math.min(p * 1.3, 1) * Math.PI * 0.5 + 0.2));
      return out;
    }
    case 'intro': {
      const k = ctx.dur > 0 ? smooth((ts / ctx.dur - 0.55) / 0.35) : 0;
      mix(out, INTRO, STANCE, k);
      breathe(out, t, 0.5);
      return out;
    }
    case 'win': mix(out, STANCE, WIN, easeOut3(ts / 22)); out[P_HRY] += Math.sin(t * 3) * 0.02; breathe(out, t, 0.5); return out;
    case 'lose': mix(out, STANCE, KNEEL, easeInOut(ts / 30)); return out;
    case 'vow': copy(out, VOW); out[P_GLOW] = 0.6 + 0.4 * Math.sin(t * 9); breathe(out, t, 0.6); return out;
    default: copy(out, STANCE); breathe(out, t, 1); return out;
  }
}

/** Idle breathing and weight shifting (amp 0..1). */
export function breathe(out, t, amp) {
  const b = Math.sin(t * 2.4), s = Math.sin(t * 0.83 + 1.3);
  out[P_HY] += b * 0.009 * amp;
  out[P_CPITCH] += b * 0.025 * amp;
  out[P_HX] += s * 0.012 * amp;
  out[P_HROLL] += s * 0.015 * amp;
  out[P_SHL] += b * 0.006 * amp; out[P_SHR] += b * 0.006 * amp;
  out[P_HLY] += Math.sin(t * 2.4 + 0.6) * 0.012 * amp; out[P_HRY] += Math.sin(t * 2.4 + 1.1) * 0.01 * amp;
  out[P_NPITCH] += Math.sin(t * 1.1) * 0.02 * amp;
}

export const GAIT_D = 0.62; // metres per full cycle at 1.8 m

/**
 * Fighting-stance shuffle. `phase` = signed distance travelled / (GAIT_D * scale): it grows walking
 * forward, shrinks walking back. Each foot moves only during its swing window, so planted feet stay
 * fixed in the world; walking back the rear foot steps first automatically.
 */
export function gait(out, phase) {
  const D = GAIT_D;
  const ph = phase - Math.floor(phase);
  const sL = swingS(ph, 0.0, 0.42), lL = swingLift(ph, 0.0, 0.42);
  const sR = swingS(ph, 0.5, 0.92), lR = swingLift(ph, 0.5, 0.92);
  out[P_FLX] = STANCE[P_FLX] + D * (sL - ph) - D * 0.29;
  out[P_FRX] = STANCE[P_FRX] + D * (sR - ph) + D * 0.21;
  out[P_FLY] = STANCE[P_FLY] + lL * 0.07;
  out[P_FRY] = STANCE[P_FRY] + lR * 0.07;
  out[P_FLP] = lL * 0.25; out[P_FRP] = -lR * 0.35;
  const bob = Math.cos(ph * Math.PI * 4);
  out[P_HY] += -0.018 + bob * 0.012;
  out[P_HROLL] += Math.sin(ph * Math.PI * 2) * 0.025;
  out[P_CYAW] += Math.sin(ph * Math.PI * 2) * 0.04;
}
function swingS(ph, a, b) { return ph <= a ? 0 : ph >= b ? 1 : smooth((ph - a) / (b - a)); }
function swingLift(ph, a, b) { return ph <= a || ph >= b ? 0 : Math.sin((ph - a) / (b - a) * Math.PI); }

export const BASES = { STANCE, CROUCH, AIR, GUARD };
