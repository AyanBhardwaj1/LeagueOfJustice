// League of Justice: The Curfew's trait "Cordon". Owner: traits (numbers: combat, data/fighters/the_curfew.json
// trait and docs/combat/traits.md section 3).
//
// Var `cable` 0..max.cable regenerates params.regenPerFrame (2) per frame.
// T "Cordon" (data spends 500 cable): the move's own projectile is the cable rising (it hits as a launcher). When it
//   spawns, a cordon is placed on that spot (at least 20 cm inside the walls): it rises for rules.riseFrames (8), then
//   stands for rules.cordonLife (900) frames, box cordonWidth x cordonHeight (30 x 100 cm), rules.cordonHp (3).
//   Up to rules.maxCordons (2): a third replaces the oldest.
//   - A standing cordon is a wall for the opponent only: their pushbox can't cross it (they can jump over it).
//     It counts as a wall for wall splats (traitApi.splat), never for wall cracks or breaks.
//   - Enemy projectiles that touch it are destroyed (1 hp each). Each enemy strike hit that touches it costs 1 hp;
//     an enemy super removes it. The Curfew and her projectiles pass through.
//   - Boxed in: the opponent stands between two cordons, or a cordon and a stage wall, at most rules.boxedWithin
//     (300) cm apart: their meter gain is rules.boxedMeterPercent (0) %, hers 100 + boxingMeterBonusPercent (150) %.
// 2T "Read the move" is the move's own `counter` block, run by the sim (counterCatch): nothing of it lives here.
//
// Trait vars (view.p[i].trait):
//   0 cable  1 cordons (standing or rising)  2 boxed (1: the opponent is boxed in)  3-4 unused  5-9 cordon A: x (units), life, hp, rise, strike mask
//   10-14 cordon B: same   15 maskMove (the opponent's move start frame the masks belong to)
// TRAIT events (a = code): 1 cordon fired (b slot, c x cm)  2 cordon stands (b slot, c x cm)  3 cordon gone (b slot,
//   c 0 time 1 broken 2 super 3 replaced)  4 shot stopped (b slot, c x cm, d y cm)  5 cordon struck (b slot, c hp)
//   6 boxed (b 1 in, 0 out)
import {
  P_X, P_Y, P_STATE, P_MOVE, P_MOVE_F0, P_KO, P_TRAIT, G_HALFW, ST_ATTACK, N_ENTS,
  E_ACTIVE, E_KIND, E_OWNER, E_MOVE, E_X, E_Y, pOff, eOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND } from '../../data/load.js';
import { traitApi } from '../sim.js';
import { KIND_SUPER } from '../events.js';
import { foe, abs, ival, cmval, moveId, pushHalf, wallX, trait, liveHitTouching, entTouches } from './_util.js';

const CABLE = 0, CORDONS = 1, BOXED = 2, C0 = 5, CSIZE = 5, MASK_MOVE = 15;
const CX = 0, LIFE = 1, HP = 2, RISE = 3, MASK = 4;
export const VARS = ['cable', 'cordons', 'boxed', '', '', 'aX', 'aLife', 'aHp', 'aRise', 'aMask',
  'bX', 'bLife', 'bHp', 'bRise', 'bMask', 'maskMove'];
export const EVENTS = ['', 'cordonFired', 'cordonStands', 'cordonGone', 'shotStopped', 'cordonStruck', 'boxed'];
const INSIDE = 2000;                          // spawn spots stay 20 cm inside the walls

function slotOff(m, p, k) { return pOff(p) + P_TRAIT + C0 + k * CSIZE; }

function remove(m, p, k, why) {
  const S = m.S, c = slotOff(m, p, k);
  if (S[c + LIFE] <= 0 && S[c + RISE] <= 0) return;
  S[c + LIFE] = 0; S[c + RISE] = 0; S[c + HP] = 0; S[c + MASK] = 0;
  trait(m, p, 3, k, why, 0, 0);
}
function standing(S, c) { return S[c + LIFE] > 0 && S[c + RISE] === 0; }
function hurt(m, p, k, n, why) {
  const S = m.S, c = slotOff(m, p, k);
  S[c + HP] -= n;
  if (S[c + HP] <= 0) remove(m, p, k, why);
  else trait(m, p, 5, k, S[c + HP], 0, 0);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {};
    m.tc[p] = {
      cordon: moveId(T, 'T'),
      regen: ival(pr, 'regenPerFrame', 2), maxCable: ival(tr.max || {}, 'cable', 1000),
      max: Math.max(1, Math.min(2, ival(r, 'maxCordons', 2))), life: ival(r, 'cordonLife', 900), hp: ival(r, 'cordonHp', 3),
      half: cmval(r, 'cordonWidth', 30) >> 1, height: cmval(r, 'cordonHeight', 100), rise: ival(r, 'riseFrames', 8),
      boxedWithin: cmval(r, 'boxedWithin', 300), boxedPct: ival(r, 'boxedMeterPercent', 0),
      boxingPct: 100 + ival(r, 'boxingMeterBonusPercent', 50),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  onProjectile(m, p, ent) {
    const S = m.S, t = m.tc[p], eo = eOff(ent);
    if (S[eo + E_MOVE] !== t.cordon || t.cordon < 0) return;
    const lim = S[G_HALFW] - INSIDE;
    if (S[eo + E_X] > lim) S[eo + E_X] = lim; else if (S[eo + E_X] < 0 - lim) S[eo + E_X] = 0 - lim;
    // a free slot, else the oldest (least life left; a rising one counts as the newest)
    let k = -1, best = 0x7fffffff;
    for (let j = 0; j < t.max; j++) {
      const c = slotOff(m, p, j);
      if (S[c + LIFE] <= 0 && S[c + RISE] <= 0) { k = j; break; }
      const age = S[c + RISE] > 0 ? 0x7ffffff0 : S[c + LIFE];
      if (age < best) { best = age; k = j; }
    }
    const c = slotOff(m, p, k);
    if (S[c + LIFE] > 0 || S[c + RISE] > 0) remove(m, p, k, 3);
    S[c + CX] = S[eo + E_X]; S[c + LIFE] = t.life; S[c + HP] = t.hp; S[c + RISE] = t.rise + 1; S[c + MASK] = 0;   // this frame's update takes one off
    trait(m, p, 1, k, (S[c + CX] / 100) | 0, 0, 0);
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (S[v + CABLE] < t.maxCable) { S[v + CABLE] += t.regen; if (S[v + CABLE] > t.maxCable) S[v + CABLE] = t.maxCable; }
    let n = 0;
    for (let k = 0; k < t.max; k++) {
      const c = slotOff(m, p, k);
      if (S[c + RISE] > 0) {
        if (--S[c + RISE] === 0) trait(m, p, 2, k, (S[c + CX] / 100) | 0, 0, 0);
        n++;
      } else if (S[c + LIFE] > 0) {
        if (--S[c + LIFE] === 0) trait(m, p, 3, k, 0, 0, 0); else n++;
      }
    }
    S[v + CORDONS] = n;
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const q = foe(p), oq = pOff(q);
    if (S[v + MASK_MOVE] !== S[oq + P_MOVE_F0]) {
      S[v + MASK_MOVE] = S[oq + P_MOVE_F0];
      for (let k = 0; k < t.max; k++) S[slotOff(m, p, k) + MASK] = 0;
    }
    const hq = pushHalf(m, q), wq = wallX(m, q);
    const qSuper = S[oq + P_STATE] === ST_ATTACK && S[oq + P_MOVE] >= 0 && m.T[q].mv[S[oq + P_MOVE] * MV_SIZE + MV_KIND] === KIND_SUPER;
    let left = 0 - S[G_HALFW], right = S[G_HALFW], leftC = 0, rightC = 0;
    for (let k = 0; k < t.max; k++) {
      const c = slotOff(m, p, k);
      if (!standing(S, c)) continue;
      const cx = S[c + CX], bx0 = cx - t.half, bx1 = cx + t.half;
      // enemy strikes
      const hk = liveHitTouching(m, q, bx0, 0, bx1, t.height);
      if (hk >= 0 && !((S[c + MASK] >>> hk) & 1)) {
        S[c + MASK] |= 1 << hk;
        if (qSuper) { remove(m, p, k, 2); continue; }
        hurt(m, p, k, 1, 1);
        if (!standing(S, c)) continue;
      }
      // enemy projectiles
      for (let e = 0; e < N_ENTS; e++) {
        const eo = eOff(e);
        if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 1 || (S[eo + E_OWNER] & 1) === (p & 1)) continue;
        if (!entTouches(m, e, bx0, 0, bx1, t.height)) continue;
        S[eo + E_ACTIVE] = 0;
        trait(m, p, 4, k, (cx / 100) | 0, (S[eo + E_Y] / 100) | 0, 0);
        hurt(m, p, k, 1, 1);
        if (!standing(S, c)) break;
      }
      if (!standing(S, c)) continue;
      // a wall for the opponent's pushbox (they can clear it in the air)
      if (S[oq + P_Y] < t.height && !S[oq + P_KO]) {
        const x = S[oq + P_X], gap = t.half + hq;
        if (abs(x - cx) < gap) {
          const px = m.prevX[q & 1];
          const side = px !== cx ? (px > cx ? 1 : -1) : (x >= cx ? 1 : -1);
          let nx = cx + side * gap;
          if (nx > wq) nx = wq; else if (nx < 0 - wq) nx = 0 - wq;
          S[oq + P_X] = nx;
          // it counts as a wall for wall splats (never for cracks or breaks): the cordon is on their -side
          traitApi.splat(m, q, 0 - side);
        }
      }
      // barriers either side of the opponent (for boxed in)
      const xq = S[oq + P_X];
      if (cx <= xq && cx >= left) { left = cx; leftC = 1; }
      if (cx >= xq && cx <= right) { right = cx; rightC = 1; }
    }
    const boxed = (leftC || rightC) && right - left <= t.boxedWithin && !S[oq + P_KO] ? 1 : 0;
    if (boxed !== S[v + BOXED]) { S[v + BOXED] = boxed; trait(m, p, 6, boxed, 0, 0, 0); }
  },
  meterPercent(m, self, p) {
    const t = m.tc[self];
    if (!m.S[pOff(self) + P_TRAIT + BOXED]) return 100;
    return p === self ? t.boxingPct : t.boxedPct;
  },
};
