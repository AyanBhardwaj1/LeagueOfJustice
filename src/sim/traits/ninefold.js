// League of Justice: Ninefold's trait "Mind echo". Owner: traits (numbers: combat2, data/fighters/ninefold.json trait
// and the T / 2T move notes).
//
// Vars `echo` (1 while it stands) and `echoT` (frames it has left).
// T "Leave an echo": on the move's first active frame a see-through echo of him stays where he stands, facing the
//   opponent, for params.echoLife (300) frames. T while one stands moves it (fresh life). It has no hurtbox.
//   After an echo ends, T can't start again for params.cooldown (60) frames.
// The copy: each move of a kind in rules.copies (special, oath; never supers) he starts while it stands is repeated
//   by the echo params.delay (36) frames later from its spot and facing (traitApi.ghost: hits and projectiles at
//   params.copyPercent (50) %). Two copies can wait at once; they are dropped when the echo ends.
// 2T "Catch up" (the sim checks and spends echo): on the move's first active frame he takes the echo's place,
//   facing the opponent, and the echo ends.
//
// Trait vars (view.p[i].trait):
//   0 echo  1 echoT  2 echoX  3 echoY (units)  4 echoFacing  5 placeStamp  6 cooldownT  7-8 copy A: move + 1, frames
//   9-10 copy B: move + 1, frames  11 swapPending (1 from Catch up's start until it lands)  12 swapStamp
// TRAIT events (a = code): 1 echo placed (b x cm, c 1 if it moved)  2 echo ends (b 0 time 1 catch up)
//   3 copy queued (b move index)  4 copy plays (b move index, c entity)  5 catch up (b new x cm, c old x cm)
import { P_X, P_Y, P_MOVE_T, P_MOVE_F0, P_FACING, P_TRAIT, pOff } from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP } from '../../data/load.js';
import { KIND_NAMES, KIND_SUPER } from '../events.js';
import { traitApi } from '../sim.js';
import { foe, ival, moveId, inMove, wallX, trait } from './_util.js';

const ECHO = 0, ECHO_T = 1, EX = 2, EY = 3, EFACE = 4, PLACE = 5, COOL = 6, Q0 = 7, NQ = 2, SWAP_P = 11, SWAP = 12;
export const VARS = ['echo', 'echoT', 'echoX', 'echoY', 'echoFacing', 'placeStamp', 'cooldownT', 'copyA', 'copyAT',
  'copyB', 'copyBT', 'swapPending', 'swapStamp'];
export const EVENTS = ['', 'echoPlaced', 'echoEnds', 'copyQueued', 'copyPlays', 'catchUp'];

function endEcho(m, p, why) {
  const S = m.S, v = pOff(p) + P_TRAIT;
  for (let k = 0; k < NQ; k++) { S[v + Q0 + 2 * k] = 0; S[v + Q0 + 2 * k + 1] = 0; }
  if (S[v + ECHO_T] <= 0 && !S[v + ECHO]) return;
  S[v + ECHO] = 0; S[v + ECHO_T] = 0; S[v + COOL] = m.tc[p].cooldown;
  trait(m, p, 2, why, 0, 0, 0);
}
function faceFoe(m, p, x, f) {
  const xq = m.S[pOff(foe(p)) + P_X];
  return xq === x ? f : (xq > x ? 1 : -1);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {};
    let kinds = 0;
    for (const k of Array.isArray(r.copies) ? r.copies : ['special', 'oath']) {
      const i = KIND_NAMES.indexOf(k);
      if (i >= 0) kinds |= 1 << i;
    }
    if (r.notSupers !== false) kinds &= ~(1 << KIND_SUPER);
    m.tc[p] = {
      leave: moveId(T, 'T'), catchUp: moveId(T, '2T'), kinds,
      life: ival(pr, 'echoLife', 300), delay: Math.max(1, ival(pr, 'delay', 36)), pct: ival(pr, 'copyPercent', 50),
      cooldown: ival(pr, 'cooldown', 60),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
  },
  canStart(m, p, i) {
    return !(i === m.tc[p].leave && m.S[pOff(p) + P_TRAIT + COOL] > 0);
  },
  onMoveStart(m, p, i) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (i === t.catchUp) { S[v + SWAP_P] = 1; return; }
    if (!S[v + ECHO] || i < 0 || !((t.kinds >>> m.T[p].mv[i * MV_SIZE + MV_KIND]) & 1)) return;
    for (let k = 0; k < NQ; k++) {
      const q = v + Q0 + 2 * k;
      if (S[q]) continue;
      S[q] = i + 1; S[q + 1] = t.delay + 1;       // this frame's update takes one off
      trait(m, p, 3, i, 0, 0, 0);
      return;
    }
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv;
    if (S[v + COOL] > 0) S[v + COOL]--;
    const mt = S[o + P_MOVE_T], stamp = S[o + P_MOVE_F0] + 1;
    // Catch up: the sim spent `echo` when the move started; its spot is still in echoX
    if (S[v + SWAP_P] && !inMove(m, p, t.catchUp)) S[v + SWAP_P] = 0;
    if (S[v + SWAP_P] && mt === mv[t.catchUp * MV_SIZE + MV_STARTUP] + 1 && S[v + SWAP] !== stamp) {
      S[v + SWAP] = stamp; S[v + SWAP_P] = 0;
      const old = S[o + P_X], w = wallX(m, p);
      let x = S[v + EX];
      if (x > w) x = w; else if (x < 0 - w) x = 0 - w;
      S[o + P_X] = x;
      S[o + P_FACING] = faceFoe(m, p, x, S[o + P_FACING]);
      trait(m, p, 5, (x / 100) | 0, (old / 100) | 0, 0, 0);
      S[v + ECHO] = 1;                              // so endEcho reports it
      endEcho(m, p, 1);
      return;
    }
    if (!S[v + ECHO] && S[v + ECHO_T] > 0 && !S[v + SWAP_P]) endEcho(m, p, 1);
    // leave (or move) the echo
    if (inMove(m, p, t.leave) && mt === mv[t.leave * MV_SIZE + MV_STARTUP] + 1 && S[v + PLACE] !== stamp) {
      S[v + PLACE] = stamp;
      const moved = S[v + ECHO];
      S[v + ECHO] = 1; S[v + ECHO_T] = t.life + 1; S[v + EX] = S[o + P_X]; S[v + EY] = S[o + P_Y];
      S[v + EFACE] = faceFoe(m, p, S[o + P_X], S[o + P_FACING]);
      trait(m, p, 1, (S[o + P_X] / 100) | 0, moved, 0, 0);
    }
    if (!S[v + ECHO]) return;
    S[v + EFACE] = faceFoe(m, p, S[v + EX], S[v + EFACE]);
    for (let k = 0; k < NQ; k++) {
      const q = v + Q0 + 2 * k;
      if (!S[q] || --S[q + 1] > 0) continue;
      const i = S[q] - 1;
      S[q] = 0; S[q + 1] = 0;
      const e = traitApi.ghost(m, p, i, S[v + EX], S[v + EY], S[v + EFACE], t.pct);
      trait(m, p, 4, i, e, 0, 0);
    }
    if (--S[v + ECHO_T] <= 0) endEcho(m, p, 0);
  },
};
