// League of Justice: Paper Tiger's trait "Decoy". Owner: traits (numbers: combat, data/fighters/paper_tiger.json
// trait and docs/combat/traits.md section 8).
//
// Var `props` 0..max.props (starts 1) comes back 1 per params.propEvery (360) frames. `decoy` is 1 while one is out.
// T "Send in a decoy" (the sim checks and spends 1 prop; not while a decoy is out): on the move's first active frame
//   a paper decoy unfolds params.stepOut (40) cm ahead (at least 20 cm inside the walls). It has no hurtbox and
//   lasts params.decoyLife (240) frames.
// The copy: her next move whose kind is in rules.copies starts while the decoy is out; params.copyDelay (10) frames
//   later the decoy plays it (traitApi.ghost: its strike hits, at params.copyPercent (30) %) from its spot, facing the
//   opponent, at her height when she started it. When the copy is over the decoy crumples. The decoy does not time
//   out while a copy is pending or playing.
// 2T "Switcheroo" (the sim checks decoy 1): on the move's first active frame she and the decoy trade places, she
//   faces the opponent, and the decoy crumples.
// Feints (T on a move's feint frames) and the Dud popper (236T, projectile.fake) are the sim's: data feint / fake.
//
// Trait vars (view.p[i].trait):
//   0 props  1 decoy  2 propT (frames to the next prop)  3 decoyX (units)  4 decoyLife  5 decoyFacing
//   6 sendStamp  7 copyMove (move index + 1 pending or playing, 0 none)  8 copyT (frames to the copy)  9 copyY
//   10 ghost (entity + 1 while the copy plays)  11 swapStamp  12 copied (1 once this decoy has taken its move)
// TRAIT events (a = code): 1 decoy out (b x cm)  2 crumples (b 0 time 1 after the copy 2 switcheroo)
//   3 copy taken (b move index)  4 copy plays (b move index, c entity)  5 switcheroo (b her new x cm, c old x cm)
import {
  P_X, P_Y, P_MOVE_T, P_MOVE_F0, P_FACING, P_TRAIT, G_HALFW, E_ACTIVE, E_KIND, E_OWNER, E_MOVE, pOff, eOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP } from '../../data/load.js';
import { KIND_NAMES } from '../events.js';
import { traitApi } from '../sim.js';
import { foe, ival, cmval, moveId, inMove, wallX, trait } from './_util.js';

const PROPS = 0, DECOY = 1, PROP_T = 2, DX = 3, DLIFE = 4, DFACE = 5, SEND = 6, COPY = 7, COPY_T = 8, COPY_Y = 9,
  GHOST = 10, SWAP = 11, COPIED = 12;
export const VARS = ['props', 'decoy', 'propT', 'decoyX', 'decoyLife', 'decoyFacing', 'sendStamp', 'copyMove', 'copyT',
  'copyY', 'ghost', 'swapStamp', 'copied'];
export const EVENTS = ['', 'decoyOut', 'crumples', 'copyTaken', 'copyPlays', 'switcheroo'];
const INSIDE = 2000;

function crumple(m, p, why) {
  const S = m.S, v = pOff(p) + P_TRAIT;
  if (!S[v + DECOY]) return;
  S[v + DECOY] = 0; S[v + DLIFE] = 0; S[v + COPY] = 0; S[v + COPY_T] = 0; S[v + GHOST] = 0; S[v + COPIED] = 0;
  trait(m, p, 2, why, 0, 0, 0);
}
function faceFoe(m, p, x) {
  const xq = m.S[pOff(foe(p)) + P_X];
  return xq === x ? m.S[pOff(p) + P_FACING] : (xq > x ? 1 : -1);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {};
    let kinds = 0;
    for (const k of Array.isArray(r.copies) ? r.copies : ['normal', 'command', 'special', 'air']) {
      const i = KIND_NAMES.indexOf(k);
      if (i >= 0) kinds |= 1 << i;
    }
    m.tc[p] = {
      send: moveId(T, 'T'), swap: moveId(T, '2T'), kinds,
      propEvery: Math.max(1, ival(pr, 'propEvery', 360)), maxProps: ival(tr.max || {}, 'props', 2),
      delay: Math.max(1, ival(pr, 'copyDelay', 10)), pct: ival(pr, 'copyPercent', 30),
      life: ival(pr, 'decoyLife', 240), ahead: cmval(pr, 'stepOut', 40),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  canStart(m, p, i) {
    return !(i === m.tc[p].send && m.S[pOff(p) + P_TRAIT + DECOY]);
  },
  onMoveStart(m, p, i) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (!S[v + DECOY] || S[v + COPIED] || i < 0) return;
    if (!((t.kinds >>> m.T[p].mv[i * MV_SIZE + MV_KIND]) & 1)) return;
    S[v + COPIED] = 1; S[v + COPY] = i + 1; S[v + COPY_T] = t.delay + 1; S[v + COPY_Y] = S[o + P_Y];   // this frame's update takes one off
    trait(m, p, 3, i, 0, 0, 0);
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv;
    // props
    if (S[v + PROPS] < t.maxProps) {
      if (++S[v + PROP_T] >= t.propEvery) { S[v + PROP_T] = 0; S[v + PROPS]++; }
    } else S[v + PROP_T] = 0;
    const mt = S[o + P_MOVE_T], stamp = S[o + P_MOVE_F0] + 1;
    // send in a decoy
    if (inMove(m, p, t.send) && mt === mv[t.send * MV_SIZE + MV_STARTUP] + 1 && S[v + SEND] !== stamp) {
      S[v + SEND] = stamp;
      const lim = S[G_HALFW] - INSIDE;
      let x = S[o + P_X] + S[o + P_FACING] * t.ahead;
      if (x > lim) x = lim; else if (x < 0 - lim) x = 0 - lim;
      S[v + DECOY] = 1; S[v + DX] = x; S[v + DLIFE] = t.life + 1; S[v + DFACE] = S[o + P_FACING];   // as above
      S[v + COPY] = 0; S[v + COPY_T] = 0; S[v + GHOST] = 0; S[v + COPIED] = 0;
      trait(m, p, 1, (x / 100) | 0, 0, 0, 0);
    }
    // switcheroo
    if (S[v + DECOY] && inMove(m, p, t.swap) && mt === mv[t.swap * MV_SIZE + MV_STARTUP] + 1 && S[v + SWAP] !== stamp) {
      S[v + SWAP] = stamp;
      const old = S[o + P_X], w = wallX(m, p);
      let x = S[v + DX];
      if (x > w) x = w; else if (x < 0 - w) x = 0 - w;
      S[o + P_X] = x;
      S[o + P_FACING] = faceFoe(m, p, x);
      trait(m, p, 5, (x / 100) | 0, (old / 100) | 0, 0, 0);
      crumple(m, p, 2);
    }
    if (!S[v + DECOY]) return;
    S[v + DFACE] = faceFoe(m, p, S[v + DX]);
    // the copy
    if (S[v + COPY_T] > 0 && --S[v + COPY_T] === 0) {
      const i = S[v + COPY] - 1;
      const e = traitApi.ghost(m, p, i, S[v + DX], S[v + COPY_Y], S[v + DFACE], t.pct);
      S[v + GHOST] = e + 1;
      trait(m, p, 4, i, e, 0, 0);
      if (e < 0) { crumple(m, p, 1); return; }
    }
    if (S[v + GHOST] > 0) {
      const eo = eOff(S[v + GHOST] - 1);
      if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 3 || S[eo + E_OWNER] !== p || S[eo + E_MOVE] !== S[v + COPY] - 1) crumple(m, p, 1);
      return;
    }
    if (S[v + COPY_T] > 0) return;
    if (--S[v + DLIFE] <= 0) crumple(m, p, 0);
  },
};
