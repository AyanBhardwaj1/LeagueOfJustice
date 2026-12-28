// League of Justice: motion recognition over the 32-frame input history in the state. Owner: sim.
// Integer only, no allocation per call.
import { MOTIONS, N_MOTIONS } from '../data/load.js';
import { OFF_HIST, HIST_LEN, G_HIST } from './layout.js';

// Flatten motion steps once (module load, outside the round).
const STEP0 = new Int32Array(N_MOTIONS);
const NSTEP = new Int32Array(N_MOTIONS);
const DOUBLE = new Int32Array(N_MOTIONS);
const CHARGE = new Int32Array(N_MOTIONS);
const FINAL = new Int32Array(N_MOTIONS);
const STEPS = (() => {
  const s = [];
  for (let i = 1; i < N_MOTIONS; i++) {
    const mo = MOTIONS[i];
    STEP0[i] = s.length;
    if (mo.charge) { CHARGE[i] = mo.charge; FINAL[i] = mo.final; NSTEP[i] = 0; continue; }
    for (const st of mo.steps) s.push(st);
    NSTEP[i] = mo.steps.length;
    DOUBLE[i] = mo.double ? 1 : 0;
  }
  return Int32Array.from(s);
})();

/** Numpad direction (1..9) of raw bits for a facing. Left+right = neither, up+down = up. */
export function dirOf(bits, facing) {
  const l = (bits >> 9) & 1, r = (bits >> 10) & 1;
  let x = l === r ? 0 : (r ? 1 : -1);
  if (facing < 0) x = 0 - x;
  const y = (bits & 128) ? 1 : ((bits & 256) ? -1 : 0);
  return 5 + x + 3 * y;
}

/** Raw bits of player p, `back` frames ago (0 = this frame). */
export function histBits(S, p, back) {
  const idx = (S[G_HIST] - back + HIST_LEN * 4) % HIST_LEN;
  return S[OFF_HIST + p * HIST_LEN + idx];
}

/**
 * Bitmask of motions (bit i = MOTIONS[i]) completed within their window ending this frame.
 * chargeB/chargeD: 1 if a back / down charge is ready (held long enough, or released within grace).
 */
export function motionMask(S, p, facing, window, doubleWindow, chargeB, chargeD) {
  let mask = 0;
  const dirNow = dirOf(histBits(S, p, 0), facing);
  for (let i = 1; i < N_MOTIONS; i++) {
    if (CHARGE[i]) {
      const ready = CHARGE[i] === 1 ? chargeB : chargeD;
      if (ready && (FINAL[i] & (1 << dirNow))) mask |= 1 << i;
      continue;
    }
    const w = DOUBLE[i] ? doubleWindow : window;
    let step = NSTEP[i] - 1;
    const s0 = STEP0[i];
    for (let t = 0; t < w && t < HIST_LEN; t++) {
      const d = dirOf(histBits(S, p, t), facing);
      if (STEPS[s0 + step] & (1 << d)) {
        step--;
        if (step < 0) { mask |= 1 << i; break; }
      }
    }
  }
  return mask;
}

/** Double tap of a direction set (dash): now in set, last frame not, an earlier tap within `within` frames with only neutral between. */
export function doubleTap(S, p, facing, dirSet, within) {
  if (!(dirSet & (1 << dirOf(histBits(S, p, 0), facing)))) return false;
  const d1 = dirOf(histBits(S, p, 1), facing);
  if (d1 !== 5) return false;
  for (let t = 2; t <= within && t < HIST_LEN; t++) {
    const d = dirOf(histBits(S, p, t), facing);
    if (dirSet & (1 << d)) return true;
    if (d !== 5) return false;
  }
  return false;
}
