// League of Justice: Redline's trait "Redline". Owner: traits (spec: docs/combat/traits.md section 18; numbers:
// data/fighters/redline.json trait block).
//
// Heat 0..max.heat (1000).
//   In: dashing +params.dashHeatPerFrame (3) a frame; each special started +params.specialHeat (80), each Oath
//   +params.oathHeat (150) (a pair upgrade's special into Oath counts as the Oath only); T "Rev it" +params.revHeat
//   (300) when it starts.
//   Cooling: after params.coolDelay (45) frames with no heat gained, -params.coolPerFrame (4) a frame.
// Hot (heat >= params.hotAt, 500): walk x rules.hotWalkPercent (120) %, dash distance x rules.hotDashPercent (125) %,
//   specials and Oaths (their strikes and their shots; her only shots are 63214 specials and Oath) deal
//   rules.hotSpecialDamagePercent (108) %.
// Overheat (heat reaches params.overheatAt, 1000): for params.overheatFrames (120) walk x rules.overheatWalkPercent
//   (70) %, no dash (rules.overheatNoDash: dashPercent 0), no trait moves (rules.overheatNoTrait), no heat gained;
//   heat drains evenly to 0 over the 120 frames. Hot's bonuses don't apply while overheated.
// 2T "Pit stop" (data: requires heat >= 200): on move frame params.ventAt (7) trait.hits.vent strikes around her (its
//   box), she gains meter = heat x rules.ventMeterPercent (30) %, and heat goes to 0.
// Timers count in real frames (afterPositions).
//
// Trait vars (view.p[i].trait):
//   0 heat  1 overheat (frames left)  2 quietT (frames since heat was last gained)  3 hot (1 while hot)
//   4 ventStamp  5 specialStamp (frame + 1 the last special started)  6 specialHeat (heat that special added)
// TRAIT events (a = code): 1 overheat ("Too hot, too hot!")  2 vent (b heat vented, c meter gained, d hit result)
//   3 hot (heat reaches hotAt)  4 overheat over  5 cooled below hot
import {
  P_X, P_Y, P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_FACING, P_METER, P_KO, P_TRAIT, G_FRAME, ST_ATTACK, ST_DASH_F,
  ST_DASH_B, pOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND } from '../../data/load.js';
import { KIND_SPECIAL, KIND_OATH, KIND_TRAIT } from '../events.js';
import { traitApi } from '../sim.js';
import { foe, ival, moveId, inMove, trait } from './_util.js';

const HEAT = 0, OVER = 1, QUIET = 2, HOT = 3, VENT = 4, SP_ST = 5, SP_HEAT = 6;
export const VARS = ['heat', 'overheat', 'quietT', 'hot', 'ventStamp', 'specialStamp', 'specialHeat'];
export const EVENTS = ['', 'overheat', 'vent', 'hot', 'overheatOver', 'cooled'];
const PAIR_WINDOW = 3;   // frames between a special and the Oath it is upgraded into

// hot is on (event 3 on the way up, 5 on the way down)
function setHot(m, p) {
  const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
  const hot = S[v + OVER] === 0 && S[v + HEAT] >= t.hotAt ? 1 : 0;
  if (hot !== S[v + HOT]) { S[v + HOT] = hot; trait(m, p, hot ? 3 : 5, S[v + HEAT], 0, 0, 0); }
}
function gain(m, p, n) {
  const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
  if (S[v + OVER] > 0 || n <= 0) return;
  S[v + HEAT] += n;
  S[v + QUIET] = 0;
  if (S[v + HEAT] >= t.overAt) {
    S[v + HEAT] = t.overAt;
    S[v + OVER] = t.overFrames + 1;   // counted down from this same frame's afterPositions
    trait(m, p, 1, t.overFrames, 0, 0, 0);
  }
  if (S[v + HEAT] > t.maxHeat) S[v + HEAT] = t.maxHeat;
  setHot(m, p);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, ru = tr.rules || {}, mx = tr.max || {};
    const vb = (tr.hits && tr.hits.vent && tr.hits.vent.box && tr.hits.vent.box[0]) || [-60, 0, 120, 140];
    m.tc[p] = {
      rev: moveId(T, 'T'), pit: moveId(T, '2T'), vent: traitApi.hitIndex(m, p, 'vent'),
      vx0: Math.round(vb[0] * 100), vy0: Math.round(vb[1] * 100), vx1: Math.round((vb[0] + vb[2]) * 100), vy1: Math.round((vb[1] + vb[3]) * 100),
      dashHeat: ival(pr, 'dashHeatPerFrame', 3), specialHeat: ival(pr, 'specialHeat', 80), oathHeat: ival(pr, 'oathHeat', 150),
      revHeat: ival(pr, 'revHeat', 300), coolDelay: ival(pr, 'coolDelay', 45), cool: ival(pr, 'coolPerFrame', 4),
      hotAt: ival(pr, 'hotAt', 500), overAt: ival(pr, 'overheatAt', 1000), overFrames: Math.max(1, ival(pr, 'overheatFrames', 120)),
      ventAt: ival(pr, 'ventAt', 7), maxHeat: ival(mx, 'heat', 1000),
      hotWalk: ival(ru, 'hotWalkPercent', 120), hotDash: ival(ru, 'hotDashPercent', 125),
      hotDmg: ival(ru, 'hotSpecialDamagePercent', 108), overWalk: ival(ru, 'overheatWalkPercent', 70),
      noDash: ru.overheatNoDash !== false, noTrait: ru.overheatNoTrait !== false, ventMeter: ival(ru, 'ventMeterPercent', 30),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
  },
  canStart(m, p, move) {
    const t = m.tc[p];
    if (!t.noTrait || m.S[pOff(p) + P_TRAIT + OVER] <= 0) return true;
    return m.T[p].mv[move * MV_SIZE + MV_KIND] !== KIND_TRAIT;
  },
  onMoveStart(m, p, move) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    const k = m.T[p].mv[move * MV_SIZE + MV_KIND];
    if (k === KIND_SPECIAL) {
      const before = S[v + HEAT];
      gain(m, p, t.specialHeat);
      S[v + SP_ST] = S[G_FRAME] + 1; S[v + SP_HEAT] = S[v + HEAT] - before;
    } else if (k === KIND_OATH) {
      // a special upgraded into this Oath a frame or two ago (the pair press): it counts as the Oath only
      if (S[v + SP_ST] && S[G_FRAME] + 1 - S[v + SP_ST] <= PAIR_WINDOW && S[v + OVER] === 0) {
        S[v + HEAT] -= S[v + SP_HEAT]; if (S[v + HEAT] < 0) S[v + HEAT] = 0;
      }
      S[v + SP_ST] = 0;
      gain(m, p, t.oathHeat);
    } else if (move === t.rev) gain(m, p, t.revHeat);
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const st = S[o + P_STATE];
    if (st === ST_DASH_F || st === ST_DASH_B) gain(m, p, t.dashHeat);
    // Pit stop: the vent on its frame, once
    if (inMove(m, p, t.pit) && S[o + P_MOVE_T] === t.ventAt && S[v + VENT] !== S[o + P_MOVE_F0] + 1) {
      S[v + VENT] = S[o + P_MOVE_F0] + 1;
      const heat = S[v + HEAT], gainM = ((heat * t.ventMeter) / 100) | 0;
      S[o + P_METER] += gainM;
      if (S[o + P_METER] > m.R.meterMax) S[o + P_METER] = m.R.meterMax;
      S[v + HEAT] = 0;
      setHot(m, p);
      let res = 0;
      const q = foe(p), oq = pOff(q), x = S[o + P_X], y = S[o + P_Y], f = S[o + P_FACING];
      const ax0 = f > 0 ? x + t.vx0 : x - t.vx1, ax1 = f > 0 ? x + t.vx1 : x - t.vx0;
      if (t.vent >= 0 && !S[oq + P_KO] && traitApi.touches(m, q, ax0, y + t.vy0, ax1, y + t.vy1)) res = traitApi.hit(m, p, q, t.vent, x, y);
      trait(m, p, 2, heat, gainM, res, 0);
    }
  },
  afterPositions(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (S[v + OVER] > 0) {
      S[v + OVER]--;
      S[v + HEAT] = ((t.overAt * S[v + OVER]) / t.overFrames) | 0;
      if (S[v + OVER] === 0) { S[v + HEAT] = 0; S[v + QUIET] = 0; trait(m, p, 4, 0, 0, 0, 0); }
      setHot(m, p);
      return;
    }
    // quietT is 0 on the frame heat came in (every gain is before this hook): cooling starts coolDelay frames later
    if (S[v + HEAT] > 0 && S[v + QUIET] > t.coolDelay) {
      S[v + HEAT] -= t.cool;
      if (S[v + HEAT] < 0) S[v + HEAT] = 0;
    }
    if (S[v + QUIET] < 100000) S[v + QUIET]++;
    setHot(m, p);
  },
  walkPercent(m, self, p) {
    if (p !== self) return 100;
    const v = pOff(p) + P_TRAIT, t = m.tc[p];
    return m.S[v + OVER] > 0 ? t.overWalk : (m.S[v + HOT] ? t.hotWalk : 100);
  },
  dashPercent(m, self, p) {
    if (p !== self) return 100;
    const v = pOff(p) + P_TRAIT, t = m.tc[p];
    return m.S[v + OVER] > 0 ? (t.noDash ? 0 : t.overWalk) : (m.S[v + HOT] ? t.hotDash : 100);
  },
  // specials and Oaths while hot: her body hits in one, and her shots (all from 63214 specials and its Oath)
  damageOut(m, a, _d, dmg, isProj) {
    const S = m.S, o = pOff(a);
    if (!S[o + P_TRAIT + HOT]) return dmg;
    let ok = isProj ? 1 : 0;
    if (!ok && S[o + P_STATE] === ST_ATTACK) {
      const k = m.T[a].mv[S[o + P_MOVE] * MV_SIZE + MV_KIND];
      ok = k === KIND_SPECIAL || k === KIND_OATH ? 1 : 0;
    }
    return ok ? ((dmg * m.tc[a].hotDmg) / 100) | 0 : dmg;
  },
};
