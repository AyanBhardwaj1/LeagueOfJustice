// League of Justice: Kiln's trait "Eclipse". Owner: traits (numbers: combat, data/fighters/kiln.json trait).
//
// Two stances, var `stance`: 0 radiant, 1 void. Var `light` 0..1000.
//   Radiant: light burns down params.radiantDrain (2) per fight frame. Floating jump (rules.radiantJumpGravityPercent,
//     80 % gravity). One air dash per jump (rules.radiantAirDash: 10 frames at 12 cm per frame, forward double tap in
//     the air). If light reaches 0 she falls to void at once (rules.forcedFallAtZero).
//   Void: light returns params.voidRegen (4) per frame. Her damage x rules.voidDamagePercent (110 %), damage she
//     takes x rules.voidTakenPercent (110 %), her blocked hits chip at least rules.voidChipPercent (10 %) of their
//     damage, her strikes that hit a grounded opponent pull them rules.voidPullOnHit (20) cm toward her, and an
//     opponent within rules.dreadRange (150) cm walks at rules.dreadWalkPercent (85 %).
//   T "Fall to void" (radiant only) sets stance 1 on its last frame. T "Rise to light" (void only, needs light
//     >= params.riseMin, 300) sets stance 0 on its last frame. 2T "Gather light" (hold): light +params.gatherGain (6)
//     per active frame, in either stance (replaces the drain or regen on those frames).
//
// Trait vars (view.p[i].trait):
//   0 stance  1 light  2 dashUsed (air dashes this jump)  3 dashT (frames of air dash left)  4 dread (1: the
//   opponent is inside her dread range in void)  5 dashY (height held during the dash, units)  6 gathering (1)
// TRAIT events (a = code): 1 stance changes (b new stance, c 1 if forced by light running out)  2 air dash
//   (b facing)  3 dread (b 1 on, 0 off)  4 gather starts (b light)  5 gather ends (b light)
import {
  P_X, P_Y, P_VX, P_VY, P_AIR, P_STATE, P_MOVE_T, P_FACING, P_HELPLESS, P_PUSH_TOTAL, P_PUSH_N, P_TRAIT, P_KO,
  ST_JUMP, pOff,
} from '../layout.js';
import { doubleTap } from '../motion.js';
import { foe, abs, ival, cmval, moveId, inMove, activeNow, moveTotal, trait } from './_util.js';

const STANCE = 0, LIGHT = 1, DASH_USED = 2, DASH_T = 3, DREAD = 4, DASH_Y = 5, GATHER = 6;
export const VARS = ['stance', 'light', 'dashUsed', 'dashT', 'dread', 'dashY', 'gathering'];
export const EVENTS = ['', 'stance', 'airDash', 'dread', 'gatherStart', 'gatherEnd'];
const FWD = (1 << 6) | (1 << 9) | (1 << 3);   // forward, up-forward, down-forward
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
  },
  // requires {var: stance, min/max} is checked by the sim; rising also needs light
  canStart(m, p, i) {
    const t = m.tc[p];
    return i !== t.rise || m.S[pOff(p) + P_TRAIT + LIGHT] >= t.riseMin;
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
      S[v + STANCE] = 1; trait(m, p, 1, 1, 0, 0, 0);
    } else if (S[v + STANCE] === 1 && inMove(m, p, t.rise) && S[o + P_MOVE_T] >= moveTotal(m, p, t.rise)) {
      S[v + STANCE] = 0; trait(m, p, 1, 0, 0, 0, 0);
    }
    if (S[v + STANCE] === 0 && S[v + LIGHT] <= 0 && t.forced) { S[v + STANCE] = 1; trait(m, p, 1, 1, 1, 0, 0); }
    // air dash (radiant)
    if (!S[o + P_AIR]) { S[v + DASH_USED] = 0; S[v + DASH_T] = 0; }
    if (S[v + DASH_T] > 0) {
      if (S[o + P_STATE] !== ST_JUMP || S[v + STANCE] !== 0) {
        S[v + DASH_T] = 0;
        S[o + P_VX] = t.jumpF * S[o + P_FACING];
      } else {
        S[o + P_VX] = t.dashSpeed * S[o + P_FACING];
        S[o + P_VY] = 0;
        if (--S[v + DASH_T] === 0) S[o + P_VX] = t.jumpF * S[o + P_FACING];
      }
    } else if (S[v + STANCE] === 0 && S[o + P_AIR] && S[o + P_STATE] === ST_JUMP && !S[o + P_HELPLESS] &&
      S[v + DASH_USED] < t.dashPer && doubleTap(S, p & 1, S[o + P_FACING], FWD, TAP_WITHIN)) {
      S[v + DASH_USED]++;
      S[v + DASH_T] = t.dashFrames;
      S[v + DASH_Y] = S[o + P_Y];
      S[o + P_VX] = t.dashSpeed * S[o + P_FACING];
      S[o + P_VY] = 0;
      trait(m, p, 2, S[o + P_FACING], 0, 0, 0);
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
  onHit(m, p, d, h, ent) {
    const S = m.S, o = pOff(p), od = pOff(d), t = m.tc[p];
    if (S[o + P_TRAIT + STANCE] !== 1 || ent !== -1 || S[od + P_AIR] || S[od + P_PUSH_N] <= 0) return;
    const dir = S[od + P_X] >= S[o + P_X] ? 1 : -1;
    S[od + P_PUSH_TOTAL] -= dir * t.pull;
  },
  damageOut(m, p, d, dmg) {
    return m.S[pOff(p) + P_TRAIT + STANCE] === 1 ? ((dmg * m.tc[p].voidDmg) / 100) | 0 : dmg;
  },
  damageIn(m, d, a, dmg) {
    return m.S[pOff(d) + P_TRAIT + STANCE] === 1 ? ((dmg * m.tc[d].voidTaken) / 100) | 0 : dmg;
  },
  chipOut(m, p, d, chip, base) {
    if (m.S[pOff(p) + P_TRAIT + STANCE] !== 1) return chip;
    const c = ((base * m.tc[p].voidChip) / 100) | 0;
    return c > chip ? c : chip;
  },
  gravityPercent(m, p) { return m.S[pOff(p) + P_TRAIT + STANCE] === 0 ? m.tc[p].jumpGrav : 100; },
  // dread slows the opponent's walk and dash (asked for every fighter: self = Kiln, p = the walker)
  walkPercent(m, self, p) {
    if (p === self) return 100;
    return m.S[pOff(self) + P_TRAIT + DREAD] ? m.tc[self].dreadWalk : 100;
  },
};
