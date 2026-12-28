// League of Justice: Meridian's trait "Undertow". Owner: sim (numbers: combat, data/fighters/meridian.json + docs/combat.md).
// Vars (fighter trait.vars): tide 0..1000 (start 1000), ebbBoost (frames left of the Ebb speed boost).
// Hold T (move "T", hold: true): while held and tide > 0, tide drains 10/frame; the opponent within 520 cm is drawn
// toward her 1.6 cm/frame (0.8 if blocking or airborne); enemy projectiles heading to her go 30% faster and bend
// 0.5 cm/frame toward her chest. Not pulling: tide +5/frame. 2T "Ebb" (data: 60 cm push) arms a 120-frame boost:
// her next projectile flies 50% faster.
import {
  P_TRAIT, P_MOVE, P_MOVE_T, P_X, P_Y, P_AIR, P_STATE, P_BLOCKSTUN, P_GUARDING, P_KO, pOff,
  ST_ATTACK, N_ENTS, eOff, G_AREA, E_ACTIVE, E_OWNER, E_X, E_Y, E_VX, E_VY, E_KIND,
} from '../layout.js';
import { MV_SIZE, MV_STARTUP, MV_ACTIVE } from '../../data/load.js';
import { emit } from '../emit.js';
import { TRAIT } from '../events.js';

const TIDE = 0, BOOST = 1;
const DRAIN = 10, REGEN = 5, MAXT = 1000;
const PULL = 160, PULL_SLOW = 80;       // units per frame (1.6 / 0.8 cm)
const RANGE = 52000;                    // 520 cm
const PROJ_PCT = 30, BEND = 50, CHEST = 12000;
const BOOST_FRAMES = 120, BOOST_PCT = 150;

function params(m, p) {
  const t = m.tc[p];
  return t;
}

export default {
  setup(m, p, F, T) {
    const tr = (F.json.trait || {});
    const pr = tr.params || {};
    m.tc[p] = {
      pull: T.idIndex.T !== undefined ? T.idIndex.T : -1,
      ebb: T.idIndex['2T'] !== undefined ? T.idIndex['2T'] : -1,
      drain: pr.drain || DRAIN, regen: pr.regen || REGEN,
      max: (tr.max && tr.max.tide) || MAXT,
      // tidal areas (stage pull kind tide|current, strength s) make her pull (100 + 10*s)% as strong
      pullPct: Int32Array.from(m.stage.areas.map((a) => (a.pullKind === 'tide' || a.pullKind === 'current') ? 100 + 10 * a.pullStrength : 100)),
    };
  },
  init(m, p) {
    const S = m.S, o = pOff(p);
    S[o + P_TRAIT + BOOST] = 0;
  },
  onMoveStart(m, p, move) {
    const t = params(m, p);
    if (move === t.ebb) {
      const S = m.S, o = pOff(p);
      S[o + P_TRAIT + BOOST] = BOOST_FRAMES;
      emit(m, TRAIT, p, 3, S[o + P_TRAIT + TIDE], 0, 0, 0);
    }
  },
  onProjectile(m, p, ent) {
    const S = m.S, o = pOff(p);
    if (S[o + P_TRAIT + BOOST] > 0) {
      const e = eOff(ent);
      S[e + E_VX] = (S[e + E_VX] * BOOST_PCT / 100) | 0;
      S[o + P_TRAIT + BOOST] = 0;
    }
  },
  update(m, p) {
    const S = m.S, o = pOff(p), q = pOff((p & 1) ^ 1);
    const t = params(m, p);
    if (S[o + P_TRAIT + BOOST] > 0) S[o + P_TRAIT + BOOST]--;
    let pulling = false;
    if (S[o + P_STATE] === ST_ATTACK && S[o + P_MOVE] === t.pull && t.pull >= 0) {
      const mv = m.T[p].mv, mo = t.pull * MV_SIZE;
      const f = S[o + P_MOVE_T], st = mv[mo + MV_STARTUP];
      if (f > st && f <= st + mv[mo + MV_ACTIVE] && S[o + P_TRAIT + TIDE] > 0) pulling = true;
    }
    if (pulling) {
      S[o + P_TRAIT + TIDE] -= t.drain;
      if (S[o + P_TRAIT + TIDE] <= 0) { S[o + P_TRAIT + TIDE] = 0; m.forceRecovery[p] = 1; }
      // draw the opponent in
      if (!S[q + P_KO]) {
        const dx = S[o + P_X] - S[q + P_X];
        const adx = dx < 0 ? -dx : dx;
        if (adx <= RANGE && adx > 0) {
          const slow = S[q + P_AIR] || S[q + P_BLOCKSTUN] > 0 || S[q + P_GUARDING] > 0;
          let v = (((slow ? PULL_SLOW : PULL) * t.pullPct[S[G_AREA]]) / 100) | 0;
          if (v > adx) v = adx;
          S[q + P_X] += dx > 0 ? v : -v;
        }
      }
      // bend enemy projectiles toward her
      for (let i = 0; i < N_ENTS; i++) {
        const e = eOff(i);
        if (!S[e + E_ACTIVE] || S[e + E_OWNER] === p || S[e + E_KIND] !== 1) continue;
        const toward = (S[o + P_X] - S[e + E_X]) * S[e + E_VX] > 0;
        if (!toward) continue;
        S[e + E_X] += (S[e + E_VX] * PROJ_PCT / 100) | 0;
        const cy = S[o + P_Y] + CHEST;
        if (S[e + E_Y] < cy - BEND) S[e + E_Y] += BEND; else if (S[e + E_Y] > cy + BEND) S[e + E_Y] -= BEND;
        if (S[e + E_VY] !== 0) S[e + E_VY] = S[e + E_VY];
      }
    } else if (S[o + P_TRAIT + TIDE] < t.max) {
      S[o + P_TRAIT + TIDE] += t.regen;
      if (S[o + P_TRAIT + TIDE] > t.max) S[o + P_TRAIT + TIDE] = t.max;
    }
  },
};
