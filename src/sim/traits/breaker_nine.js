// League of Justice: Breaker Nine's trait "Field lines". Owner: traits (numbers: combat,
// data/fighters/breaker_nine.json trait and docs/combat/traits.md section 6).
//
// Var `charge` 0..max.charge (starts 300), `anchors` 0..2.
// T "Drop an anchor": on the move's first active frame an anchor goes into the floor rules.anchorAhead (100) cm ahead
//   (at least 20 cm inside the walls). Box rules.anchorBox; rules.anchorHp (1): any enemy strike that touches it
//   destroys it. At most rules.maxAnchors (2): a third pulls up the oldest.
// 2T "Build the field" (hold): charge +params.bankPerFrame (8) per active frame.
// The field line is live while charge >= params.liveMin (100): between his two anchors, or from him to his one anchor
//   when it is within rules.soloReach (400) cm. It lies on the floor, rules.lineHeight (30) cm high, and drains
//   params.liveDrain (2) charge per frame. A grounded opponent whose hurtbox touches it takes the hit record
//   trait.hits.line (low): params.contactCost (150) charge, then rules.rehitFrames (40) frames before it can bite again.
// Rail shots ([4]6 moves) passing an anchor fly rules.shotStepUp.speedPercent (125) % as fast with extraHits (1)
//   more hit, once per shot.
// Field line special (236 L/M/H): with an anchor ahead within soloReach, the hitbox's far edge reaches the anchor.
//
// Trait vars (view.p[i].trait):
//   0 charge  1 anchors  2 live (1 while the line is live)  3 lineX0  4 lineX1 (units, world; 0 0 when not live)
//   5 rehitT (frames before the line can bite again)  6-7 anchor A: x, order (0 = none, larger = newer)
//   8-9 anchor B: x, order   10 seq (order counter)   11 placedAt (G_FRAME-like stamp of the T that placed one)
//   12 building (1 while 2T banks charge)
// TRAIT events (a = code): 1 anchor down (b slot, c x cm)  2 anchor gone (b slot, c 0 pulled up 1 destroyed)
//   3 line (b 1 live, 0 dead)  4 line bites (b 1 hit, 2 blocked)  5 shot stepped up (b entity)  6 stretched field
//   line (b 1 hit, 2 blocked)  7 build starts  8 build ends (b charge)
import {
  P_X, P_Y, P_AIR, P_STATE, P_MOVE, P_MOVE_T, P_MOVE_F0, P_FACING, P_KO, P_HITMASK, P_CONTACT, P_TRAIT, G_HALFW,
  ST_ATTACK, N_ENTS, E_ACTIVE, E_KIND, E_OWNER, E_MOVE, E_X, E_VX, E_FLAGS, E_HITMAX, pOff, eOff,
} from '../layout.js';
import { MV_SIZE, MV_STARTUP, MV_HIT0, MV_NHIT, HT_SIZE, HT_AT, HT_LEN, HT_BOX0, HT_INDEX } from '../../data/load.js';
import { traitApi } from '../sim.js';
import { foe, abs, ival, cmval, moveId, inMove, activeNow, trait, liveHitTouching } from './_util.js';

const CHARGE = 0, ANCHORS = 1, LIVE = 2, LX0 = 3, LX1 = 4, REHIT = 5, A0 = 6, ASIZE = 2, SEQ = 10, PLACED = 11, BUILD = 12;
const AX = 0, ORDER = 1;
export const VARS = ['charge', 'anchors', 'live', 'lineX0', 'lineX1', 'rehitT', 'aX', 'aOrder', 'bX', 'bOrder', 'seq',
  'placedAt', 'building'];
export const EVENTS = ['', 'anchorDown', 'anchorGone', 'line', 'lineBite', 'shotStepUp', 'stretch', 'buildStart', 'buildEnd'];
const INSIDE = 2000;

const aOff = (p, k) => pOff(p) + P_TRAIT + A0 + k * ASIZE;

function pullUp(m, p, k, why) {
  const S = m.S, a = aOff(p, k);
  if (!S[a + ORDER]) return;
  S[a + ORDER] = 0;
  trait(m, p, 2, k, why, 0, 0);
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, r = tr.rules || {}, su = r.shotStepUp || {};
    const ab = Array.isArray(r.anchorBox) ? r.anchorBox : [-10, 0, 20, 120];
    const rail = new Int32Array(T.n), stretch = new Int32Array(T.n);
    for (let i = 0; i < T.nFighter; i++) {
      const id = T.ids[i];
      if (id.startsWith('[4]6')) rail[i] = 1;
      if (id === '236L' || id === '236M' || id === '236H') stretch[i] = 1;
    }
    m.tc[p] = {
      drop: moveId(T, 'T'), build: moveId(T, '2T'), rail, stretch,
      bank: ival(pr, 'bankPerFrame', 8), drain: ival(pr, 'liveDrain', 2), cost: ival(pr, 'contactCost', 150),
      liveMin: ival(pr, 'liveMin', 100), maxCharge: ival(tr.max || {}, 'charge', 1000),
      max: Math.max(1, Math.min(2, ival(r, 'maxAnchors', 2))), ahead: cmval(r, 'anchorAhead', 100),
      ax0: Math.round(ab[0] * 100), ay0: Math.round(ab[1] * 100), ax1: Math.round((ab[0] + ab[2]) * 100), ay1: Math.round((ab[1] + ab[3]) * 100),
      reach: cmval(r, 'soloReach', 400), height: cmval(r, 'lineHeight', 30), rehit: ival(r, 'rehitFrames', 40),
      shotPct: ival(su, 'speedPercent', 125), shotHits: ival(su, 'extraHits', 1),
      line: traitApi.hitIndex(m, p, 'line'),
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 1; k < 16; k++) S[v + k] = 0;
  },
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    // drop an anchor on T's first active frame (once per T, even across hit stop)
    if (inMove(m, p, t.drop) && S[o + P_MOVE_T] === m.T[p].mv[t.drop * MV_SIZE + MV_STARTUP] + 1 && S[v + PLACED] !== S[o + P_MOVE_F0] + 1) {
      S[v + PLACED] = S[o + P_MOVE_F0] + 1;
      let k = -1, oldest = 0x7fffffff;
      for (let j = 0; j < t.max; j++) {
        const a = aOff(p, j);
        if (!S[a + ORDER]) { k = j; break; }
        if (S[a + ORDER] < oldest) { oldest = S[a + ORDER]; k = j; }
      }
      const a = aOff(p, k);
      if (S[a + ORDER]) pullUp(m, p, k, 0);
      const lim = S[G_HALFW] - INSIDE;
      let x = S[o + P_X] + S[o + P_FACING] * t.ahead;
      if (x > lim) x = lim; else if (x < 0 - lim) x = 0 - lim;
      S[a + AX] = x;
      S[v + SEQ]++;
      S[a + ORDER] = S[v + SEQ];
      trait(m, p, 1, k, (x / 100) | 0, 0, 0);
    }
    // bank charge
    const building = activeNow(m, p, t.build);
    if (building !== S[v + BUILD]) { S[v + BUILD] = building; trait(m, p, building ? 7 : 8, S[v + CHARGE], 0, 0, 0); }
    if (building) S[v + CHARGE] += t.bank;
    if (S[v + CHARGE] > t.maxCharge) S[v + CHARGE] = t.maxCharge;
    if (S[v + REHIT] > 0) S[v + REHIT]--;
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const q = foe(p), oq = pOff(q);
    // enemy strikes destroy anchors
    let n = 0;
    for (let k = 0; k < t.max; k++) {
      const a = aOff(p, k);
      if (!S[a + ORDER]) continue;
      if (liveHitTouching(m, q, S[a + AX] + t.ax0, t.ay0, S[a + AX] + t.ax1, t.ay1) >= 0) { pullUp(m, p, k, 1); continue; }
      n++;
    }
    S[v + ANCHORS] = n;
    // the line: between two anchors, or from him to his one anchor within reach
    let x0 = 0, x1 = 0, have = 0;
    const a0 = aOff(p, 0), a1 = aOff(p, 1);
    if (S[a0 + ORDER] && S[a1 + ORDER]) {
      x0 = S[a0 + AX]; x1 = S[a1 + AX]; have = 1;
    } else if (S[a0 + ORDER] || S[a1 + ORDER]) {
      const ax = S[a0 + ORDER] ? S[a0 + AX] : S[a1 + AX];
      if (abs(ax - S[o + P_X]) <= t.reach) { x0 = S[o + P_X]; x1 = ax; have = 1; }
    }
    if (x0 > x1) { const s = x0; x0 = x1; x1 = s; }
    const live = have && !S[o + P_KO] && S[v + CHARGE] >= t.liveMin ? 1 : 0;
    if (live !== S[v + LIVE]) { S[v + LIVE] = live; trait(m, p, 3, live, 0, 0, 0); }
    S[v + LX0] = live ? x0 : 0; S[v + LX1] = live ? x1 : 0;
    if (live) {
      S[v + CHARGE] -= t.drain;
      if (S[v + CHARGE] < 0) S[v + CHARGE] = 0;
      if (S[v + REHIT] === 0 && t.line >= 0 && !S[oq + P_AIR] && !S[oq + P_KO] &&
        traitApi.touches(m, q, x0, 0, x1, t.height)) {
        const res = traitApi.hit(m, p, q, t.line, S[oq + P_X], t.height >> 1);
        if (res) {
          S[v + CHARGE] -= t.cost;
          if (S[v + CHARGE] < 0) S[v + CHARGE] = 0;
          S[v + REHIT] = t.rehit;
          trait(m, p, 4, res, (S[oq + P_X] / 100) | 0, 0, 0);
        }
      }
    }
    // rail shots that pass an anchor step up
    for (let e = 0; e < N_ENTS; e++) {
      const eo = eOff(e);
      if (!S[eo + E_ACTIVE] || S[eo + E_KIND] !== 1 || S[eo + E_OWNER] !== p || (S[eo + E_FLAGS] & 17) || !t.rail[S[eo + E_MOVE]]) continue;
      const ex = S[eo + E_X], nx = ex + S[eo + E_VX];
      for (let k = 0; k < t.max; k++) {
        const a = aOff(p, k);
        if (!S[a + ORDER] || (S[a + AX] - ex) * (S[a + AX] - nx) > 0) continue;
        S[eo + E_VX] = ((S[eo + E_VX] * t.shotPct) / 100) | 0;
        S[eo + E_HITMAX] += t.shotHits;
        S[eo + E_FLAGS] |= 1;
        trait(m, p, 5, e, k, 0, 0);
        break;
      }
    }
    // Field line special: its far edge reaches the nearest anchor ahead within reach
    if (S[o + P_STATE] === ST_ATTACK && S[o + P_MOVE] >= 0 && t.stretch[S[o + P_MOVE]] && !S[oq + P_KO]) {
      const f = S[o + P_FACING], x = S[o + P_X];
      let far = -1;
      for (let k = 0; k < t.max; k++) {
        const a = aOff(p, k);
        if (!S[a + ORDER]) continue;
        const d = (S[a + AX] - x) * f;
        if (d > 0 && d <= t.reach && (far < 0 || d < far)) far = d;
      }
      if (far > 0) {
        const T = m.T[p], H = T.hits, B = T.boxes, io = S[o + P_MOVE] * MV_SIZE, mt = S[o + P_MOVE_T];
        const nh = T.mv[io + MV_NHIT], h0 = T.mv[io + MV_HIT0];
        for (let k = 0; k < nh; k++) {
          const h = h0 + k, ho = h * HT_SIZE;
          if (mt < H[ho + HT_AT] || mt >= H[ho + HT_AT] + H[ho + HT_LEN] || ((S[o + P_HITMASK] >>> H[ho + HT_INDEX]) & 1)) continue;
          const bo = H[ho + HT_BOX0] * 4;
          if (far <= B[bo + 2]) break;                // the anchor is inside the normal box: nothing to stretch
          const n0 = B[bo], y0 = S[o + P_Y] + B[bo + 1], y1 = S[o + P_Y] + B[bo + 3];
          const wx0 = f > 0 ? x + n0 : x - far, wx1 = f > 0 ? x + far : x - n0;
          const nx0 = f > 0 ? x + n0 : x - B[bo + 2], nx1 = f > 0 ? x + B[bo + 2] : x - n0;
          // the normal box is the sim's to land; only the stretched part is ours
          if (traitApi.touches(m, q, nx0, y0, nx1, y1) || !traitApi.touches(m, q, wx0, y0, wx1, y1)) break;
          const res = traitApi.hit(m, p, q, h, f > 0 ? wx0 : wx1, (y0 + y1) >> 1);
          if (res) {
            S[o + P_HITMASK] |= 1 << H[ho + HT_INDEX];
            if (S[o + P_CONTACT] === 0) S[o + P_CONTACT] = res;
            trait(m, p, 6, res, 0, 0, 0);
          }
          break;
        }
      }
    }
  },
};
