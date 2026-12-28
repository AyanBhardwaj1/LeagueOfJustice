// League of Justice: Drydock's trait "Drowned fire". Owner: traits (numbers: combat2, data/fighters/drydock.json
// trait block; rules._note is the spec).
//
// Var `fire` 0..max.fire (starts 1); `stokeT` frames toward the next fire while stoking.
// 2T "Stoke the chain" (hold): one fire per params.stokeFrames (40) active frames held, up to max.fire.
// Fire decays by 1 after params.decayFrames (300) with no fire gained; any gain restarts the timer.
// Gains: a landed command grab (63214, any version) or Ride the Gull ([4]6 L/M/H/LM) on hit: +1, once per move.
// Trail: a move tagged in rules.trailFrom ("chain") with fire >= 1 spends 1 fire and leaves one patch of green fire
//   (trait.hits.trail, 60 cm) on the floor: centred under the far end of its first hitbox, on that hit's first
//   frame; for [4]6 under her on its last active frame. It bites the opponent (grounded only) on touch and again
//   every rules.trailRehit (30) frames while they stand in it, for rules.trailLife (90). At most rules.maxTrails (3):
//   a fourth replaces the oldest.
// Tow: T's hook that hits pulls them in a straight line to params.towTo (70) cm in front of her over
//   params.towFrames (14) frames, ignoring pushback (still in hitstun); a wall stops the slide.
//
// Trait vars (view.p[i].trait):
//   0 fire  1 stokeT  2 decayT  3 trailStamp  4 towT (frames of tow left)  5 towTo (x, units)  6 gainStamp
//   7-9 trail A: x (units), life, cool (frames before it can bite again)  10-12 trail B  13-15 trail C
// TRAIT events (a = code): 1 fire (b new fire, c 1 stoke 2 gain -1 decay -2 spent)  2 trail laid (b slot, c x cm)
//   3 trail out (b slot)  4 trail bites (b slot, c 1 hit 2 blocked)  5 tow starts (b to x cm)  6 tow ends
import {
  P_X, P_AIR, P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_FACING, P_KO, P_THROW_MOVE, P_PUSH_TOTAL, P_TRAIT, G_HALFW,
  ST_THROWING, pOff,
} from '../layout.js';
import { MV_SIZE, MV_STARTUP, MV_ACTIVE, MV_HIT0, MV_NHIT, HT_SIZE, HT_AT, HT_BOX0 } from '../../data/load.js';
import { traitApi } from '../sim.js';
import { foe, ival, cmval, moveId, activeNow, wallX, trait, moveOfHit } from './_util.js';

const FIRE = 0, STOKE_T = 1, DECAY_T = 2, TRAIL = 3, TOW_T = 4, TOW_TO = 5, GAIN = 6, R0 = 7, RSIZE = 3;
const RX = 0, RLIFE = 1, RCOOL = 2;
export const VARS = ['fire', 'stokeT', 'decayT', 'trailStamp', 'towT', 'towTo', 'gainStamp', 'aX', 'aLife', 'aCool',
  'bX', 'bLife', 'bCool', 'cX', 'cLife', 'cCool'];
export const EVENTS = ['', 'fire', 'trailLaid', 'trailOut', 'trailBites', 'towStarts', 'towEnds'];
const INSIDE = 2000;

const rOff = (p, k) => pOff(p) + P_TRAIT + R0 + k * RSIZE;

function setFire(m, p, n, why) {
  const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
  if (n > t.maxFire) n = t.maxFire; else if (n < 0) n = 0;
  if (why > 0) S[v + DECAY_T] = 0;                 // any gain restarts the decay timer
  if (n === S[v + FIRE]) return;
  S[v + FIRE] = n;
  trait(m, p, 1, n, why, 0, 0);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {};
    const from = Array.isArray(r.trailFrom) ? r.trailFrom : ['chain'];
    // per move: the frame its patch goes down (0 none) and where (far end of the first hitbox, or -1: under her)
    const layAt = new Int32Array(T.n), layFar = new Int32Array(T.n), gain = new Int32Array(T.n);
    for (const mj of F.json.moves || []) {
      const i = moveId(T, mj.id);
      if (i < 0) continue;
      const io = i * MV_SIZE;
      if (/^\[4\]6/.test(mj.id)) gain[i] = 2;
      if (/^63214/.test(mj.id)) gain[i] = 1;
      if (!(mj.tags || []).some((g) => from.includes(g))) continue;
      if (/^\[4\]6/.test(mj.id)) { layAt[i] = T.mv[io + MV_STARTUP] + T.mv[io + MV_ACTIVE]; layFar[i] = -1; continue; }
      if (T.mv[io + MV_NHIT] > 0) {
        const ho = T.mv[io + MV_HIT0] * HT_SIZE;
        layAt[i] = T.hits[ho + HT_AT];
        layFar[i] = T.boxes[T.hits[ho + HT_BOX0] * 4 + 2];
      } else { layAt[i] = T.mv[io + MV_STARTUP] + 1; layFar[i] = -1; }
    }
    m.tc[p] = {
      hook: moveId(T, 'T'), stoke: moveId(T, '2T'), layAt, layFar, gain,
      maxFire: ival(tr.max || {}, 'fire', 3), stokeFrames: Math.max(1, ival(pr, 'stokeFrames', 40)),
      decay: Math.max(1, ival(pr, 'decayFrames', 300)), towTo: cmval(pr, 'towTo', 70), towFrames: Math.max(1, ival(pr, 'towFrames', 14)),
      life: ival(r, 'trailLife', 90), half: cmval(r, 'trailWidth', 60) >> 1, max: Math.max(1, Math.min(3, ival(r, 'maxTrails', 3))),
      rehit: Math.max(1, ival(r, 'trailRehit', 30)), height: 3000, trail: traitApi.hitIndex(m, p, 'trail'),
    };
    const hr = tr.hits && tr.hits.trail;
    const bx = hr && Array.isArray(hr.box) ? (Array.isArray(hr.box[0]) ? hr.box[0] : hr.box) : null;
    if (bx) m.tc[p].height = Math.round((bx[1] + bx[3]) * 100);
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    // decay
    if (S[v + FIRE] > 0) { if (++S[v + DECAY_T] >= t.decay) { S[v + DECAY_T] = 0; setFire(m, p, S[v + FIRE] - 1, -1); } }
    else S[v + DECAY_T] = 0;
    // stoke
    if (activeNow(m, p, t.stoke) && S[v + FIRE] < t.maxFire) {
      if (++S[v + STOKE_T] >= t.stokeFrames) { S[v + STOKE_T] = 0; setFire(m, p, S[v + FIRE] + 1, 1); }
    } else S[v + STOKE_T] = 0;
    // a landed command grab
    const stamp = S[o + P_MOVE_F0] + 1;
    if (S[o + P_STATE] === ST_THROWING && S[o + P_THROW_MOVE] >= 0 && t.gain[S[o + P_THROW_MOVE]] === 1 && S[v + GAIN] !== stamp) {
      S[v + GAIN] = stamp;
      setFire(m, p, S[v + FIRE] + 1, 2);
    }
    // trails age
    for (let k = 0; k < t.max; k++) {
      const r = rOff(p, k);
      if (S[r + RLIFE] <= 0) continue;
      if (S[r + RCOOL] > 0) S[r + RCOOL]--;
      if (--S[r + RLIFE] === 0) { S[r + RCOOL] = 0; trait(m, p, 3, k, 0, 0, 0); }
    }
    // lay a trail
    const i = S[o + P_MOVE];
    if (i >= 0 && t.layAt[i] > 0 && S[o + P_MOVE_T] === t.layAt[i] && S[v + TRAIL] !== stamp && S[v + FIRE] > 0 && !S[o + P_KO]) {
      S[v + TRAIL] = stamp;
      setFire(m, p, S[v + FIRE] - 1, -2);
      let k = -1, least = 0x7fffffff;
      for (let j = 0; j < t.max; j++) {
        const r = rOff(p, j);
        if (S[r + RLIFE] <= 0) { k = j; break; }
        if (S[r + RLIFE] < least) { least = S[r + RLIFE]; k = j; }
      }
      const r = rOff(p, k);
      if (S[r + RLIFE] > 0) trait(m, p, 3, k, 0, 0, 0);
      const lim = S[G_HALFW] - INSIDE;
      let x = t.layFar[i] < 0 ? S[o + P_X] : S[o + P_X] + S[o + P_FACING] * t.layFar[i];
      if (x > lim) x = lim; else if (x < 0 - lim) x = 0 - lim;
      S[r + RX] = x; S[r + RLIFE] = t.life; S[r + RCOOL] = 0;
      trait(m, p, 2, k, (x / 100) | 0, 0, 0);
    }
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const q = foe(p), oq = pOff(q);
    // tow
    if (S[v + TOW_T] > 0) {
      if (S[oq + P_KO]) { S[v + TOW_T] = 0; trait(m, p, 6, 0, 0, 0, 0); }
      else {
        const x = S[oq + P_X], w = wallX(m, q);
        let to = S[v + TOW_TO];
        if (to > w) to = w; else if (to < 0 - w) to = 0 - w;
        const n = S[v + TOW_T];
        S[oq + P_X] = x + (((to - x) / n) | 0);
        S[oq + P_PUSH_TOTAL] = 0;
        if (--S[v + TOW_T] === 0) { S[oq + P_X] = to; trait(m, p, 6, 0, 0, 0, 0); }
      }
    }
    // trails bite
    if (t.trail < 0 || S[o + P_KO] || S[oq + P_KO] || S[oq + P_AIR]) return;
    for (let k = 0; k < t.max; k++) {
      const r = rOff(p, k);
      if (S[r + RLIFE] <= 0 || S[r + RCOOL] > 0) continue;
      const cx = S[r + RX];
      if (!traitApi.touches(m, q, cx - t.half, 0, cx + t.half, t.height)) continue;
      const res = traitApi.hit(m, p, q, t.trail, cx, t.height >> 1);
      if (!res) continue;
      S[r + RCOOL] = t.rehit;
      trait(m, p, 4, k, res, 0, 0);
      if (S[oq + P_AIR]) break;
    }
  },
  onHit(m, a, d, h, ent) {
    const S = m.S, o = pOff(a), v = o + P_TRAIT, t = m.tc[a];
    const i = moveOfHit(m, a, h, ent);
    if (i < 0) return;
    if (ent >= 0 && i === t.hook) {
      S[v + TOW_T] = t.towFrames;
      S[v + TOW_TO] = S[o + P_X] + S[o + P_FACING] * t.towTo;
      S[pOff(d) + P_PUSH_TOTAL] = 0;
      trait(m, a, 5, (S[v + TOW_TO] / 100) | 0, 0, 0, 0);
      return;
    }
    const stamp = S[o + P_MOVE_F0] + 1;
    if (ent < 0 && t.gain[i] === 2 && S[v + GAIN] !== stamp) { S[v + GAIN] = stamp; setFire(m, a, S[v + FIRE] + 1, 2); }
  },
};
