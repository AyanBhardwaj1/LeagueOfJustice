// League of Justice: Velvet Hammer's trait "The storm and the tide". Owner: traits (numbers: combat2,
// data/fighters/velvet_hammer.json trait block; rules._note is the spec).
//
// Vars `maul` (1 in hand), `storm` 0..max.storm, `outT` frames the maul has been out.
// The maul: 236 L/M/H/Oath need it in hand and spend it (data requires). Its flight out is the throw's own projectile.
//   When that ends (its course is run, it hit, or params.maxOut (150) frames are up) it turns and flies home here, as
//   trait state (maulX/maulY in the view; no entity), at params.returnSpeed (13) cm a frame toward her hand. On the
//   way back it can hit once (trait.hits.returnHit). She catches it when it reaches her (maul 1).
//   A throw stopped before the maul leaves her hand (she is hit in its startup) gives the maul back.
// A maul touched by an enemy strike or shot of strength 3+ (out or on its way home), or destroyed in flight, drops
//   and slides home along the floor (no hit).
// T "Back to me" (the data needs maul 0): on its first active frame the maul flies straight home from wherever it is,
//   hitting anything on the way (trait.hits.recallHit, once; from behind if they are between).
// 236236H recalls an out maul first (caught at once).
// While the maul is out the .f fist twins answer those buttons and the maul moves are gone: data requires, no code.
// Storm: T.c "Storm charge" (hold, maul in hand) adds 1 storm per params.stormFrames (30) frames held (active frames),
//   up to max.storm (3). Her next special or oath spends it all when it starts. On that move's first hit or block (its
//   body or its projectile) the bolts start: one trait.hits.stormBolt per storm, falling at the opponent's x, the first
//   on her first frame out of hit stop after that contact, then every rules.boltEvery (6) frames. If the special makes
//   no contact the storm is gone all the same.
//
// Trait vars (view.p[i].trait):
//   0 maul  1 storm  2 outT  3 flight (0 in hand, 1 out (projectile), 2 flying home, 3 dropped, sliding home,
//   4 called home)  4 maulEnt (entity + 1 while out)  5 maulX  6 maulY (units)  7 lastHp  8 used (1 return, 2 recall
//   hit landed)  9 recallStamp  10 maulMove (move index + 1)  11 chargeT (frames held toward the next storm)
//   12 bolts (storm waiting for contact, or bolts still to fall)  13 boltT (frames to the next bolt, 0 = waiting)
//   14 stormMove (low 10 bits: move index + 1 of the stormed special; bits 10-14: its entity + 1)  15 stormStamp
// TRAIT events (a = code): 1 maul out (b move index)  2 maul turns home (b 2 home 3 dropped 4 called, c x cm)
//   3 maul caught  4 maul hits (b 1 hit 2 blocked, c 1 return 2 recall)  5 storm (b new storm)
//   6 storm spent (b storm, c move index)  7 bolt falls (b 0 missed 1 hit 2 blocked, c x cm, d bolts left)
//   8 maul back in hand (a throw stopped before it left her hand)
import {
  P_X, P_Y, P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_SPAWNED, P_BITS, P_KO, P_TRAIT, G_FRAME, ST_ATTACK, N_ENTS,
  E_ACTIVE, E_KIND, E_OWNER, E_MOVE, E_X, E_Y, E_HP, E_DATA, pOff, eOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP, MV_P_HIT, HT_SIZE, HT_STR } from '../../data/load.js';
import { KIND_SPECIAL, KIND_OATH } from '../events.js';
import { traitApi } from '../sim.js';
import { B_T, foe, abs, ival, cmval, moveId, inMove, trait, liveHitStrength, entTouches } from './_util.js';

const MAUL = 0, STORM = 1, OUT_T = 2, FLIGHT = 3, MAUL_E = 4, MX = 5, MY = 6, LAST_HP = 7, USED = 8, RECALL = 9,
  MAUL_MV = 10, CHARGE_T = 11, BOLTS = 12, BOLT_T = 13, STORM_MV = 14, STORM_ST = 15;
const IN_HAND = 0, OUT = 1, HOME = 2, DROPPED = 3, CALLED = 4;
export const VARS = ['maul', 'storm', 'outT', 'flight', 'maulEnt', 'maulX', 'maulY', 'lastHp', 'used', 'recallStamp',
  'maulMove', 'chargeT', 'bolts', 'boltT', 'stormMove', 'stormStamp'];
export const EVENTS = ['', 'maulOut', 'maulTurns', 'maulCaught', 'maulHits', 'storm', 'stormSpent', 'bolt', 'maulBack'];
const CATCH = 3000;

function isqrt(n) {
  if (n <= 0) return 0;
  let x = n, y = Math.floor((x + 1) / 2);
  while (y < x) { x = y; y = Math.floor((x + Math.floor(n / x)) / 2); }
  return x;
}
function turnHome(m, p, how) {
  const S = m.S, v = pOff(p) + P_TRAIT;
  const e = S[v + MAUL_E] - 1;
  if (e >= 0 && S[v + FLIGHT] === OUT) {
    const eo = eOff(e);
    if (S[eo + E_ACTIVE] && S[eo + E_OWNER] === p && S[eo + E_MOVE] === S[v + MAUL_MV] - 1) S[eo + E_ACTIVE] = 0;
  }
  S[v + MAUL_E] = 0; S[v + FLIGHT] = how;
  if (how === DROPPED) S[v + MY] = 0;
  trait(m, p, 2, how, (S[v + MX] / 100) | 0, 0, 0);
}
function caught(m, p) {
  const S = m.S, v = pOff(p) + P_TRAIT;
  S[v + FLIGHT] = IN_HAND; S[v + MAUL_E] = 0; S[v + MAUL] = 1; S[v + OUT_T] = 0; S[v + USED] = 0; S[v + MAUL_MV] = 0;
  trait(m, p, 3, 0, 0, 0, 0);
}
// strength of the enemy strike or shot touching the box (-1 none)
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
// a hit or block of hers: if it is the stormed special's first contact, the bolts start
function contact(m, p, ent) {
  const S = m.S, o = pOff(p), v = o + P_TRAIT;
  if (S[v + BOLTS] <= 0 || S[v + BOLT_T] > 0) return;
  const smv = (S[v + STORM_MV] & 1023) - 1, sent = (S[v + STORM_MV] >> 10) - 1;
  if (smv < 0) return;
  let mine = false;
  if (ent === -1) mine = S[o + P_STATE] === ST_ATTACK && S[o + P_MOVE] === smv && S[o + P_MOVE_F0] + 1 === S[v + STORM_ST];
  else if (ent >= 0) {
    const eo = eOff(ent);
    mine = ent === sent && S[eo + E_OWNER] === p && S[eo + E_DATA] === p && S[eo + E_MOVE] === smv;
  }
  if (mine) S[v + BOLT_T] = 1;
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {}, hits = tr.hits || {};
    const throwMv = new Int32Array(T.n);
    for (const mj of F.json.moves || []) {
      const i = moveId(T, mj.id), rq = mj.requires;
      if (i >= 0 && mj.projectile && rq && rq.var === 'maul' && (rq.spend | 0) > 0) throwMv[i] = 1;
    }
    const rb = hits.returnHit && Array.isArray(hits.returnHit.box) ? hits.returnHit.box[0] : [-32, -32, 64, 64];
    const bb = hits.stormBolt && Array.isArray(hits.stormBolt.box) ? hits.stormBolt.box[0] : [-30, 0, 60, 300];
    m.tc[p] = {
      throwMv, sup: moveId(T, '236236H'), recall: moveId(T, 'T'), charge: moveId(T, 'T.c'),
      speed: cmval(pr, 'returnSpeed', 13), maxOut: ival(pr, 'maxOut', 150), handY: cmval(pr, 'returnHeight', 110),
      maulHalf: Math.round((rb[2] * 100) / 2), stormFrames: Math.max(1, ival(pr, 'stormFrames', 30)),
      maxStorm: ival(tr.max || {}, 'storm', 3), boltEvery: Math.max(1, ival(r, 'boltEvery', 6)),
      boltX0: Math.round(bb[0] * 100), boltX1: Math.round((bb[0] + bb[2]) * 100),
      boltY0: Math.round(bb[1] * 100), boltY1: Math.round((bb[1] + bb[3]) * 100),
      returnHit: traitApi.hitIndex(m, p, 'returnHit'), recallHit: traitApi.hitIndex(m, p, 'recallHit'),
      stormBolt: traitApi.hitIndex(m, p, 'stormBolt'),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    S[v + MAUL] = 1;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  onMoveStart(m, p, i) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (i === t.sup && S[v + FLIGHT] !== IN_HAND) { turnHome(m, p, HOME); caught(m, p); }
    const k = m.T[p].mv[i * MV_SIZE + MV_KIND];
    if (k !== KIND_SPECIAL && k !== KIND_OATH) return;
    if (S[v + STORM] > 0) {
      S[v + BOLTS] = S[v + STORM]; S[v + STORM] = 0; S[v + BOLT_T] = 0;
      S[v + STORM_MV] = i + 1; S[v + STORM_ST] = S[o + P_MOVE_F0] + 1;
      trait(m, p, 6, S[v + BOLTS], i, 0, 0);
    } else if (S[v + BOLTS] > 0 && S[v + BOLT_T] === 0 && S[G_FRAME] + 1 - S[v + STORM_ST] <= 3) {
      // the pair upgrade (L, then M a frame later: the Oath) carries the storm into the move it became
      S[v + STORM_MV] = i + 1; S[v + STORM_ST] = S[o + P_MOVE_F0] + 1;
    }
  },
  onProjectile(m, p, ent) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], eo = eOff(ent), i = S[eo + E_MOVE];
    // the stormed special's projectile carries the storm
    if (S[v + BOLTS] > 0 && S[v + BOLT_T] === 0 && i === (S[v + STORM_MV] & 1023) - 1 && S[o + P_MOVE_F0] + 1 === S[v + STORM_ST]) {
      S[v + STORM_MV] = (S[v + STORM_MV] & 1023) | ((ent + 1) << 10);
    }
    if (i < 0 || !t.throwMv[i]) return;
    S[v + MAUL] = 0; S[v + FLIGHT] = OUT; S[v + MAUL_E] = ent + 1; S[v + MAUL_MV] = i + 1; S[v + OUT_T] = 0; S[v + USED] = 0;
    S[v + MX] = S[eo + E_X]; S[v + MY] = S[eo + E_Y]; S[v + LAST_HP] = S[eo + E_HP];
    trait(m, p, 1, i, 0, 0, 0);
  },
  onHit(m, a, _d, _h, ent) { contact(m, a, ent); },
  onBlockHit(m, a, _d, _h, ent) { contact(m, a, ent); },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv;
    const mt = S[o + P_MOVE_T], stamp = S[o + P_MOVE_F0] + 1;
    // a throw stopped before the maul left her hand
    if (S[v + FLIGHT] === IN_HAND && S[v + MAUL] === 0) {
      const i = S[o + P_STATE] === ST_ATTACK ? S[o + P_MOVE] : -1;
      if (!(i >= 0 && t.throwMv[i] && !S[o + P_SPAWNED])) { S[v + MAUL] = 1; trait(m, p, 8, 0, 0, 0, 0); }
    }
    // Back to me
    if (t.recall >= 0 && inMove(m, p, t.recall) && mt === mv[t.recall * MV_SIZE + MV_STARTUP] + 1 && S[v + RECALL] !== stamp) {
      S[v + RECALL] = stamp;
      if (S[v + FLIGHT] !== IN_HAND) { turnHome(m, p, CALLED); S[v + USED] &= ~2; }
    }
    if (S[v + FLIGHT] !== IN_HAND && S[v + OUT_T] < t.maxOut) S[v + OUT_T]++;
    // Storm charge: active frames held
    if (t.charge >= 0 && inMove(m, p, t.charge) && mt > mv[t.charge * MV_SIZE + MV_STARTUP] && (S[o + P_BITS] & B_T)) {
      if (S[v + STORM] < t.maxStorm && ++S[v + CHARGE_T] >= t.stormFrames) {
        S[v + CHARGE_T] = 0; S[v + STORM]++;
        trait(m, p, 5, S[v + STORM], 0, 0, 0);
      }
    } else S[v + CHARGE_T] = 0;
    // storm waiting for contact: gone once the special is over and its shot is gone
    if (S[v + BOLTS] > 0 && S[v + BOLT_T] === 0) {
      const smv = (S[v + STORM_MV] & 1023) - 1, sent = (S[v + STORM_MV] >> 10) - 1;
      let live = S[o + P_STATE] === ST_ATTACK && S[o + P_MOVE] === smv && stamp === S[v + STORM_ST];
      if (!live && sent >= 0) {
        const eo = eOff(sent);
        live = S[eo + E_ACTIVE] !== 0 && S[eo + E_OWNER] === p && S[eo + E_MOVE] === smv;
      }
      if (!live) { S[v + BOLTS] = 0; S[v + STORM_MV] = 0; }
    }
    // the bolts
    if (S[v + BOLT_T] > 0 && --S[v + BOLT_T] === 0 && S[v + BOLTS] > 0) {
      S[v + BOLTS]--;
      const q = foe(p), oq = pOff(q), x = S[oq + P_X];
      let res = 0;
      if (t.stormBolt >= 0 && !S[oq + P_KO] && traitApi.touches(m, q, x + t.boltX0, t.boltY0, x + t.boltX1, t.boltY1)) {
        res = traitApi.hit(m, p, q, t.stormBolt, x, S[oq + P_Y]);
      }
      trait(m, p, 7, res, (x / 100) | 0, S[v + BOLTS], 0);
      if (S[v + BOLTS] > 0) S[v + BOLT_T] = t.boltEvery; else S[v + STORM_MV] = 0;
    }
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const fl = S[v + FLIGHT];
    if (fl === IN_HAND) return;
    const hw = t.maulHalf;
    if (fl === OUT) {
      const e = S[v + MAUL_E] - 1, eo = eOff(e);
      const mine = e >= 0 && S[eo + E_ACTIVE] && S[eo + E_KIND] === 1 && S[eo + E_OWNER] === p && S[eo + E_MOVE] === S[v + MAUL_MV] - 1;
      if (mine) {
        S[v + MX] = S[eo + E_X]; S[v + MY] = S[eo + E_Y]; S[v + LAST_HP] = S[eo + E_HP];
        if (threat(m, p, S[v + MX] - hw, S[v + MY] - hw, S[v + MX] + hw, S[v + MY] + hw) >= 3) turnHome(m, p, DROPPED);
        else if (S[v + OUT_T] >= t.maxOut) turnHome(m, p, HOME);
        return;
      }
      // its flight is over: run its course or hit (home), or destroyed (dropped)
      turnHome(m, p, S[v + LAST_HP] > 0 && !(e >= 0 && !S[eo + E_ACTIVE] && S[eo + E_HP] <= 0) ? HOME : DROPPED);
    }
    // flying home (or sliding along the floor)
    const st = S[v + FLIGHT];
    const tx = S[o + P_X], ty = st === DROPPED ? 0 : S[o + P_Y] + t.handY;
    const dx = tx - S[v + MX], dy = ty - S[v + MY], d = isqrt(dx * dx + dy * dy);
    if (d <= t.speed || (abs(dx) < CATCH && abs(dy) < CATCH * 2)) { caught(m, p); return; }
    S[v + MX] += Math.trunc((dx * t.speed) / d); S[v + MY] += Math.trunc((dy * t.speed) / d);
    if (S[v + MY] < 0) S[v + MY] = 0;
    if (st === DROPPED) return;
    const x0 = S[v + MX] - hw, y0 = S[v + MY] - hw, x1 = S[v + MX] + hw, y1 = S[v + MY] + hw;
    // knocked out of the air on the way home
    if (st === HOME && threat(m, p, x0, y0, x1, y1) >= 3) { turnHome(m, p, DROPPED); return; }
    const bit = st === CALLED ? 2 : 1, h = st === CALLED ? t.recallHit : t.returnHit;
    const q = foe(p);
    if (h < 0 || (S[v + USED] & bit) || S[pOff(q) + P_KO] || !traitApi.touches(m, q, x0, y0, x1, y1)) return;
    const res = traitApi.hit(m, p, q, h, S[v + MX], S[v + MY]);   // pushed away from the maul: from behind if between
    if (res) { S[v + USED] |= bit; trait(m, p, 4, res, bit, 0, 0); }
  },
};
