// League of Justice: Sable Choir's trait "Bracers and war cry". Owner: traits (numbers: combat2,
// data/fighters/sable_choir.json trait block and the T / 2T move notes).
//
// Var `valor` 0..max.valor; `cryT` frames of war cry left.
// T "Bracers up" is the move's own `counter` block, run by the sim (counterCatch; notLows: lows and throws beat it):
//   a strike caught on its window is knocked aside and answered with the bracer smash. Here: each strike caught adds
//   rules.deflect.valorPerDeflect (1). A projectile that meets the bracers flies back the way it came, hers now, at
//   reflectSpeedPercent (120) % (traitApi.reflect, when the sim has it), and adds valor too.
// Valor also comes from her moves in rules.valorFrom (214 L/M/H/LM) that hit: +rules.valorOnHit (1).
// 2T "War cry" (the sim checks valor >= 1): it spends all valor when it starts. On its first active frame the
//   opponent is pushed params.cryPush (70) cm away (a pushback slide; half if airborne) and the cry starts:
//   params.cryBase (180) + cryPerValor (60) per valor spent frames. While it lasts: her damage x cryDamagePercent
//   (110) %, and each special or oath (not super) has params.cryArmorHits (1) armoured hit from frame 1 to its first
//   active frame.
//
// Trait vars (view.p[i].trait):
//   0 valor  1 cryT  2 spent (valor spent on the cry being built)  3 cryStamp  4 caughtStamp  5 armorStamp
//   6 armorUsed (armoured hits taken by the current special)
// TRAIT events (a = code): 1 valor (b new valor, c 1 deflect 2 hit)  2 war cry (b frames, c valor spent)
//   3 cry ends  4 shot reflected (b entity)  5 cry armour (b move index)
import {
  P_X, P_AIR, P_MOVE, P_MOVE_T, P_MOVE_F0, P_CTR_T, P_KO, P_TRAIT, P_PUSH_TOTAL, P_PUSH_K, P_PUSH_N, P_PUSH_XFER,
  pOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP } from '../../data/load.js';
import { KIND_SPECIAL, KIND_OATH } from '../events.js';
import { traitApi } from '../sim.js';
import { foe, ival, cmval, moveId, inMove, trait, moveOfHit } from './_util.js';

const VALOR = 0, CRY_T = 1, SPENT = 2, CRY = 3, CAUGHT = 4, ARMOR = 5, ARMOR_USED = 6;
export const VARS = ['valor', 'cryT', 'spent', 'cryStamp', 'caughtStamp', 'armorStamp', 'armorUsed'];
export const EVENTS = ['', 'valor', 'warCry', 'cryEnds', 'reflected', 'cryArmor'];

function addValor(m, p, n, why) {
  const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
  if (S[v + VALOR] >= t.maxValor) return;
  S[v + VALOR] += n;
  if (S[v + VALOR] > t.maxValor) S[v + VALOR] = t.maxValor;
  trait(m, p, 1, S[v + VALOR], why, 0, 0);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {}, df = r.deflect || {};
    const bracers = (F.json.moves || []).find((x) => x && x.id === 'T') || {};
    const ct = bracers.counter || {};
    const win = Array.isArray(ct.window) ? ct.window : [2, 12];
    const valorFrom = new Int32Array(T.n);
    for (const id of Array.isArray(r.valorFrom) ? r.valorFrom : []) { const i = moveId(T, id); if (i >= 0) valorFrom[i] = 1; }
    m.tc[p] = {
      bracers: moveId(T, 'T'), cry: moveId(T, '2T'), valorFrom,
      maxValor: ival(tr.max || {}, 'valor', 3), perDeflect: ival(df, 'valorPerDeflect', 1), onHit: ival(r, 'valorOnHit', 1),
      reflect: df.projectiles === 'reflect' ? 1 : 0, reflectPct: ival(df, 'reflectSpeedPercent', 120),
      winFrom: win[0] | 0, winTo: win[1] | 0,
      base: ival(pr, 'cryBase', 180), perValor: ival(pr, 'cryPerValor', 60), dmgPct: ival(pr, 'cryDamagePercent', 110),
      armorHits: ival(pr, 'cryArmorHits', 1), push: cmval(pr, 'cryPush', 70),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  onMoveStart(m, p, i) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    if (i !== m.tc[p].cry) return;
    S[v + SPENT] = S[v + VALOR]; S[v + VALOR] = 0;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv;
    const stamp = S[o + P_MOVE_F0] + 1, mt = S[o + P_MOVE_T];
    if (S[v + CRY_T] > 0 && --S[v + CRY_T] === 0) trait(m, p, 3, 0, 0, 0, 0);
    // a strike the sim's counter caught (it is counting down to the answer)
    if (inMove(m, p, t.bracers) && S[o + P_CTR_T] > 0 && S[v + CAUGHT] !== stamp) {
      S[v + CAUGHT] = stamp;
      addValor(m, p, t.perDeflect, 1);
    }
    // war cry: push and buff on the first active frame
    if (inMove(m, p, t.cry) && mt === mv[t.cry * MV_SIZE + MV_STARTUP] + 1 && S[v + CRY] !== stamp) {
      S[v + CRY] = stamp;
      const n = S[v + SPENT];
      S[v + SPENT] = 0;
      S[v + CRY_T] = t.base + t.perValor * n;
      const q = pOff(foe(p));
      if (!S[q + P_KO]) {
        const dir = S[q + P_X] >= S[o + P_X] ? 1 : -1;
        const push = S[q + P_AIR] ? t.push >> 1 : t.push;
        S[q + P_PUSH_TOTAL] = dir * push; S[q + P_PUSH_K] = 0; S[q + P_PUSH_N] = m.R.pushFrames; S[q + P_PUSH_XFER] = 0;
      }
      trait(m, p, 2, S[v + CRY_T], n, 0, 0);
    }
  },
  onStruck(m, d, _a, _h, ent) {
    const S = m.S, od = pOff(d), t = m.tc[d];
    if (ent < 0 || !t.reflect || !traitApi.reflect || !inMove(m, d, t.bracers) || S[od + P_CTR_T] > 0) return 0;
    const f = S[od + P_MOVE_T];
    if (f < t.winFrom || f > t.winTo) return 0;
    if (!traitApi.reflect(m, ent, d, t.reflectPct)) return 0;
    trait(m, d, 4, ent, 0, 0, 0);
    addValor(m, d, t.perDeflect, 1);
    return 1;
  },
  onHit(m, a, _d, h, ent) {
    const t = m.tc[a];
    const i = moveOfHit(m, a, h, ent);
    if (i >= 0 && t.valorFrom[i]) addValor(m, a, t.onHit, 2);
  },
  damageOut(m, a, _d, dmg) {
    return m.S[pOff(a) + P_TRAIT + CRY_T] > 0 ? ((dmg * m.tc[a].dmgPct) / 100) | 0 : dmg;
  },
  extraArmor(m, p, i, frame) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (S[v + CRY_T] <= 0 || i < 0) return 0;
    const io = i * MV_SIZE, k = m.T[p].mv[io + MV_KIND];
    if ((k !== KIND_SPECIAL && k !== KIND_OATH) || frame > m.T[p].mv[io + MV_STARTUP] + 1) return 0;
    if (S[v + ARMOR] !== S[o + P_MOVE_F0] + 1) { S[v + ARMOR] = S[o + P_MOVE_F0] + 1; S[v + ARMOR_USED] = 0; }
    return S[v + ARMOR_USED] < t.armorHits ? 1 : 0;
  },
  onArmor(m, p, fromTrait) {
    if (!fromTrait) return;
    const S = m.S, v = pOff(p) + P_TRAIT;
    S[v + ARMOR_USED]++;
    trait(m, p, 5, S[pOff(p) + P_MOVE], 0, 0, 0);
  },
};
