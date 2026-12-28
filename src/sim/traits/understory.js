// League of Justice: Understory's trait "Spore beds". Owner: traits (numbers: combat, data/fighters/understory.json
// trait and docs/combat/traits.md section 7).
//
// Var `seeds` 0..max.seeds (starts 2) comes back 1 per params.seedEvery (300) frames. `beds` counts spore beds.
// T "Sow" (the sim checks and spends 1 seed): on the move's first active frame a spore bed takes root
//   rules.sowAhead (60) cm ahead (at least 20 cm inside the walls), rules.bedWidth (60) wide, flat on the floor.
//   It arms after params.armFrames (60) and lasts params.bedLife (900) from planting. At most rules.maxBeds (3):
//   a fourth replaces the oldest.
// Burst: an armed bed bursts when the opponent is grounded with their feet (x) over it: trait.hits.burst (low,
//   launches). It is used up whether it hits or is blocked; an airborne opponent passes over.
// 2T "Walk the roots" (the sim checks for 1 bed; the move's own invuln covers the sunk frames): she sinks on its
//   first active frame, and on the first recovery frame rises at the bed nearest the opponent, facing them; that bed
//   is used up; rules.emergeRecovery (10) frames of recovery follow. With no bed left she rises where she sank.
// Charm: a move in rules.charm.moves that hits (not on block) swaps the defender's left and right for
//   rules.charm.frames (60) frames, before motion reading (inputFilter), so guarding follows the swapped input.
//
// Trait vars (view.p[i].trait):
//   0 seeds  1 beds  2 seedT (frames to the next seed)  3 charmT (frames of charm left on the opponent)
//   4 sowStamp  5-7 bed A: x (units), life, armT (frames until armed)  8-10 bed B  11-13 bed C
//   14 sinkStamp  15 under (1 while she is under the moss)
// TRAIT events (a = code): 1 sown (b slot, c x cm)  2 armed (b slot)  3 bed gone (b slot, c 0 time 1 burst
//   2 walked 3 replaced)  4 burst (b slot, c 1 hit 2 blocked)  5 sinks  6 rises (b slot or -1, c x cm)
//   7 charmed (b frames)  8 charm ends
import { P_X, P_AIR, P_MOVE, P_MOVE_T, P_MOVE_F0, P_FACING, P_KO, P_TRAIT, G_HALFW, E_MOVE, pOff, eOff } from '../layout.js';
import { MV_SIZE, MV_STARTUP, MV_ACTIVE, MV_TOTAL } from '../../data/load.js';
import { traitApi } from '../sim.js';
import { B_LEFT, B_RIGHT, foe, abs, ival, cmval, moveId, inMove, wallX, trait } from './_util.js';

const SEEDS = 0, BEDS = 1, SEED_T = 2, CHARM_T = 3, SOW = 4, B0 = 5, BSIZE = 3, SINK = 14, UNDER = 15;
const BX = 0, LIFE = 1, ARM = 2;
export const VARS = ['seeds', 'beds', 'seedT', 'charmT', 'sowStamp', 'aX', 'aLife', 'aArm', 'bX', 'bLife', 'bArm',
  'cX', 'cLife', 'cArm', 'sinkStamp', 'under'];
export const EVENTS = ['', 'sown', 'armed', 'bedGone', 'burst', 'sinks', 'rises', 'charmed', 'charmEnds'];
const INSIDE = 2000;

const bOff = (p, k) => pOff(p) + P_TRAIT + B0 + k * BSIZE;

function useUp(m, p, k, why) {
  const S = m.S, b = bOff(p, k);
  if (S[b + LIFE] <= 0) return;
  S[b + LIFE] = 0; S[b + ARM] = 0;
  trait(m, p, 3, k, why, 0, 0);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {}, ch = r.charm || {};
    const charm = new Int32Array(T.n);
    for (const id of Array.isArray(ch.moves) ? ch.moves : []) { const i = moveId(T, id); if (i >= 0) charm[i] = 1; }
    m.tc[p] = {
      sow: moveId(T, 'T'), walk: moveId(T, '2T'), charm,
      seedEvery: Math.max(1, ival(pr, 'seedEvery', 300)), maxSeeds: ival(tr.max || {}, 'seeds', 3),
      arm: ival(pr, 'armFrames', 60), life: ival(pr, 'bedLife', 900),
      max: Math.max(1, Math.min(3, ival(r, 'maxBeds', 3))), ahead: cmval(r, 'sowAhead', 60),
      half: cmval(r, 'bedWidth', 60) >> 1, emerge: ival(r, 'emergeRecovery', 10),
      charmFrames: ival(ch, 'frames', 60), swap: ch.swapsLeftRight === false ? 0 : 1,
      burst: traitApi.hitIndex(m, p, 'burst'),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv;
    // seeds
    if (S[v + SEEDS] < t.maxSeeds) {
      if (++S[v + SEED_T] >= t.seedEvery) { S[v + SEED_T] = 0; S[v + SEEDS]++; }
    } else S[v + SEED_T] = 0;
    // charm on the opponent
    if (S[v + CHARM_T] > 0 && --S[v + CHARM_T] === 0) trait(m, p, 8, 0, 0, 0, 0);
    // beds age and arm
    for (let k = 0; k < t.max; k++) {
      const b = bOff(p, k);
      if (S[b + LIFE] <= 0) continue;
      if (S[b + ARM] > 0 && --S[b + ARM] === 0) trait(m, p, 2, k, 0, 0, 0);
      if (--S[b + LIFE] === 0) { S[b + ARM] = 0; trait(m, p, 3, k, 0, 0, 0); }
    }
    const mt = S[o + P_MOVE_T], stamp = S[o + P_MOVE_F0] + 1;
    // Sow: on T's first active frame
    if (inMove(m, p, t.sow) && mt === mv[t.sow * MV_SIZE + MV_STARTUP] + 1 && S[v + SOW] !== stamp) {
      S[v + SOW] = stamp;
      let k = -1, least = 0x7fffffff;
      for (let j = 0; j < t.max; j++) {
        const b = bOff(p, j);
        if (S[b + LIFE] <= 0) { k = j; break; }
        if (S[b + LIFE] < least) { least = S[b + LIFE]; k = j; }
      }
      useUp(m, p, k, 3);
      const lim = S[G_HALFW] - INSIDE;
      let x = S[o + P_X] + S[o + P_FACING] * t.ahead;
      if (x > lim) x = lim; else if (x < 0 - lim) x = 0 - lim;
      const b = bOff(p, k);
      S[b + BX] = x; S[b + LIFE] = t.life; S[b + ARM] = t.arm;
      trait(m, p, 1, k, (x / 100) | 0, 0, 0);
    }
    // Walk the roots: sink on the first active frame, rise on the first recovery frame
    if (inMove(m, p, t.walk)) {
      const io = t.walk * MV_SIZE, st = mv[io + MV_STARTUP], up = st + mv[io + MV_ACTIVE] + 1;
      if (mt === st + 1 && S[v + SINK] !== stamp) { S[v + SINK] = stamp; S[v + UNDER] = 1; trait(m, p, 5, 0, 0, 0, 0); }
      if (mt === up && S[v + UNDER]) {
        S[v + UNDER] = 0;
        const q = foe(p), xq = S[pOff(q) + P_X];
        let k = -1, best = 0x7fffffff;
        for (let j = 0; j < t.max; j++) {
          const b = bOff(p, j);
          if (S[b + LIFE] <= 0) continue;
          const d = abs(S[b + BX] - xq);
          if (d < best) { best = d; k = j; }
        }
        if (k >= 0) {
          let x = S[bOff(p, k) + BX];
          const w = wallX(m, p);
          if (x > w) x = w; else if (x < 0 - w) x = 0 - w;
          S[o + P_X] = x;
          useUp(m, p, k, 2);
        }
        if (xq !== S[o + P_X]) S[o + P_FACING] = xq > S[o + P_X] ? 1 : -1;
        // this is recovery frame 1 of the move's own; emergeRecovery can only shorten it (longer would replay active frames)
        if (t.emerge < mv[io + MV_TOTAL] - mt + 1) S[o + P_MOVE_T] = mv[io + MV_TOTAL] - t.emerge + 1;
        trait(m, p, 6, k, (S[o + P_X] / 100) | 0, 0, 0);
      }
    } else S[v + UNDER] = 0;
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const q = foe(p), oq = pOff(q);
    let n = 0;
    for (let k = 0; k < t.max; k++) {
      const b = bOff(p, k);
      if (S[b + LIFE] <= 0) continue;
      n++;
      if (S[b + ARM] > 0 || t.burst < 0 || S[oq + P_AIR] || S[oq + P_KO] || S[o + P_KO]) continue;
      const bx = S[b + BX];
      if (abs(S[oq + P_X] - bx) > t.half) continue;
      const res = traitApi.hit(m, p, q, t.burst, bx, 0);
      if (!res) continue;                       // nothing to burst on (invulnerable): it waits
      trait(m, p, 4, k, res, 0, 0);
      useUp(m, p, k, 1);
      n--;
    }
    S[v + BEDS] = n;
  },
  onHit(m, a, _d, h, ent) {
    const S = m.S, t = m.tc[a];
    const i = ent >= 0 ? S[eOff(ent) + E_MOVE] : (m.T[a].hitMove ? m.T[a].hitMove[h] : S[pOff(a) + P_MOVE]);
    if (i < 0 || !t.charm[i] || !t.swap) return;
    S[pOff(a) + P_TRAIT + CHARM_T] = t.charmFrames;
    trait(m, a, 7, t.charmFrames, 0, 0, 0);
  },
  inputFilter(m, self, p, bits) {
    if (p === self || m.S[pOff(self) + P_TRAIT + CHARM_T] <= 0) return bits;
    const lr = bits & (B_LEFT | B_RIGHT);
    if (lr === 0 || lr === (B_LEFT | B_RIGHT)) return bits;
    return (bits ^ (B_LEFT | B_RIGHT));
  },
};
