// League of Justice: Tremolo's trait "Resonance". Owner: traits (spec: docs/combat/traits.md section 19; numbers:
// data/fighters/tremolo.json trait block). Flight itself (no gravity, 8-way control at params.flySpeed / flyUpSpeed
// between flyHover and flyCeiling, air normals without the one-per-jump lock, blocking as in the air) is the sim's:
// traitApi.fly and P_FLY.
//
// T "Take off" (data: requires flying max 0): on move frame 12 he takes off: flying 1, flightLeft =
//   params.flightFrames (300). It can't start while the take-off cooldown runs (canStart).
// Flight ends:
//   - j.T "Land" (data: requires flying min 1): he drops out of flight at once and falls at params.landFallSpeed
//     (9 cm/f) until he lands;
//   - flightLeft runs out: he falls as from a jump;
//   - a clean hit, a throw or a KO (rules.flightEndsOnHit; the sim clears P_FLY): he falls as a juggled fighter.
//   Once he is down, params.flightCooldown (120) frames pass before the next take-off.
// The note: a clean hit from a move of a kind in params.echoFromKinds (special, oath, super) sets noteTimer =
//   params.echoDelay (36) (a new one restarts it: one note at a time). At 0 trait.hits.echo strikes the opponent where
//   they stand (its box around them; blockable as its guard).
// 2T "Strike the fork": with a note pending, on its first active frame the note rings at once at
//   rules.ringNowDamagePercent (150) %. Without one it is just its own hit.
// The super rings a pending note at once when it starts (rules.superRingsNote), at 100 %.
// Timers count in real frames (afterPositions).
//
// Trait vars (view.p[i].trait):
//   0 flying  1 flightLeft  2 noteTimer  3 cooldown (take-off)  4 falling (1 after flight, 2 j.T's quick fall)
//   5 takeoffStamp  6 ringStamp (2T)  7 ringPct (damage percent of the note now ringing; 0 = none)
// TRAIT events (a = code): 1 the note rings (b result 0 miss 1 hit 2 blocked, c x cm, d 1 on time 2 2T 3 super)
//   2 take off  3 land (after flight)  4 flight ends (b 1 j.T, 2 time up, 3 hit)  5 note set (b frames)
import {
  P_X, P_Y, P_VY, P_GRAV, P_AIR, P_FLY, P_MOVE_T, P_MOVE_F0, P_KO, P_TRAIT, pOff,
} from '../layout.js';
import { MV_SIZE, MV_KIND, MV_STARTUP } from '../../data/load.js';
import { KIND_SPECIAL, KIND_OATH, KIND_SUPER } from '../events.js';
import { traitApi } from '../sim.js';
import { CM, foe, ival, moveId, inMove, trait, moveOfHit } from './_util.js';

const FLYING = 0, LEFT = 1, NOTE = 2, COOL = 3, FALLING = 4, TAKEOFF = 5, RING = 6, RING_PCT = 7;
export const VARS = ['flying', 'flightLeft', 'noteTimer', 'cooldown', 'falling', 'takeoffStamp', 'ringStamp', 'ringPct'];
export const EVENTS = ['', 'noteRings', 'takeOff', 'land', 'flightEnds', 'noteSet'];
const KIND_BY_NAME = { special: KIND_SPECIAL, oath: KIND_OATH, super: KIND_SUPER };
const TAKEOFF_AT = 12;

function endFlight(m, p, why) {
  const S = m.S, o = pOff(p), v = o + P_TRAIT;
  if (!S[v + FLYING]) return;
  S[v + FLYING] = 0; S[v + LEFT] = 0;
  S[v + FALLING] = why === 1 ? 2 : 1;
  if (S[o + P_FLY]) traitApi.fly(m, p, 0);
  trait(m, p, 4, why, 0, 0, 0);
}
// the note strikes the opponent where they stand
function ring(m, p, pct, how) {
  const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
  S[v + NOTE] = 0;
  const q = foe(p), oq = pOff(q), x = S[oq + P_X], y = S[oq + P_Y];
  let res = 0;
  if (t.echo >= 0 && !S[oq + P_KO] && traitApi.touches(m, q, x + t.ex0, y + t.ey0, x + t.ex1, y + t.ey1)) {
    S[v + RING_PCT] = pct;
    res = traitApi.hit(m, p, q, t.echo, x, y);
    S[v + RING_PCT] = 0;
  }
  trait(m, p, 1, res, (x / CM) | 0, how, 0);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, ru = tr.rules || {};
    const kinds = new Int32Array(16);
    const list = Array.isArray(pr.echoFromKinds) ? pr.echoFromKinds : ['special', 'oath', 'super'];
    for (const k of list) if (KIND_BY_NAME[k] !== undefined) kinds[KIND_BY_NAME[k]] = 1;
    const eb = (tr.hits && tr.hits.echo && tr.hits.echo.box && tr.hits.echo.box[0]) || [-40, 0, 80, 200];
    const fall = Number(pr.landFallSpeed);
    m.tc[p] = {
      takeoff: moveId(T, 'T'), land: moveId(T, 'j.T'), fork: moveId(T, '2T'), echo: traitApi.hitIndex(m, p, 'echo'), kinds,
      ex0: Math.round(eb[0] * CM), ey0: Math.round(eb[1] * CM), ex1: Math.round((eb[0] + eb[2]) * CM), ey1: Math.round((eb[1] + eb[3]) * CM),
      flight: ival(pr, 'flightFrames', 300), fall: Math.round((Number.isFinite(fall) ? fall : 9) * CM),
      cooldown: ival(pr, 'flightCooldown', 120), delay: ival(pr, 'echoDelay', 36),
      ringPct: ival(ru, 'ringNowDamagePercent', 150), superRings: ru.superRingsNote !== false,
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
  },
  canStart(m, p, move) {
    return !(move === m.tc[p].takeoff && m.S[pOff(p) + P_TRAIT + COOL] > 0);
  },
  onMoveStart(m, p, move) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    if (move === t.land && S[v + FLYING]) { endFlight(m, p, 1); S[o + P_VY] = 0 - t.fall; return; }
    if (t.superRings && S[v + NOTE] > 0 && m.T[p].mv[move * MV_SIZE + MV_KIND] === KIND_SUPER) ring(m, p, 100, 3);
  },
  onHit(m, a, _d, h, ent) {
    const S = m.S, v = pOff(a) + P_TRAIT, t = m.tc[a];
    if (ent === -2) return;   // trait hits (the note itself) don't set a note
    const i = moveOfHit(m, a, h, ent);
    if (i < 0 || !t.kinds[m.T[a].mv[i * MV_SIZE + MV_KIND]]) return;
    S[v + NOTE] = t.delay;
    trait(m, a, 5, t.delay, 0, 0, 0);
  },
  damageOut(m, a, _d, dmg) {
    const pct = m.S[pOff(a) + P_TRAIT + RING_PCT];
    return pct > 0 && pct !== 100 ? ((dmg * pct) / 100) | 0 : dmg;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    // take off on T's frame 12
    if (inMove(m, p, t.takeoff) && S[o + P_MOVE_T] === TAKEOFF_AT && S[v + TAKEOFF] !== S[o + P_MOVE_F0] + 1) {
      S[v + TAKEOFF] = S[o + P_MOVE_F0] + 1;
      traitApi.fly(m, p, 1);
      S[v + FLYING] = 1; S[v + LEFT] = t.flight + 1; S[v + FALLING] = 0;   // counted down from this frame's afterPositions
      trait(m, p, 2, t.flight, 0, 0, 0);
    }
    // Land: a steady quick fall (set against this frame's gravity)
    if (S[v + FALLING] === 2 && S[o + P_AIR] && !S[o + P_FLY]) S[o + P_VY] = S[o + P_GRAV] - t.fall;
    // Strike the fork: a pending note rings now, on its first active frame
    if (inMove(m, p, t.fork) && S[o + P_MOVE_T] === m.T[p].mv[t.fork * MV_SIZE + MV_STARTUP] + 1 &&
      S[v + RING] !== S[o + P_MOVE_F0] + 1) {
      S[v + RING] = S[o + P_MOVE_F0] + 1;
      if (S[v + NOTE] > 0) ring(m, p, t.ringPct, 2);
    }
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT;
    if (S[v + FLYING]) {
      if (!S[o + P_FLY]) endFlight(m, p, 3);   // the sim ended it: a hit, a throw or a KO
      else if (--S[v + LEFT] <= 0) endFlight(m, p, 2);
    }
    if (S[v + FALLING] && !S[o + P_AIR]) {
      S[v + FALLING] = 0;
      S[v + COOL] = m.tc[p].cooldown;
      trait(m, p, 3, 0, 0, 0, 0);
    } else if (S[v + COOL] > 0 && !S[v + FALLING]) S[v + COOL]--;
    if (S[v + NOTE] > 0 && --S[v + NOTE] === 0) ring(m, p, 100, 1);
  },
};
