// League of Justice: small shared helpers for trait modules. Owner: traits.
// Everything here is integer math and allocates nothing when called inside a round.
import { P_X, P_Y, P_AIR, P_STATE, P_MOVE, P_MOVE_T, P_FACING, P_KO, P_TRAIT, G_HALFW, pOff } from '../layout.js';
import { MV_SIZE, MV_TOTAL, MV_STARTUP, MV_ACTIVE } from '../../data/load.js';
import { ST_ATTACK } from '../layout.js';
import { emit } from '../emit.js';
import { TRAIT } from '../events.js';

// raw input bits (contract section 3)
export const B_L = 1, B_M = 2, B_H = 4, B_T = 8, B_X = 16, B_G = 32, B_I = 64;
export const B_UP = 128, B_DOWN = 256, B_LEFT = 512, B_RIGHT = 1024;
export const CM = 100;                 // sim units per centimetre

/** The fighter block facing p (tag mode: blocks 0..3, point blocks are 0 and 1). */
export function foe(p) { return (p & 1) ^ 1; }

export function abs(v) { return v < 0 ? 0 - v : v; }

/** Integer rule value from a JSON object, with a default (setup time only). */
export function ival(obj, key, def) {
  if (!obj || obj[key] === undefined || obj[key] === null) return def;
  const v = Number(obj[key]);
  return Number.isFinite(v) ? Math.round(v) : def;
}
/** Centimetres in JSON to sim units (setup time only). */
export function cmval(obj, key, def) {
  const v = obj && obj[key] !== undefined && obj[key] !== null ? Number(obj[key]) : NaN;
  return Math.round((Number.isFinite(v) ? v : def) * CM);
}

/** Move index by id in a compiled move table, or -1. */
export function moveId(T, id) { return T.idIndex[id] !== undefined ? T.idIndex[id] : -1; }

/** Trait var accessors. */
export function tv(m, p, i) { return m.S[pOff(p) + P_TRAIT + i]; }
export function setTv(m, p, i, v) { m.S[pOff(p) + P_TRAIT + i] = v; }

/** 1 while p is performing move i. */
export function inMove(m, p, i) {
  const S = m.S, o = pOff(p);
  return i >= 0 && S[o + P_STATE] === ST_ATTACK && S[o + P_MOVE] === i;
}
/** Current move frame (1-based) or 0. */
export function moveFrame(m, p) {
  const S = m.S, o = pOff(p);
  return S[o + P_STATE] === ST_ATTACK ? S[o + P_MOVE_T] : 0;
}
export function moveTotal(m, p, i) { return m.T[p].mv[i * MV_SIZE + MV_TOTAL]; }
/** 1 while move i of p is on an active frame. */
export function activeNow(m, p, i) {
  if (!inMove(m, p, i)) return 0;
  const mv = m.T[p].mv, io = i * MV_SIZE, t = m.S[pOff(p) + P_MOVE_T], st = mv[io + MV_STARTUP];
  return t > st && t <= st + mv[io + MV_ACTIVE] ? 1 : 0;
}

/** Half width of p's standing pushbox (units). */
export function pushHalf(m, p) { const P = m.F[p].push; return (P[2] - P[0]) >> 1; }
/** Wall x of the current area for a fighter's centre (units): +-(halfWidth - pushHalf). */
export function wallX(m, p) { return m.S[G_HALFW] - pushHalf(m, p); }

export function trait(m, p, code, b, c, d, e) { emit(m, TRAIT, p, code, b, c, d, e); }

export { P_X, P_Y, P_AIR, P_FACING, P_KO };
