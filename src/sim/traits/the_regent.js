// League of Justice: the Regent's trait "Decree". Owner: traits (spec: docs/combat/traits.md section 24; numbers:
// data/fighters/the_regent.json trait block). The sim lays the decree at each round start (the match option decrees,
// else a seeded random one, never last round's), applies its rule switches, writes the `decree` var (index + 1) and
// emits TRAIT a = index + 1. This trait does the rest:
//
// - Moons: 236x and 63214x need and spend one (data `requires`). Below the max (9) he gets +1 every
//   params.moonRegenFrames (240) real frames. T Gather, on its first active frame: +params.gatherMoons (3), TRAIT 9.
//   A super refills them to 9 as it starts (params.superRefillsMoons).
// - 2T A new rule: once per round (rules.amendPerRound) and only with rules.amendCost (2000) meter. On its first
//   active frame the trait spends the meter and the sim lays a new decree at once (not the current one).
//
// Trait vars (view.p[i].trait):
//   0 moons  1 decree (sim: 0 none, else index + 1)  2 amended (this round)  3 moonTimer  4 gatherStamp  5 amendStamp
// TRAIT events (a = code): 1..8 a decree laid (the sim; index + 1)  9 moon gathered (b moons now, c moons gained)
import { P_MOVE_T, P_MOVE_F0, P_METER, P_TRAIT, pOff } from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP } from '../../data/load.js';
import { KIND_SUPER } from '../events.js';
import { traitApi } from '../sim.js';
import { ival, moveId, inMove, trait } from './_util.js';

const MOONS = 0, AMENDED = 2, TIMER = 3, GATHER_ST = 4, AMEND_ST = 5;
export const VARS = ['moons', 'decree', 'amended', 'moonTimer', 'gatherStamp', 'amendStamp'];
export const EVENTS = ['', 'no_guard', 'not_yet', 'heavy_court', 'short_day', 'plain_speech', 'owed', 'above_it_all', 'remember', 'moonGathered'];

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {}, pr = tr.params || {}, ru = tr.rules || {};
    const max = tr.max && typeof tr.max.moons === 'number' ? tr.max.moons | 0 : 9;
    m.tc[p] = {
      gather: moveId(T, 'T'), amend: moveId(T, '2T'), max,
      regen: Math.max(1, ival(pr, 'moonRegenFrames', 240)), gatherMoons: ival(pr, 'gatherMoons', 3),
      refill: pr.superRefillsMoons !== false, cost: ival(ru, 'amendCost', 2000), perRound: ival(ru, 'amendPerRound', 1),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    S[v + TIMER] = 0;
    for (let k = 4; k < 16; k++) S[v + k] = 0;
  },
  // a new rule: once per round, with the meter
  canStart(m, p, i) {
    const t = m.tc[p];
    if (i !== t.amend || i < 0) return true;
    const S = m.S, o = pOff(p);
    return S[o + P_TRAIT + AMENDED] < t.perRound && S[o + P_METER] >= t.cost;
  },
  onMoveStart(m, p, move) {
    const S = m.S, t = m.tc[p];
    if (t.refill && move >= 0 && m.T[p].mv[move * MV_SIZE + MV_KIND] === KIND_SUPER) S[pOff(p) + P_TRAIT + MOONS] = t.max;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv, f0 = S[o + P_MOVE_F0] + 1;
    if (inMove(m, p, t.gather) && S[o + P_MOVE_T] === mv[t.gather * MV_SIZE + MV_STARTUP] + 1 && S[v + GATHER_ST] !== f0) {
      S[v + GATHER_ST] = f0;
      const before = S[v + MOONS];
      let n = before + t.gatherMoons;
      if (n > t.max) n = t.max;
      S[v + MOONS] = n;
      trait(m, p, 9, n, n - before, 0, 0);
    }
    if (inMove(m, p, t.amend) && S[o + P_MOVE_T] === mv[t.amend * MV_SIZE + MV_STARTUP] + 1 && S[v + AMEND_ST] !== f0) {
      S[v + AMEND_ST] = f0;
      if (S[v + AMENDED] < t.perRound && S[o + P_METER] >= t.cost) {
        S[o + P_METER] -= t.cost;
        S[v + AMENDED]++;
        traitApi.decree(m, p, -1);
      }
    }
  },
  afterPositions(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (S[v + MOONS] >= t.max) { S[v + TIMER] = 0; return; }
    if (++S[v + TIMER] >= t.regen) { S[v + TIMER] = 0; S[v + MOONS]++; }
  },
};
