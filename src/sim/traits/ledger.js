// League of Justice: Ledger's trait "The vault door". Owner: traits (numbers: combat2, data/fighters/ledger.json trait
// block; rules._note is the spec).
//
// Vars `shield` (1 in hand), `credit` 0..max.credit, `outT` frames the door has been out.
// The door's flight out is the throw's own projectile (the sim spends `shield`). When that ends (its course is run,
//   it hit, or params.maxOut (120) frames are up) the door turns and flies home here, as trait state (doorX/doorY in
//   the view; no entity), at params.returnSpeed (14) cm a frame toward his hand. On the way back it can hit once
//   (trait.hits.returnHit). It is caught when it reaches him (shield 1).
// A door destroyed on the way out (its hp gone), or touched on the way home by an enemy strike or shot of strength 3+,
//   drops and slides home along the floor (no hit).
// 2T "Call it home" (the sim checks shield 0): on its first active frame the door flies straight home from wherever it
//   is, hitting anything on the way (trait.hits.recallHit, once; from behind if they are between).
// The super 236236H recalls an out door first (caught at once); its own throw then counts as the door going out.
// The super's projectile: its last hit (hitsMax, the sixth) uses trait.hits.paidLast in place of its own hit record
//   (same numbers, hard knockdown), through the sim's projHit hook.
// Credit: +params.creditPerBlock (1) per hit he blocks. T "Settle up" (the sim checks and spends 1 credit): the shove is
//   T's own hit record (data). Guard cancel: T pressed in blockstun with credit >= 1 and the door in hand starts T on
//   the next frame (the next frame out of hit stop).
//
// Trait vars (view.p[i].trait):
//   0 shield  1 credit  2 outT  3 door (0 in hand, 1 out (projectile), 2 flying home, 3 dropped, sliding home,
//   4 called home)  4 doorEnt (entity + 1 while out)  5 doorX  6 doorY (units)  7 lastHp  8 used (1 return hit, 2 recall
//   hit landed)  9 guardCancel (1: start T next frame)  10 unused  11 recallStamp  12 doorMove (move index + 1)
//   13 prevT (T held last input frame)
// TRAIT events (a = code): 1 door out (b move index)  2 door turns home (b 2 home 3 dropped 4 called, c x cm)
//   3 door caught  4 door hits (b 1 hit 2 blocked, c 1 return 2 recall)  5 credit (b new credit)
//   6 guard cancel  7 paid in full: the super's last hit strikes with paidLast (b defender)
//   8 door back in hand (a throw stopped in its startup, before the door left his hand)
import {
  P_X, P_Y, P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_SPAWNED, P_KO, P_TRAIT, ST_ATTACK, ST_BLOCK, ST_BLOCK_CROUCH, N_ENTS, E_ACTIVE, E_KIND,
  E_OWNER, E_MOVE, E_X, E_Y, E_HP, E_DATA, E_HITS, E_HITMAX, pOff, eOff,
} from '../layout.js';
import { MV_SIZE, MV_STARTUP, MV_P_HIT, HT_SIZE, HT_STR } from '../../data/load.js';
import { traitApi } from '../sim.js';
import { B_T, foe, abs, ival, cmval, moveId, inMove, trait, liveHitStrength, entTouches } from './_util.js';

const SHIELD = 0, CREDIT = 1, OUT_T = 2, DOOR = 3, DOOR_E = 4, DX = 5, DY = 6, LAST_HP = 7, USED = 8, GC = 9,
  RECALL = 11, DOOR_MV = 12, PREV_T = 13;
const IN_HAND = 0, OUT = 1, HOME = 2, DROPPED = 3, CALLED = 4;
export const VARS = ['shield', 'credit', 'outT', 'door', 'doorEnt', 'doorX', 'doorY', 'lastHp', 'used', 'guardCancel',
  'unused', 'recallStamp', 'doorMove', 'prevT'];
export const EVENTS = ['', 'doorOut', 'doorTurns', 'doorCaught', 'doorHits', 'credit', 'guardCancel', 'paidInFull', 'doorBack'];
const DOOR_HALF = 3400, CATCH = 3000;

function isqrt(n) {
  if (n <= 0) return 0;
  let x = n, y = Math.floor((x + 1) / 2);
  while (y < x) { x = y; y = Math.floor((x + Math.floor(n / x)) / 2); }
  return x;
}
function turnHome(m, p, how) {
  const S = m.S, v = pOff(p) + P_TRAIT;
  const e = S[v + DOOR_E] - 1;
  if (e >= 0 && S[v + DOOR] === OUT) {
    const eo = eOff(e);
    if (S[eo + E_ACTIVE] && S[eo + E_OWNER] === p && S[eo + E_MOVE] === S[v + DOOR_MV] - 1) S[eo + E_ACTIVE] = 0;
  }
  S[v + DOOR_E] = 0; S[v + DOOR] = how;
  if (how === DROPPED) S[v + DY] = 0;
  trait(m, p, 2, how, (S[v + DX] / 100) | 0, 0, 0);
}
function caught(m, p) {
  const S = m.S, v = pOff(p) + P_TRAIT;
  S[v + DOOR] = IN_HAND; S[v + DOOR_E] = 0; S[v + SHIELD] = 1; S[v + OUT_T] = 0; S[v + USED] = 0; S[v + DOOR_MV] = 0;
  trait(m, p, 3, 0, 0, 0, 0);
}
// strength of the enemy strike or shot touching the door box (-1 none)
function threat(m, p, x0, y0, x1, y1) {
  const S = m.S;
  let best = liveHitStrength(m, foe(p), x0, y0, x1, y1);
  for (let e = 0; e < N_ENTS; e++) {
    const eo = eOff(e);
    if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 1 || (S[eo + E_OWNER] & 1) === (p & 1)) continue;
    if (!entTouches(m, e, x0, y0, x1, y1)) continue;
    const D = m.T[S[eo + E_DATA]], h = D.mv[S[eo + E_MOVE] * MV_SIZE + MV_P_HIT];
    const s = h >= 0 ? D.hits[h * HT_SIZE + HT_STR] : 0;
    if (s > best) best = s;
  }
  return best;
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {};
    const throwMv = new Int32Array(T.n);
    const prefixes = Array.isArray(r.shieldMoves) ? r.shieldMoves : ['236', '214', 'j.236', '22'];
    for (const mj of F.json.moves || []) {
      const i = moveId(T, mj.id);
      if (i < 0 || !mj.projectile) continue;
      if (prefixes.some((pf) => mj.id.startsWith(pf) && /^[LMH]+$/.test(mj.id.slice(pf.length)))) throwMv[i] = 1;
    }
    const sup = moveId(T, '236236H');
    if (sup >= 0) throwMv[sup] = 2;
    m.tc[p] = {
      throwMv, sup, shove: moveId(T, 'T'), recall: moveId(T, '2T'),
      speed: cmval(pr, 'returnSpeed', 14), maxOut: ival(pr, 'maxOut', 120), perBlock: ival(pr, 'creditPerBlock', 1),
      maxCredit: ival(tr.max || {}, 'credit', 3), handY: cmval(pr, 'returnHeight', 110),
      returnHit: traitApi.hitIndex(m, p, 'returnHit'), recallHit: traitApi.hitIndex(m, p, 'recallHit'),
      paidLast: traitApi.hitIndex(m, p, 'paidLast'),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    S[v + SHIELD] = 1;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  onMoveStart(m, p, i) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (i === t.sup && S[v + DOOR] !== IN_HAND) { turnHome(m, p, HOME); caught(m, p); }
  },
  onProjectile(m, p, ent) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p], eo = eOff(ent), i = S[eo + E_MOVE];
    if (i < 0 || !t.throwMv[i]) return;
    S[v + SHIELD] = 0; S[v + DOOR] = OUT; S[v + DOOR_E] = ent + 1; S[v + DOOR_MV] = i + 1; S[v + OUT_T] = 0; S[v + USED] = 0;
    S[v + DX] = S[eo + E_X]; S[v + DY] = S[eo + E_Y]; S[v + LAST_HP] = S[eo + E_HP];
    trait(m, p, 1, i, 0, 0, 0);
  },
  // the super's last hit: paidLast in place of the projectile's own hit record
  projHit(m, a, d, h, ent) {
    const S = m.S, t = m.tc[a], eo = eOff(ent);
    if (t.paidLast < 0 || S[eo + E_MOVE] !== t.sup || S[eo + E_HITS] !== S[eo + E_HITMAX] - 1) return h;
    trait(m, a, 7, d, 0, 0, 0);
    return t.paidLast;
  },
  onBlocked(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (S[v + CREDIT] >= t.maxCredit) return;
    S[v + CREDIT] += t.perBlock;
    if (S[v + CREDIT] > t.maxCredit) S[v + CREDIT] = t.maxCredit;
    trait(m, p, 5, S[v + CREDIT], 0, 0, 0);
  },
  inputFilter(m, self, p, bits) {
    if (p !== self) return bits;
    const S = m.S, o = pOff(self), v = o + P_TRAIT;
    const tNow = bits & B_T ? 1 : 0;
    if (tNow && !S[v + PREV_T] && (S[o + P_STATE] === ST_BLOCK || S[o + P_STATE] === ST_BLOCK_CROUCH) &&
      S[v + CREDIT] >= 1 && S[v + SHIELD]) S[v + GC] = 1;
    S[v + PREV_T] = tNow;
    return bits;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv;
    // a throw stopped before the door left his hand (hit in its startup) gives the door back
    if (S[v + DOOR] === IN_HAND && S[v + SHIELD] === 0) {
      const i = S[o + P_STATE] === ST_ATTACK ? S[o + P_MOVE] : -1;
      if (!(i >= 0 && t.throwMv[i] === 1 && !S[o + P_SPAWNED])) { S[v + SHIELD] = 1; trait(m, p, 8, 0, 0, 0, 0); }
    }
    // guard cancel: T pressed in blockstun (seen in inputFilter, which also runs during hit stop) comes out now
    if (S[v + GC]) {
      S[v + GC] = 0;
      if (t.shove >= 0 && S[v + CREDIT] >= 1 && S[v + SHIELD] && !S[o + P_KO] &&
        (S[o + P_STATE] === ST_BLOCK || S[o + P_STATE] === ST_BLOCK_CROUCH)) { traitApi.startMove(m, p, t.shove, 1); trait(m, p, 6, 0, 0, 0, 0); }
    }
    const mt = S[o + P_MOVE_T], stamp = S[o + P_MOVE_F0] + 1;
    // Call it home
    if (inMove(m, p, t.recall) && mt === mv[t.recall * MV_SIZE + MV_STARTUP] + 1 && S[v + RECALL] !== stamp) {
      S[v + RECALL] = stamp;
      if (S[v + DOOR] !== IN_HAND) { turnHome(m, p, CALLED); S[v + USED] &= ~2; }
    }
    if (S[v + DOOR] !== IN_HAND && S[v + OUT_T] < t.maxOut) S[v + OUT_T]++;
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const door = S[v + DOOR];
    if (door === IN_HAND) return;
    if (door === OUT) {
      const e = S[v + DOOR_E] - 1, eo = eOff(e);
      const mine = e >= 0 && S[eo + E_ACTIVE] && S[eo + E_KIND] === 1 && S[eo + E_OWNER] === p && S[eo + E_MOVE] === S[v + DOOR_MV] - 1;
      if (mine) {
        S[v + DX] = S[eo + E_X]; S[v + DY] = S[eo + E_Y]; S[v + LAST_HP] = S[eo + E_HP];
        if (S[v + OUT_T] >= t.maxOut) turnHome(m, p, HOME);
        return;
      }
      // its flight is over: run its course or hit (home), or destroyed (dropped)
      turnHome(m, p, S[v + LAST_HP] > 0 && !(e >= 0 && !S[eo + E_ACTIVE] && S[eo + E_HP] <= 0) ? HOME : DROPPED);
    }
    // flying home (or sliding along the floor)
    const st = S[v + DOOR];
    const tx = S[o + P_X], ty = st === DROPPED ? 0 : S[o + P_Y] + t.handY;
    const dx = tx - S[v + DX], dy = ty - S[v + DY], d = isqrt(dx * dx + dy * dy);
    if (d <= t.speed || (abs(dx) < CATCH && abs(dy) < CATCH * 2)) { caught(m, p); return; }
    S[v + DX] += Math.trunc((dx * t.speed) / d); S[v + DY] += Math.trunc((dy * t.speed) / d);
    if (S[v + DY] < 0) S[v + DY] = 0;
    if (st === DROPPED) return;
    const x0 = S[v + DX] - DOOR_HALF, y0 = S[v + DY] - DOOR_HALF, x1 = S[v + DX] + DOOR_HALF, y1 = S[v + DY] + DOOR_HALF;
    // knocked out of the air on the way home
    if (st === HOME && threat(m, p, x0, y0, x1, y1) >= 3) { turnHome(m, p, DROPPED); return; }
    const bit = st === CALLED ? 2 : 1, h = st === CALLED ? t.recallHit : t.returnHit;
    const q = foe(p);
    if (h < 0 || (S[v + USED] & bit) || S[pOff(q) + P_KO] || !traitApi.touches(m, q, x0, y0, x1, y1)) return;
    const res = traitApi.hit(m, p, q, h, S[v + DX], S[v + DY]);   // pushed away from the door: from behind if between
    if (res) { S[v + USED] |= bit; trait(m, p, 4, res, bit, 0, 0); }
  },
};
