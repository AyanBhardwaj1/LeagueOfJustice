// League of Justice: Ossuary's trait "Marrow". Owner: traits (spec: docs/combat/traits.md section 17; numbers:
// data/fighters/ossuary.json trait block).
//
// Marrow: rules.marrowPercent (50) % of every hit's damage he takes (clean or armoured) is marked as marrow, drawn like
//   red health (it never exceeds the health he is missing). Once params.healDelay (90) frames pass without him being
//   hit it heals back into health at params.healPerFrame (3) a frame. A KO clears it.
// T "Let it close" (hold): while held, from move frame 4 on, marrow heals at params.holdHealPerFrame (12) a frame, with
//   no wait. Any hit ends it (he has no armour in it, so the hit stun does).
// Frenzy (0..max.frenzy 1000): +params.frenzyPerHeal (1) per point healed, +params.frenzyPerHitTaken (40) per hit taken.
// 2T "Going under" (data: requires frenzy 1000, spends it; invulnerable 1-26): for params.underFrames (300) from its
//   start:
//   - his damage x rules.underDamagePercent (115) %;
//   - every normal and special (normal, command, air and special moves) has rules.underArmorHits (1) hit of armour
//     over its startup and active frames;
//   - he can't block (rules.underNoGuard: the sim's P_NO_GUARD, written every live frame);
//   - marrow doesn't heal (rules.underNoHeal).
// Timers count in real frames (afterPositions).
//
// Trait vars (view.p[i].trait):
//   0 frenzy  1 under (berserk frames left)  2 marrow (healable damage)  3 quietT (frames since he was last hit)
//   4 healing (1 while marrow heals)  5 armorStamp  6 armorUsed
// TRAIT events (a = code): 1 going under (b frames)  2 berserk ends  3 marrow starts to heal (b marrow, c 1 passive,
//   2 Let it close)  4 marrow cleared by a KO (b marrow)  5 berserk armour soaks a hit (b move)
import * as L from '../layout.js';
import {
  P_STATE, P_MOVE, P_MOVE_F0, P_BITS, P_HEALTH, P_HEALTH_MAX, P_RED, P_KO, P_TRAIT, ST_ATTACK, pOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP, MV_ACTIVE } from '../../data/load.js';
import { KIND_NORMAL, KIND_COMMAND, KIND_AIR, KIND_SPECIAL } from '../events.js';
import { B_T, ival, moveId, inMove, moveFrame, trait } from './_util.js';

const P_NO_GUARD = typeof L.P_NO_GUARD === 'number' ? L.P_NO_GUARD : -1;   // the sim's per-fighter guard lock
const FRENZY = 0, UNDER = 1, MARROW = 2, QUIET = 3, HEALING = 4, ARMOR = 5, ARMOR_USED = 6;
export const VARS = ['frenzy', 'under', 'marrow', 'quietT', 'healing', 'armorStamp', 'armorUsed'];
export const EVENTS = ['', 'goingUnder', 'berserkEnds', 'healing', 'marrowGone', 'underArmor'];

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, ru = tr.rules || {}, mx = tr.max || {};
    const armorMv = new Int32Array(T.n);
    for (let i = 0; i < T.nFighter; i++) {
      const k = T.mv[i * MV_SIZE + MV_KIND];
      if (k === KIND_NORMAL || k === KIND_COMMAND || k === KIND_AIR || k === KIND_SPECIAL) armorMv[i] = 1;
    }
    m.tc[p] = {
      close: moveId(T, 'T'), under: moveId(T, '2T'), armorMv,
      marrowPct: ival(ru, 'marrowPercent', 50), delay: ival(pr, 'healDelay', 90), heal: ival(pr, 'healPerFrame', 3),
      holdHeal: ival(pr, 'holdHealPerFrame', 12), holdFrom: 4, perHeal: ival(pr, 'frenzyPerHeal', 1),
      perHit: ival(pr, 'frenzyPerHitTaken', 40), underFrames: ival(pr, 'underFrames', 300),
      dmgPct: ival(ru, 'underDamagePercent', 115), armorHits: ival(ru, 'underArmorHits', 1),
      noGuard: ru.underNoGuard !== false, noHeal: ru.underNoHeal !== false,
      maxFrenzy: ival(mx, 'frenzy', 1000), maxMarrow: ival(mx, 'marrow', 10000),
    };
  },
  init(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
    if (P_NO_GUARD >= 0) S[o + P_NO_GUARD] = 0;
  },
  // a hit he takes (clean or armoured): marrow, frenzy, and the heal wait starts over
  damageIn(m, d, _a, dmg) {
    const S = m.S, o = pOff(d), v = o + P_TRAIT, t = m.tc[d];
    // a KO hit: the marrow goes (the KO frames after it are not live, so afterPositions won't see it)
    if (dmg >= S[o + P_HEALTH]) {
      if (S[v + MARROW] > 0) { trait(m, d, 4, S[v + MARROW], 0, 0, 0); S[v + MARROW] = 0; }
      S[v + HEALING] = 0;
      return dmg;
    }
    if (dmg > 0) {
      S[v + MARROW] += ((dmg * t.marrowPct) / 100) | 0;
      if (S[v + MARROW] > t.maxMarrow) S[v + MARROW] = t.maxMarrow;
    }
    S[v + FRENZY] += t.perHit;
    if (S[v + FRENZY] > t.maxFrenzy) S[v + FRENZY] = t.maxFrenzy;
    S[v + QUIET] = 0;
    S[v + HEALING] = 0;
    return dmg;
  },
  onMoveStart(m, p, move) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (move === t.under && t.under >= 0) {
      S[v + UNDER] = t.underFrames + 1;   // counted down from this same frame's afterPositions
      trait(m, p, 1, t.underFrames, 0, 0, 0);
    }
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (S[v + UNDER] > 0 && --S[v + UNDER] === 0) trait(m, p, 2, 0, 0, 0, 0);
    if (P_NO_GUARD >= 0) S[o + P_NO_GUARD] = t.noGuard && S[v + UNDER] > 0 ? 1 : 0;
    if (S[o + P_KO]) {
      if (S[v + MARROW] > 0) { trait(m, p, 4, S[v + MARROW], 0, 0, 0); S[v + MARROW] = 0; }
      S[v + HEALING] = 0;
      return;
    }
    if (S[v + QUIET] < 100000) S[v + QUIET]++;
    // marrow never covers more than the health he is missing (red health first)
    const room = S[o + P_HEALTH_MAX] - S[o + P_HEALTH] - S[o + P_RED];
    if (S[v + MARROW] > room) S[v + MARROW] = room > 0 ? room : 0;
    let amt = 0, how = 0;
    if (S[v + MARROW] > 0 && !(t.noHeal && S[v + UNDER] > 0)) {
      if (inMove(m, p, t.close) && (S[o + P_BITS] & B_T) && moveFrame(m, p) >= t.holdFrom) { amt = t.holdHeal; how = 2; }
      else if (S[v + QUIET] >= t.delay) { amt = t.heal; how = 1; }
    }
    if (amt <= 0) { S[v + HEALING] = 0; return; }
    if (amt > S[v + MARROW]) amt = S[v + MARROW];
    if (S[v + HEALING] !== how) { S[v + HEALING] = how; trait(m, p, 3, S[v + MARROW], how, 0, 0); }
    S[v + MARROW] -= amt;
    S[o + P_HEALTH] += amt;
    if (S[o + P_HEALTH] > S[o + P_HEALTH_MAX]) S[o + P_HEALTH] = S[o + P_HEALTH_MAX];
    S[v + FRENZY] += amt * t.perHeal;
    if (S[v + FRENZY] > t.maxFrenzy) S[v + FRENZY] = t.maxFrenzy;
  },
  damageOut(m, a, _d, dmg) {
    return m.S[pOff(a) + P_TRAIT + UNDER] > 0 ? ((dmg * m.tc[a].dmgPct) / 100) | 0 : dmg;
  },
  extraArmor(m, p, i, frame) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (S[v + UNDER] <= 0 || i < 0 || i >= t.armorMv.length || !t.armorMv[i]) return 0;
    const io = i * MV_SIZE, mv = m.T[p].mv;
    if (frame > mv[io + MV_STARTUP] + mv[io + MV_ACTIVE]) return 0;
    if (S[v + ARMOR] !== S[o + P_MOVE_F0] + 1) { S[v + ARMOR] = S[o + P_MOVE_F0] + 1; S[v + ARMOR_USED] = 0; }
    return S[v + ARMOR_USED] < t.armorHits ? 1 : 0;
  },
  onArmor(m, p, fromTrait) {
    if (!fromTrait) return;
    const S = m.S, o = pOff(p), v = o + P_TRAIT;
    S[v + ARMOR_USED]++;
    trait(m, p, 5, S[o + P_STATE] === ST_ATTACK ? S[o + P_MOVE] : -1, 0, 0, 0);
  },
};
