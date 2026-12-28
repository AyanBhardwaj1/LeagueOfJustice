// League of Justice: Gravel Saint's trait "Slate layers". Owner: sim (numbers: combat, data/fighters/gravel_saint.json trait.rules).
// Var plates 0..3 (round start 0). +1 plate per hit he blocks (not on Perfect Guard). While plates >= 1 his heavy
// normals (trait.rules.armorOn) and specials get 1 hit of armour on their startup frames; absorbing removes a plate.
// His T brace has data armour: each hit it absorbs adds a plate. Every throw / command grab spends all plates:
// +15% damage per plate.
import { P_TRAIT, P_MOVE, pOff } from '../layout.js';
import { MV_SIZE, MV_STARTUP, MV_KIND } from '../../data/load.js';
import { KIND_SPECIAL, KIND_OATH, TRAIT } from '../events.js';
import { emit } from '../emit.js';

const PLATES = 0;

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const r = tr.rules || {};
    const on = new Int32Array(T.n);
    const list = r.armorOn || ['5H', '6H', '4H', '3H', '2H', 'special'];
    for (let i = 0; i < T.nFighter; i++) {
      const id = T.ids[i];
      const kind = T.mv[i * MV_SIZE + MV_KIND];
      if (list.indexOf(id) >= 0) on[i] = 1;
      // close/far variants share the input name: c5H, f5H count as 5H
      if (id.length > 1 && (id[0] === 'c' || id[0] === 'f') && list.indexOf(id.slice(1)) >= 0) on[i] = 1;
      if ((kind === KIND_SPECIAL || kind === KIND_OATH) && list.indexOf('special') >= 0) on[i] = 1;
    }
    m.tc[p] = {
      on,
      brace: T.idIndex.T !== undefined ? T.idIndex.T : -1,
      max: (tr.max && tr.max.plates) || 3,
      gain: r.gainPerBlock || 1,
      bonus: r.throwBonusPercentPerPlate || 15,
    };
  },
  init(m, p) { m.S[pOff(p) + P_TRAIT + PLATES] = 0; },
  onBlocked(m, p) {
    const S = m.S, o = pOff(p), t = m.tc[p];
    if (S[o + P_TRAIT + PLATES] < t.max) {
      S[o + P_TRAIT + PLATES] += t.gain;
      if (S[o + P_TRAIT + PLATES] > t.max) S[o + P_TRAIT + PLATES] = t.max;
      emit(m, TRAIT, p, 1, S[o + P_TRAIT + PLATES], 0, 0, 0);
    }
  },
  extraArmor(m, p, move, frame) {
    const S = m.S, o = pOff(p), t = m.tc[p];
    if (S[o + P_TRAIT + PLATES] < 1 || move < 0 || !t.on[move]) return 0;
    return frame <= m.T[p].mv[move * MV_SIZE + MV_STARTUP] ? 1 : 0;
  },
  onArmor(m, p, fromTrait) {
    const S = m.S, o = pOff(p), t = m.tc[p];
    if (fromTrait) {
      if (S[o + P_TRAIT + PLATES] > 0) S[o + P_TRAIT + PLATES]--;
      emit(m, TRAIT, p, 2, S[o + P_TRAIT + PLATES], 0, 0, 0);
    } else if (S[o + P_MOVE] === t.brace && S[o + P_TRAIT + PLATES] < t.max) {
      S[o + P_TRAIT + PLATES]++;
      emit(m, TRAIT, p, 1, S[o + P_TRAIT + PLATES], 0, 0, 0);
    }
  },
  throwBonus(m, p) {
    const S = m.S, o = pOff(p), t = m.tc[p];
    const n = S[o + P_TRAIT + PLATES];
    if (n <= 0) return 0;
    S[o + P_TRAIT + PLATES] = 0;
    emit(m, TRAIT, p, 3, 0, n, 0, 0);
    return n * t.bonus;
  },
};
