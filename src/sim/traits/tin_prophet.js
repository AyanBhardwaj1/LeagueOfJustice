// League of Justice: Tin Prophet's trait "Change ringing". Owner: traits (spec: docs/combat/traits.md section 20;
// numbers: data/fighters/tin_prophet.json trait block).
//
// Var `module`: 0 Bell, 1 Lamplighter, 2 Mason (params.modules; starts 0, reset each round).
// T "Change arms": on move frame params.changeAt (22) module -> (module + 1) mod 3. The 236 group is stance twins in
//   data (236x / 236x.l / 236x.m by requires on module).
// Module passives:
//   - Bell: his projectiles fly at rules.bellProjectileSpeedPercent (120) % (their speed set as they spawn);
//   - Lamplighter: his chip is rules.lamplighterChipPercent (150) %;
//   - Mason: rules.masonArmorMoves (c5H, f5H, 5HH, 6HH) have rules.masonArmorHits (1) hit of armour from move frame
//     rules.masonArmorFrom (2) to their first active frame; walk at rules.masonWalkPercent (90) % (dashes as ever).
// 2T "Bellows" is a plain move.
//
// Trait vars (view.p[i].trait): 0 module  1 changeStamp  2 armorStamp  3 armorUsed
// TRAIT events (a = code): 1 / 2 / 3 arms changed to Bell / Lamplighter / Mason (a = new module + 1)
//   4 Mason armour soaks a hit (b move)
import { P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_TRAIT, ST_ATTACK, E_VX, E_VY, pOff, eOff } from '../layout.js';
import { MV_SIZE, MV_STARTUP } from '../../data/load.js';
import { ival, moveId, inMove, trait } from './_util.js';

const MODULE = 0, CHANGE = 1, ARMOR = 2, ARMOR_USED = 3;
const BELL = 0, LAMP = 1, MASON = 2;
export const VARS = ['module', 'changeStamp', 'armorStamp', 'armorUsed'];
export const EVENTS = ['', 'bell', 'lamplighter', 'mason', 'masonArmor'];

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, ru = tr.rules || {};
    const armorMv = new Int32Array(T.n);
    for (const id of Array.isArray(ru.masonArmorMoves) ? ru.masonArmorMoves : []) { const i = moveId(T, id); if (i >= 0) armorMv[i] = 1; }
    m.tc[p] = {
      change: moveId(T, 'T'), changeAt: ival(pr, 'changeAt', 22),
      modules: Array.isArray(pr.modules) && pr.modules.length > 0 ? pr.modules.length : 3,
      bellPct: ival(ru, 'bellProjectileSpeedPercent', 120), chipPct: ival(ru, 'lamplighterChipPercent', 150),
      armorMv, armorHits: ival(ru, 'masonArmorHits', 1), armorFrom: ival(ru, 'masonArmorFrom', 2),
      walkPct: ival(ru, 'masonWalkPercent', 90),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 1; k < 16; k++) S[v + k] = 0;   // module is the data's trait.start
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (inMove(m, p, t.change) && S[o + P_MOVE_T] === t.changeAt && S[v + CHANGE] !== S[o + P_MOVE_F0] + 1) {
      S[v + CHANGE] = S[o + P_MOVE_F0] + 1;
      S[v + MODULE] = (S[v + MODULE] + 1) % t.modules;
      trait(m, p, S[v + MODULE] + 1, S[v + MODULE], 0, 0, 0);
    }
  },
  onProjectile(m, p, e) {
    const S = m.S, t = m.tc[p];
    if (S[pOff(p) + P_TRAIT + MODULE] !== BELL || t.bellPct === 100) return;
    const eo = eOff(e);
    S[eo + E_VX] = ((S[eo + E_VX] * t.bellPct) / 100) | 0;
    S[eo + E_VY] = ((S[eo + E_VY] * t.bellPct) / 100) | 0;
  },
  chipOut(m, a, _d, chip) {
    return m.S[pOff(a) + P_TRAIT + MODULE] === LAMP ? ((chip * m.tc[a].chipPct) / 100) | 0 : chip;
  },
  extraArmor(m, p, i, frame) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (S[v + MODULE] !== MASON || i < 0 || i >= t.armorMv.length || !t.armorMv[i]) return 0;
    if (frame < t.armorFrom || frame > m.T[p].mv[i * MV_SIZE + MV_STARTUP] + 1) return 0;
    if (S[v + ARMOR] !== S[o + P_MOVE_F0] + 1) { S[v + ARMOR] = S[o + P_MOVE_F0] + 1; S[v + ARMOR_USED] = 0; }
    return S[v + ARMOR_USED] < t.armorHits ? 1 : 0;
  },
  onArmor(m, p, fromTrait) {
    if (!fromTrait) return;
    const S = m.S, o = pOff(p), v = o + P_TRAIT;
    S[v + ARMOR_USED]++;
    trait(m, p, 4, S[o + P_STATE] === ST_ATTACK ? S[o + P_MOVE] : -1, 0, 0, 0);
  },
  walkPercent(m, self, p) {
    return p === self && m.S[pOff(p) + P_TRAIT + MODULE] === MASON ? m.tc[p].walkPct : 100;
  },
  dashPercent() { return 100; },   // Mason's slower walk leaves his dashes alone
};
