// League of Justice: Caber's trait "The Muir temper". Owner: traits (numbers: combat2, data/fighters/caber.json trait
// block; rules._note is the spec).
//
// Var `rage` 0..max.rage (1000), `tier` 0..max.tier (3) = floor(rage / params.stepSize (250)).
// Rage comes from:
//   - damage he takes: +1 per params.perDamageTaken (10) of health lost, chip and red health included (read from his
//     health each frame, so throws count too);
//   - hits he blocks: +1 per params.perBlockedDamage (20) of the blocked hit's damage;
//   - T "Grit teeth" (hold): +params.holdPerFrame (4) each frame he holds it (startup and active frames);
//   - each hit T's own armour soaks: +params.perSoakedHit (60).
//   Remainders carry over, so nothing is lost to rounding. Rage never drains by itself; 2T "Boil over" spends 250 (the
//   data's requires), and he shrinks a step.
// Each tier:
//   - his damage +params.damagePercentPerTier (5) % (strikes, projectiles, trait hits; not throws);
//   - from params.armorFromTier (2): heavy normals (normal, command and air moves of strength 2), specials and oaths
//     have 1 armoured hit from frame 1 to their first active frame;
//   - his body grows: hurt and push boxes scale to 100 + params.sizePerTier (0.1) x 100 x tier percent through the
//     sim's P_SIZE_PCT (215 cm to 280 cm at tier 3). Hit boxes stay as they are.
// Rage and tier reset at each round start.
//
// Trait vars (view.p[i].trait):
//   0 rage  1 tier  2 lastHealth  3 dmgRem (damage not yet turned into rage)  4 size (percent, as P_SIZE_PCT)
//   5 blockRem  6 armorStamp  7 armorUsed (tier armour hits taken by the current move)
// TRAIT events (a = code): 1 tier up (b tier)  2 tier down (b tier; Boil over)  3 tier armour soaks a hit (b move)
//   4 Grit teeth soaks a hit (b rage)
import { P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_BITS, P_HEALTH, P_SIZE_PCT, P_TRAIT, ST_ATTACK, E_DATA, pOff, eOff } from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP, MV_ACTIVE, MV_STR, HT_SIZE, HT_DMG } from '../../data/load.js';
import { KIND_NORMAL, KIND_COMMAND, KIND_AIR, KIND_SPECIAL, KIND_OATH } from '../events.js';
import { B_T, ival, moveId, inMove, trait } from './_util.js';

const RAGE = 0, TIER = 1, LAST_HP = 2, DMG_REM = 3, SIZE = 4, BLOCK_REM = 5, ARMOR = 6, ARMOR_USED = 7;
export const VARS = ['rage', 'tier', 'lastHealth', 'dmgRem', 'size', 'blockRem', 'armorStamp', 'armorUsed'];
export const EVENTS = ['', 'tierUp', 'tierDown', 'tierArmor', 'soak'];

// rage changed: clamp it, work out the tier and the body size
function retier(m, p) {
  const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
  if (S[v + RAGE] > t.maxRage) S[v + RAGE] = t.maxRage;
  if (S[v + RAGE] < 0) S[v + RAGE] = 0;
  let tier = (S[v + RAGE] / t.step) | 0;
  if (tier > t.maxTier) tier = t.maxTier;
  if (tier !== S[v + TIER]) { trait(m, p, tier > S[v + TIER] ? 1 : 2, tier, 0, 0, 0); S[v + TIER] = tier; }
  S[v + SIZE] = 100 + t.sizePer * tier;
  S[o + P_SIZE_PCT] = S[v + SIZE];
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, mx = tr.max || {};
    const armorMv = new Int32Array(T.n);
    for (let i = 0; i < T.nFighter; i++) {
      const io = i * MV_SIZE, k = T.mv[io + MV_KIND];
      if (k === KIND_SPECIAL || k === KIND_OATH) armorMv[i] = 1;
      else if ((k === KIND_NORMAL || k === KIND_COMMAND || k === KIND_AIR) && T.mv[io + MV_STR] === 2) armorMv[i] = 1;
    }
    const sp = Number(pr.sizePerTier);
    m.tc[p] = {
      grit: moveId(T, 'T'), armorMv,
      step: Math.max(1, ival(pr, 'stepSize', 250)), perDmg: Math.max(1, ival(pr, 'perDamageTaken', 10)),
      perBlock: Math.max(1, ival(pr, 'perBlockedDamage', 20)), hold: ival(pr, 'holdPerFrame', 4),
      soak: ival(pr, 'perSoakedHit', 60), dmgPer: ival(pr, 'damagePercentPerTier', 5),
      armorFrom: ival(pr, 'armorFromTier', 2), sizePer: Math.round((Number.isFinite(sp) ? sp : 0.1) * 100),
      maxRage: ival(mx, 'rage', 1000), maxTier: ival(mx, 'tier', 3),
    };
  },
  init(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
    S[v + LAST_HP] = S[o + P_HEALTH];
    S[v + SIZE] = 100;
    S[o + P_SIZE_PCT] = 100;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    // Grit teeth: rage for every frame held (startup and active; the sim ends the active part on release)
    if (t.grit >= 0 && inMove(m, p, t.grit) && (S[o + P_BITS] & B_T)) {
      const mv = m.T[p].mv, io = t.grit * MV_SIZE;
      if (S[o + P_MOVE_T] <= mv[io + MV_STARTUP] + mv[io + MV_ACTIVE]) S[v + RAGE] += t.hold;
    }
    retier(m, p);
  },
  // health lost since last frame (hits, chip, throws, traps): every live frame, frozen or not
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const h = S[o + P_HEALTH];
    if (h < S[v + LAST_HP]) {
      const acc = S[v + DMG_REM] + S[v + LAST_HP] - h;
      S[v + RAGE] += (acc / t.perDmg) | 0;
      S[v + DMG_REM] = acc % t.perDmg;
    }
    S[v + LAST_HP] = h;
    retier(m, p);
  },
  onBlocked(m, p, a, h, ent) {
    if (h === undefined || h < 0) return;
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    const D = m.T[ent >= 0 ? S[eOff(ent) + E_DATA] : a];
    const acc = S[v + BLOCK_REM] + D.hits[h * HT_SIZE + HT_DMG];
    S[v + RAGE] += (acc / t.perBlock) | 0;
    S[v + BLOCK_REM] = acc % t.perBlock;
    retier(m, p);
  },
  damageOut(m, a, _d, dmg) {
    const tier = m.S[pOff(a) + P_TRAIT + TIER];
    return tier > 0 ? ((dmg * (100 + m.tc[a].dmgPer * tier)) / 100) | 0 : dmg;
  },
  extraArmor(m, p, i, frame) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (S[v + TIER] < t.armorFrom || i < 0 || i >= t.armorMv.length || !t.armorMv[i]) return 0;
    if (frame > m.T[p].mv[i * MV_SIZE + MV_STARTUP] + 1) return 0;
    if (S[v + ARMOR] !== S[o + P_MOVE_F0] + 1) { S[v + ARMOR] = S[o + P_MOVE_F0] + 1; S[v + ARMOR_USED] = 0; }
    return S[v + ARMOR_USED] < 1 ? 1 : 0;
  },
  onArmor(m, p, fromTrait) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (fromTrait) {
      S[v + ARMOR_USED]++;
      trait(m, p, 3, S[o + P_STATE] === ST_ATTACK ? S[o + P_MOVE] : -1, 0, 0, 0);
      return;
    }
    if (inMove(m, p, t.grit)) {
      S[v + RAGE] += t.soak;
      retier(m, p);
      trait(m, p, 4, S[v + RAGE], 0, 0, 0);
    }
  },
};
