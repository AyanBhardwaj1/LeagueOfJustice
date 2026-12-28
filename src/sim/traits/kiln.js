// League of Justice: Kiln's trait "Eclipse". Owner: traits (numbers: combat, data/fighters/kiln.json trait).
//
// Two stances, var `stance`: 0 radiant, 1 void. Var `light` 0..1000.
//   Radiant: light burns down params.radiantDrain (2) per fight frame. Floating jump (rules.radiantJumpGravityPercent,
//     80 % gravity). One air dash per jump (rules.radiantAirDash: 66 or 44 in the air, flat, 10 frames at 12 cm per
//     frame; air normals can cancel it from its frame 6). At light 0 (rules.forcedFallAtZero) she plays T, Fall to
//     void, at her next free frame on the ground.
//   Void: light returns params.voidRegen (4) per frame. Her damage x rules.voidDamagePercent (110 %), damage she
//     takes x rules.voidTakenPercent (110 %), her blocked normals chip at least rules.voidChipPercent (10 %) of their
//     damage, each void hit (not on block) pulls the defender rules.voidPullOnHit (20) cm toward her, and an
//     opponent within rules.dreadRange (150) cm walks at rules.dreadWalkPercent (85 %).
//   T "Fall to void" (radiant only) sets stance 1 on its last frame. T "Rise to light" (void only, needs light
//     >= params.riseMin, 300) sets stance 0 on its last frame. 2T "Gather light" (hold): light +params.gatherGain (6)
//     per active frame, in either stance (replaces the drain or regen on those frames).
//
// Trait vars (view.p[i].trait):
//   0 stance  1 light  2 dashUsed (air dashes this jump)  3 dashT (frames of air dash left)  4 dread (1: the
//   opponent is inside her dread range in void)  5 dashY (height held during the dash, units)  6 gathering (1)
//   7 dashDir (+1 forward, -1 back, in world x)  8 fallPending (1: light ran out, T comes out when she is free)
// TRAIT events (a = code): 1 stance changes (b new stance, c 1 if forced by light running out)  2 air dash
//   (b world direction)  3 dread (b 1 on, 0 off)  4 gather starts (b light)  5 gather ends (b light)
//   6 forced fall (light ran out: Fall to void starts)
import {
  P_X, P_Y, P_VX, P_VY, P_AIR, P_STATE, P_MOVE, P_MOVE_T, P_FACING, P_HELPLESS, P_PUSH_TOTAL, P_PUSH_N, P_TRAIT, P_KO,
  ST_JUMP, ST_ATTACK, ST_IDLE, ST_WALK_F, ST_WALK_B, ST_CROUCH, ST_GUARD, ST_GUARD_CROUCH, pOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND } from '../../data/load.js';
import { KIND_NORMAL, KIND_COMMAND, KIND_AIR } from '../events.js';
import { traitApi } from '../sim.js';
import { doubleTap } from '../motion.js';
import { foe, abs, ival, cmval, moveId, inMove, activeNow, moveTotal, pushHalf, trait } from './_util.js';

const STANCE = 0, LIGHT = 1, DASH_USED = 2, DASH_T = 3, DREAD = 4, DASH_Y = 5, GATHER = 6, DASH_DIR = 7, FALL = 8;
export const VARS = ['stance', 'light', 'dashUsed', 'dashT', 'dread', 'dashY', 'gathering', 'dashDir', 'fallPending'];
export const EVENTS = ['', 'stance', 'airDash', 'dread', 'gatherStart', 'gatherEnd', 'forcedFall'];
const FWD = (1 << 6) | (1 << 9) | (1 << 3);   // forward, up-forward, down-forward
const BACK = (1 << 4) | (1 << 7) | (1 << 1);
const isNormal = (k) => k === KIND_NORMAL || k === KIND_COMMAND || k === KIND_AIR;
const isFree = (st) => st === ST_IDLE || st === ST_WALK_F || st === ST_WALK_B || st === ST_CROUCH || st === ST_GUARD ||
  st === ST_GUARD_CROUCH;
const TAP_WITHIN = 12;

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {}, ad = r.radiantAirDash || {};
    m.tc[p] = {
      fall: moveId(T, 'T'), rise: moveId(T, 'T.r'), gather: moveId(T, '2T'),
      drain: ival(pr, 'radiantDrain', 2), regen: ival(pr, 'voidRegen', 4), gain: ival(pr, 'gatherGain', 6),
      riseMin: ival(pr, 'riseMin', 300), maxLight: ival(tr.max || {}, 'light', 1000),
      dashFrames: ival(ad, 'frames', 10), dashSpeed: cmval(ad, 'speed', 12), dashPer: ival(ad, 'perJump', 1),
      dashCancel: ival(ad, 'cancelFrom', 6),    // docs/combat/traits.md: air normals cancel the dash from frame 6
      jumpGrav: ival(r, 'radiantJumpGravityPercent', 80),
      voidDmg: ival(r, 'voidDamagePercent', 110), voidTaken: ival(r, 'voidTakenPercent', 110),
      voidChip: ival(r, 'voidChipPercent', 10), pull: cmval(r, 'voidPullOnHit', 20),
      dreadRange: cmval(r, 'dreadRange', 150), dreadWalk: ival(r, 'dreadWalkPercent', 85),
      forced: r.forcedFallAtZero !== false,
      jumpF: F.jumpF,
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    S[v + DASH_USED] = 0; S[v + DASH_T] = 0; S[v + DREAD] = 0; S[v + DASH_Y] = 0; S[v + GATHER] = 0;
    S[v + DASH_DIR] = 0; S[v + FALL] = 0;
  },
  // requires {var: stance, min/max} is checked by the sim; rising also needs light; the first frames of an air
  // dash can't be cancelled
  canStart(m, p, i) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (i === t.rise && S[v + LIGHT] < t.riseMin) return false;
    // canStart runs in think, before this frame's update counts the dash down: the dash frame is frames + 2 - dashT
    if (S[v + DASH_T] > 0 && t.dashFrames + 2 - S[v + DASH_T] < t.dashCancel && m.T[p].mv[i * MV_SIZE + MV_KIND] === KIND_AIR) return false;
    return true;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], q = pOff(foe(p));
    // light
    const gathering = activeNow(m, p, t.gather);
    if (gathering !== S[v + GATHER]) {
      S[v + GATHER] = gathering;
      trait(m, p, gathering ? 4 : 5, S[v + LIGHT], 0, 0, 0);
    }
    if (gathering) S[v + LIGHT] += t.gain;
    else if (S[v + STANCE] === 0) S[v + LIGHT] -= t.drain;
    else S[v + LIGHT] += t.regen;
    if (S[v + LIGHT] > t.maxLight) S[v + LIGHT] = t.maxLight;
    if (S[v + LIGHT] < 0) S[v + LIGHT] = 0;
    // stance moves switch on their last frame
    if (S[v + STANCE] === 0 && inMove(m, p, t.fall) && S[o + P_MOVE_T] >= moveTotal(m, p, t.fall)) {
      S[v + STANCE] = 1; trait(m, p, 1, 1, S[v + FALL] ? 1 : 0, 0, 0); S[v + FALL] = 0;
    } else if (S[v + STANCE] === 1 && inMove(m, p, t.rise) && S[o + P_MOVE_T] >= moveTotal(m, p, t.rise)) {
      S[v + STANCE] = 0; trait(m, p, 1, 0, 0, 0, 0);
    }
    // light out: Fall to void comes out at her next free frame on the ground
    if (S[v + STANCE] === 0 && S[v + LIGHT] <= 0 && t.forced) S[v + FALL] = 1;
    if (S[v + STANCE] === 1) S[v + FALL] = 0;
    if (S[v + FALL] === 1 && !S[o + P_AIR] && isFree(S[o + P_STATE]) && t.fall >= 0) {
      S[v + FALL] = 2;                         // started; cleared when the stance changes
      traitApi.startMove(m, p, t.fall, 0);
      trait(m, p, 6, 0, 0, 0, 0);
    } else if (S[v + FALL] === 2 && !inMove(m, p, t.fall)) S[v + FALL] = S[v + STANCE] === 0 ? 1 : 0;
    // air dash (radiant)
    if (!S[o + P_AIR]) { S[v + DASH_USED] = 0; S[v + DASH_T] = 0; }
    if (S[v + DASH_T] > 0) {
      if (S[o + P_STATE] !== ST_JUMP || S[v + STANCE] !== 0) {
        S[v + DASH_T] = 0;
        S[o + P_VX] = t.jumpF * S[v + DASH_DIR];
      } else {
        S[o + P_VX] = t.dashSpeed * S[v + DASH_DIR];
        S[o + P_VY] = 0;
        if (--S[v + DASH_T] === 0) S[o + P_VX] = t.jumpF * S[v + DASH_DIR];
      }
    } else if (S[v + STANCE] === 0 && S[o + P_AIR] && S[o + P_STATE] === ST_JUMP && !S[o + P_HELPLESS] &&
      S[v + DASH_USED] < t.dashPer) {
      const f = S[o + P_FACING];
      const dir = doubleTap(S, p & 1, f, FWD, TAP_WITHIN) ? f : (doubleTap(S, p & 1, f, BACK, TAP_WITHIN) ? 0 - f : 0);
      if (dir !== 0) {
        S[v + DASH_USED]++;
        S[v + DASH_T] = t.dashFrames;
        S[v + DASH_Y] = S[o + P_Y];
        S[v + DASH_DIR] = dir;
        S[o + P_VX] = t.dashSpeed * dir;
        S[o + P_VY] = 0;
        trait(m, p, 2, dir, 0, 0, 0);
      }
    }
    // dread
    const dread = S[v + STANCE] === 1 && !S[q + P_KO] && abs(S[q + P_X] - S[o + P_X]) <= t.dreadRange ? 1 : 0;
    if (dread !== S[v + DREAD]) { S[v + DREAD] = dread; trait(m, p, 3, dread, 0, 0, 0); }
  },
  // the dash holds her height: physics pulled her down a little this frame, put her back
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT;
    if (S[v + DASH_T] > 0 && S[o + P_AIR] && S[o + P_STATE] === ST_JUMP) { S[o + P_Y] = S[v + DASH_Y]; S[o + P_VY] = 0; }
  },
  // void hits pull the defender toward her: less pushback on the ground, a nudge in the air (never past her)
  onHit(m, p, d, h, ent) {
    const S = m.S, o = pOff(p), od = pOff(d), t = m.tc[p];
    if (S[o + P_TRAIT + STANCE] !== 1 || S[od + P_KO]) return;
    const dx = S[od + P_X] - S[o + P_X];
    const dir = dx >= 0 ? 1 : -1;
    if (!S[od + P_AIR] && S[od + P_PUSH_N] > 0) S[od + P_PUSH_TOTAL] -= dir * t.pull;
    else {
      const room = abs(dx) - pushHalf(m, p) - pushHalf(m, d);
      if (room > 0) S[od + P_X] -= dir * (room < t.pull ? room : t.pull);
    }
  },
  damageOut(m, p, d, dmg) {
    return m.S[pOff(p) + P_TRAIT + STANCE] === 1 ? ((dmg * m.tc[p].voidDmg) / 100) | 0 : dmg;
  },
  damageIn(m, d, a, dmg) {
    return m.S[pOff(d) + P_TRAIT + STANCE] === 1 ? ((dmg * m.tc[d].voidTaken) / 100) | 0 : dmg;
  },
  // her blocked normals (the move she is in now: a projectile of a special fired earlier does not chip)
  chipOut(m, p, d, chip, base) {
    const S = m.S, o = pOff(p);
    if (S[o + P_TRAIT + STANCE] !== 1 || S[o + P_STATE] !== ST_ATTACK || S[o + P_MOVE] < 0 ||
      !isNormal(m.T[p].mv[S[o + P_MOVE] * MV_SIZE + MV_KIND])) return chip;
    const c = ((base * m.tc[p].voidChip) / 100) | 0;
    return c > chip ? c : chip;
  },
  gravityPercent(m, p) { return m.S[pOff(p) + P_TRAIT + STANCE] === 0 ? m.tc[p].jumpGrav : 100; },
  // dread slows the opponent's walk and dash (asked for every fighter: self = Kiln, p = the walker)
  walkPercent(m, self, p) {
    if (p === self) return 100;
    const S = m.S, o = pOff(self), q = pOff(p), t = m.tc[self];
    return S[o + P_TRAIT + STANCE] === 1 && !S[o + P_KO] && abs(S[q + P_X] - S[o + P_X]) <= t.dreadRange ? t.dreadWalk : 100;
  },
};
