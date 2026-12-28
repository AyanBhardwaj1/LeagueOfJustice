// League of Justice: small shared helpers for trait modules. Owner: traits.
// Everything here is integer math and allocates nothing when called inside a round.
import { P_X, P_Y, P_AIR, P_STATE, P_MOVE, P_MOVE_T, P_FACING, P_KO, P_TRAIT, G_HALFW, pOff } from '../layout.js';
import { MV_SIZE, MV_TOTAL, MV_STARTUP, MV_ACTIVE, MV_P_BOX0, MV_P_NBOX, MV_HIT0, MV_NHIT, HT_SIZE, HT_AT, HT_LEN,
  HT_BOX0, HT_NBOX, HT_INDEX, HT_STR } from '../../data/load.js';
import { eOff, E_X, E_Y, E_FACING, E_MOVE, E_DATA } from '../layout.js';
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

/** Does a box [x0..x1, y0..y1] stored facing right (table units), placed at (px, py) facing f, overlap [ax0..ax1, ay0..ay1]? */
export function boxHits(B, k, px, py, f, ax0, ay0, ax1, ay1) {
  const bx0 = f > 0 ? px + B[k] : px - B[k + 2], bx1 = f > 0 ? px + B[k + 2] : px - B[k];
  const by0 = py + B[k + 1], by1 = py + B[k + 3];
  return bx0 < ax1 && ax0 < bx1 && by0 < ay1 && ay0 < by1;
}
/** Does entity e (a projectile of its owner's move) overlap the world box? */
export function entTouches(m, e, ax0, ay0, ax1, ay1) {
  const S = m.S, eo = eOff(e), T = m.T[S[eo + E_DATA]], io = S[eo + E_MOVE] * MV_SIZE;   // E_DATA: whose move data (reflected shots)
  const n = T.mv[io + MV_P_NBOX], b0 = T.mv[io + MV_P_BOX0];
  for (let k = 0; k < n; k++) if (boxHits(T.boxes, (b0 + k) * 4, S[eo + E_X], S[eo + E_Y], S[eo + E_FACING], ax0, ay0, ax1, ay1)) return true;
  return false;
}
/**
 * The first hit of p's current move that is live this frame and whose boxes overlap the world box; -1 if none.
 * Returns the hit's index inside its move (0..) so callers can keep a once-per-hit mask.
 */
export function liveHitTouching(m, p, ax0, ay0, ax1, ay1) {
  const S = m.S, o = pOff(p);
  if (S[o + P_STATE] !== ST_ATTACK || S[o + P_MOVE] < 0) return -1;
  const T = m.T[p], H = T.hits, io = S[o + P_MOVE] * MV_SIZE, t = S[o + P_MOVE_T];
  const n = T.mv[io + MV_NHIT], h0 = T.mv[io + MV_HIT0];
  for (let k = 0; k < n; k++) {
    const ho = (h0 + k) * HT_SIZE;
    if (t < H[ho + HT_AT] || t >= H[ho + HT_AT] + H[ho + HT_LEN]) continue;
    const nb = H[ho + HT_NBOX], b0 = H[ho + HT_BOX0];
    for (let j = 0; j < nb; j++) if (boxHits(T.boxes, (b0 + j) * 4, S[o + P_X], S[o + P_Y], S[o + P_FACING], ax0, ay0, ax1, ay1)) return H[ho + HT_INDEX];
  }
  return -1;
}

/** Strength (0-4) of the first live hit of p's current move whose boxes overlap the world box; -1 if none. */
export function liveHitStrength(m, p, ax0, ay0, ax1, ay1) {
  const S = m.S, o = pOff(p);
  if (S[o + P_STATE] !== ST_ATTACK || S[o + P_MOVE] < 0) return -1;
  const T = m.T[p], H = T.hits, io = S[o + P_MOVE] * MV_SIZE, t = S[o + P_MOVE_T];
  const n = T.mv[io + MV_NHIT], h0 = T.mv[io + MV_HIT0];
  for (let k = 0; k < n; k++) {
    const ho = (h0 + k) * HT_SIZE;
    if (t < H[ho + HT_AT] || t >= H[ho + HT_AT] + H[ho + HT_LEN]) continue;
    const nb = H[ho + HT_NBOX], b0 = H[ho + HT_BOX0];
    for (let j = 0; j < nb; j++) if (boxHits(T.boxes, (b0 + j) * 4, S[o + P_X], S[o + P_Y], S[o + P_FACING], ax0, ay0, ax1, ay1)) return H[ho + HT_STR];
  }
  return -1;
}
/**
 * The index in a's move table of the move behind a hit (onHit / onBlockHit arguments h, ent), or -1 when it is not
 * one of a's own moves (a shot a reflected: its move data belongs to its maker).
 */
export function moveOfHit(m, a, h, ent) {
  const S = m.S;
  if (ent >= 0) { const eo = eOff(ent); return S[eo + E_DATA] === a ? S[eo + E_MOVE] : -1; }
  const hm = m.T[a].hitMove;
  return hm && h >= 0 && h < hm.length ? hm[h] : S[pOff(a) + P_MOVE];
}

export { P_X, P_Y, P_AIR, P_FACING, P_KO };
