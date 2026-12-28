// League of Justice: Tangent's trait "Doorways". Owner: traits (numbers: combat2, data/fighters/tangent.json trait
// block; rules._note is the spec).
//
// Var `doors` 0..2 (how many stand), `doorA` / `doorB` their x in cm (stage space).
// T "Draw a door" (the sim checks doors <= 1): on the move's first active frame a door opens: with no door standing,
//   at her own spot; with one, params.secondDoorAhead (240) cm ahead of her. Spots are kept 20 cm inside the walls.
//   A door is params.doorWidth (60) wide and params.doorHeight (150) tall, stands on the floor and lasts
//   params.doorLife (600) of her frames, then fades. Doors can't be hit and block nothing.
//   doorA is always the older door: `doors` 1 means doorA alone, 2 means doorA and doorB. When A fades, B moves into
//   A (x and life) and doors drops to 1, so render draws the first `doors` of doorA, doorB.
// Passing through: a projectile of hers from a move in rules.passThrough (236, 214, j.236 L/M/H/Oath and 236236H)
//   whose box enters one door while both stand comes out of the other: same height, same speed and direction, at the
//   exit door's centre x. Each projectile passes once. Opponent projectiles are not affected.
// 2T "Through here" (the sim checks doors >= 1): on the move's last startup frame (6) she steps from the nearer door
//   out of the other (with one door: out of that one, wherever she is), facing the opponent. The doors stay.
// 236236H: the projectile's last hit (hitsMax, the seventh) uses trait.hits.lastDoor in place of its own hit record
//   when the data has one (a knockdown), through the sim's projHit hook.
//
// Trait vars (view.p[i].trait):
//   0 doors  1 doorA  2 doorB (x, cm)  3 aLife  4 bLife (frames left; 0 = no door there)
//   5 passed (bit per entity slot that already went through)  6 drawStamp  7 stepStamp
// TRAIT events (a = code): 1 door opens (b slot 0 A / 1 B, c x cm)  2 door fades (b x cm)  3 shot passes (b entity,
//   c from slot, d to slot, e exit x cm)  4 step through (b from x cm, c to x cm)  5 the super's last hit (b defender)
import {
  P_X, P_MOVE_T, P_MOVE_F0, P_FACING, P_TRAIT, G_HALFW, N_ENTS, E_ACTIVE, E_KIND, E_OWNER, E_DATA, E_MOVE,
  E_X, E_HITSTOP, E_HITS, E_HITMAX, pOff, eOff,
} from '../layout.js';
import { MV_SIZE, MV_STARTUP } from '../../data/load.js';
import { traitApi } from '../sim.js';
import { foe, ival, cmval, moveId, inMove, wallX, trait, entTouches } from './_util.js';

const DOORS = 0, DA = 1, DB = 2, ALIFE = 3, BLIFE = 4, PASSED = 5, DRAW = 6, STEP = 7;
export const VARS = ['doors', 'doorA', 'doorB', 'aLife', 'bLife', 'passed', 'drawStamp', 'stepStamp'];
export const EVENTS = ['', 'doorOpens', 'doorFades', 'shotPasses', 'stepThrough', 'lastDoor'];
const INSIDE = 2000;   // door spots stay 20 cm inside the walls

function countDoors(S, v) { return (S[v + ALIFE] > 0 ? 1 : 0) + (S[v + BLIFE] > 0 ? 1 : 0); }

// does the projectile e touch the door of slot k (its x in cm in S[v + DA + k])?
function inDoor(m, t, e, S, v, k) {
  const x = S[v + DA + k] * 100;
  return entTouches(m, e, x - t.halfW, 0, x + t.halfW, t.height);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {};
    const pass = new Int32Array(T.n);
    const prefixes = Array.isArray(r.passThrough) ? r.passThrough : ['236', '214', 'j.236', '236236H'];
    for (const mj of F.json.moves || []) {
      const i = moveId(T, mj.id);
      if (i < 0 || !mj.projectile) continue;
      for (const pf of prefixes) {
        const rest = mj.id.startsWith(pf) ? mj.id.slice(pf.length) : null;
        if (rest !== null && (rest === '' || /^[LMH]+$/.test(rest))) pass[i] = 1;
      }
    }
    m.tc[p] = {
      draw: moveId(T, 'T'), step: moveId(T, '2T'), sup: moveId(T, '236236H'), pass,
      ahead: cmval(pr, 'secondDoorAhead', 240), life: ival(pr, 'doorLife', 600),
      halfW: cmval(pr, 'doorWidth', 60) >> 1, height: cmval(pr, 'doorHeight', 150),
      lastDoor: traitApi.hitIndex(m, p, 'lastDoor'),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
  },
  onProjectile(m, p, ent) {
    m.S[pOff(p) + P_TRAIT + PASSED] &= ~(1 << ent);
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p], mv = m.T[p].mv;
    // doors fade, the older (A) first; B then becomes A
    if (S[v + BLIFE] > 0 && --S[v + BLIFE] === 0) trait(m, p, 2, S[v + DB], 0, 0, 0);
    if (S[v + ALIFE] > 0 && --S[v + ALIFE] === 0) {
      trait(m, p, 2, S[v + DA], 0, 0, 0);
      if (S[v + BLIFE] > 0) { S[v + DA] = S[v + DB]; S[v + ALIFE] = S[v + BLIFE]; S[v + BLIFE] = 0; }
    }
    if (S[v + ALIFE] <= 0 && S[v + BLIFE] > 0) { S[v + DA] = S[v + DB]; S[v + ALIFE] = S[v + BLIFE]; S[v + BLIFE] = 0; }
    const mt = S[o + P_MOVE_T], stamp = S[o + P_MOVE_F0] + 1;
    // Draw a door: on the first active frame
    if (t.draw >= 0 && inMove(m, p, t.draw) && mt === mv[t.draw * MV_SIZE + MV_STARTUP] + 1 && S[v + DRAW] !== stamp) {
      S[v + DRAW] = stamp;
      const n = countDoors(S, v);
      if (n < 2) {
        const k = n;   // 0: A at her spot, 1: B ahead
        let x = S[o + P_X] + (n === 0 ? 0 : S[o + P_FACING] * t.ahead);
        const lim = S[G_HALFW] - INSIDE;
        if (x > lim) x = lim; else if (x < -lim) x = -lim;
        S[v + DA + k] = (x / 100) | 0;
        S[v + ALIFE + k] = t.life;
        trait(m, p, 1, k, S[v + DA + k], 0, 0);
      }
    }
    // Through here: on the last startup frame
    if (t.step >= 0 && inMove(m, p, t.step) && mt === mv[t.step * MV_SIZE + MV_STARTUP] && S[v + STEP] !== stamp) {
      S[v + STEP] = stamp;
      const a = S[v + ALIFE] > 0, b = S[v + BLIFE] > 0;
      if (a || b) {
        const x = S[o + P_X];
        let to;
        if (a && b) {
          const da = Math.abs(S[v + DA] * 100 - x), db = Math.abs(S[v + DB] * 100 - x);
          to = da <= db ? S[v + DB] * 100 : S[v + DA] * 100;   // in at the nearer, out of the other
        } else to = (a ? S[v + DA] : S[v + DB]) * 100;
        const hw = wallX(m, p);
        if (to > hw) to = hw; else if (to < -hw) to = -hw;
        S[o + P_X] = to;
        const xq = S[pOff(foe(p)) + P_X];
        if (xq !== to) S[o + P_FACING] = xq > to ? 1 : -1;
        trait(m, p, 4, (x / 100) | 0, (to / 100) | 0, 0, 0);
      }
    }
    S[v + DOORS] = countDoors(S, v);
  },
  afterPositions(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (S[v + ALIFE] <= 0 || S[v + BLIFE] <= 0) return;
    for (let e = 0; e < N_ENTS; e++) {
      const eo = eOff(e);
      if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 1 || S[eo + E_OWNER] !== p || S[eo + E_DATA] !== p) continue;
      if (S[eo + E_HITSTOP] > 0 || ((S[v + PASSED] >> e) & 1) || !t.pass[S[eo + E_MOVE]]) continue;
      let from = -1;
      if (inDoor(m, t, e, S, v, 0)) from = 0; else if (inDoor(m, t, e, S, v, 1)) from = 1;
      if (from < 0) continue;
      const to = 1 - from;
      S[eo + E_X] = S[v + DA + to] * 100;
      S[v + PASSED] |= 1 << e;
      trait(m, p, 3, e, from, to, S[v + DA + to]);
    }
  },
  // the super's last hit: lastDoor (a knockdown) in place of the projectile's own hit record
  projHit(m, a, d, h, ent) {
    const S = m.S, t = m.tc[a], eo = eOff(ent);
    if (t.lastDoor < 0 || S[eo + E_MOVE] !== t.sup || S[eo + E_HITS] !== S[eo + E_HITMAX] - 1) return h;
    trait(m, a, 5, d, 0, 0, 0);
    return t.lastDoor;
  },
};
