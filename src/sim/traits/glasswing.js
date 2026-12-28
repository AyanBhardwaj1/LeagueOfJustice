// League of Justice: Carillon's (id glasswing) trait "Bell-rope". Owner: traits (numbers: combat2,
// data/fighters/glasswing.json trait block; rules._note is the spec).
//
// j.T "Zip up" once per jump: it may start only while zipUsed is 0 (canStart) and sets it to 1. Landing clears it, and
//   so does a wall jump (a new jump).
// 2T "Pitch line": when the line is thrown (its projectile spawns) pitchCd = params.pitchCooldown (180) and counts down
//   1 a frame; the data's requires (pitchCd max 0) keeps the next one back until it is 0. A 2T hit slows the
//   opponent: their walk, dash and jump speeds at params.slowPercent (70) % for params.slowFrames (120) frames
//   (walkPercent and jumpPercent, horizontal only; a partner who tags in is not slowed).
// Wall cling: in a jump (not attacking, not hit), not rising, within params.clingReach (40) cm of a stage wall and
//   holding toward it, she draws in to the wall and sticks, sliding down 1 cm a frame, for up to params.clingMax (90) frames per
//   landing (clingT; only landing resets it, so she may cling again after a wall jump while clingT < 90). While she
//   clings her air actions are given back: air normals and j.236 can come out even after one this jump. Letting go of
//   toward drops her; up or up-away jumps off with params.wallJump [vx, vy] cm/f away from the wall (a new jump).
//   The timers count in real frames (afterPositions), so hit stop doesn't stretch them.
//
// Trait vars (view.p[i].trait):
//   0 zipUsed  1 pitchCd  2 clingT  3 cling (the wall she clings to: -1 left, 1 right, 0 none)
//   4 slowT (frames the opponent stays slowed)  5 slowMember (the slowed member + 1)
// TRAIT events (a = code): 1 zip  2 pitch thrown (b cooldown)  3 slowed (b frames)  4 slow ends
//   5 cling (b side -1/1)  6 cling ends (b reason: 1 let go, 2 time up, 3 attack, hit or landing; a wall jump is 7)
//   7 wall jump (b the wall's side)  8 pitch ready again
import {
  P_X, P_STATE, P_AIR, P_VX, P_VY, P_GRAV, P_BITS, P_FACING, P_HELPLESS, P_LAND_T, P_AIRLOCK, P_JUMP_DIR, P_KO, P_FLY,
  P_MEMBER, P_TRAIT, ST_JUMP, E_MOVE, pOff, eOff,
} from '../layout.js';
import { B_UP, B_LEFT, B_RIGHT, CM, foe, abs, ival, moveId, wallX, trait } from './_util.js';

const ZIP = 0, PITCH = 1, CLING_T = 2, CLING = 3, SLOW_T = 4, SLOW_MEM = 5;
export const VARS = ['zipUsed', 'pitchCd', 'clingT', 'cling', 'slowT', 'slowMember'];
export const EVENTS = ['', 'zip', 'pitch', 'slowed', 'slowEnds', 'cling', 'clingEnds', 'wallJump', 'pitchReady'];

function endCling(m, p, why) {
  const v = pOff(p) + P_TRAIT;
  if (!m.S[v + CLING]) return;
  m.S[v + CLING] = 0;
  trait(m, p, 6, why, 0, 0, 0);
}
function slowed(m, self, p) {
  if (p !== foe(self)) return 100;
  const S = m.S, v = pOff(self) + P_TRAIT;
  return S[v + SLOW_T] > 0 && S[v + SLOW_MEM] === S[pOff(p) + P_MEMBER] + 1 ? m.tc[self].slowPct : 100;
}

export default {
  setup(m, p, F, T) {
    const tr = F.json.trait || {};
    const pr = tr.params || {}, ru = tr.rules || {};
    const wj = Array.isArray(pr.wallJump) ? pr.wallJump : [6, 11];
    m.tc[p] = {
      zip: moveId(T, 'j.T'), pitch: moveId(T, '2T'), once: ru.zipOncePerJump !== false,
      slowPct: ival(pr, 'slowPercent', 70), slowFrames: ival(pr, 'slowFrames', 120),
      cooldown: ival(pr, 'pitchCooldown', 180), clingMax: ival(pr, 'clingMax', 90),
      reach: ival(pr, 'clingReach', 40) * CM, slide: CM,
      wjVx: Math.round(Number(wj[0]) * CM) | 0, wjVy: Math.round(Number(wj[1]) * CM) | 0,
    };
  },
  init(m, p) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    for (let k = 0; k < 16; k++) S[v + k] = 0;
  },
  canStart(m, p, move) {
    const t = m.tc[p];
    return !(move === t.zip && t.once && m.S[pOff(p) + P_TRAIT + ZIP]);
  },
  onMoveStart(m, p, move) {
    const S = m.S, v = pOff(p) + P_TRAIT;
    if (move === m.tc[p].zip) { S[v + ZIP] = 1; trait(m, p, 1, 0, 0, 0, 0); }
  },
  onProjectile(m, p, e) {
    const S = m.S, v = pOff(p) + P_TRAIT, t = m.tc[p];
    if (S[eOff(e) + E_MOVE] === t.pitch) { S[v + PITCH] = t.cooldown; trait(m, p, 2, t.cooldown, 0, 0, 0); }
  },
  onHit(m, a, d, _h, ent) {
    const S = m.S, v = pOff(a) + P_TRAIT, t = m.tc[a];
    if (ent < 0 || S[eOff(ent) + E_MOVE] !== t.pitch || t.slowFrames <= 0) return;
    S[v + SLOW_T] = t.slowFrames;
    S[v + SLOW_MEM] = S[pOff(d) + P_MEMBER] + 1;
    trait(m, a, 3, t.slowFrames, 0, 0, 0);
  },
  walkPercent(m, self, p) { return slowed(m, self, p); },
  jumpPercent(m, self, p) { return slowed(m, self, p); },
  // the wall cling (before physics: the slide is set against this frame's gravity)
  update(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT, t = m.tc[p];
    const side = S[v + CLING];
    if (S[o + P_STATE] !== ST_JUMP || !S[o + P_AIR] || S[o + P_FLY] || S[o + P_KO]) { endCling(m, p, 3); return; }
    const x = S[o + P_X], near = x > 0 ? 1 : -1, bits = S[o + P_BITS];
    const toward = near > 0 ? B_RIGHT : B_LEFT;
    // up or up-away off the wall: a new jump, away from it
    if (side !== 0 && (bits & B_UP) && !(bits & toward)) {
      S[v + CLING] = 0;
      S[o + P_VX] = 0 - side * t.wjVx;
      S[o + P_VY] = t.wjVy;
      S[o + P_HELPLESS] = 0; S[o + P_AIRLOCK] = 0; S[o + P_LAND_T] = 0;
      S[o + P_JUMP_DIR] = (0 - side) === S[o + P_FACING] ? 9 : 7;
      S[v + ZIP] = 0;
      trait(m, p, 7, side, 0, 0, 0);
      return;
    }
    const gap = wallX(m, p) - abs(x);
    // a cling starts once she is no longer rising (else a back jump at the wall would stick on its first frame)
    if (gap <= t.reach && (bits & toward) && S[v + CLING_T] < t.clingMax && (side === near || S[o + P_VY] <= 0)) {
      if (side !== near) { S[v + CLING] = near; trait(m, p, 5, near, 0, 0, 0); }
      S[v + CLING_T]++;
      S[o + P_VX] = near * (gap > 10 * CM ? 10 * CM : (gap > 0 ? gap : 0));
      S[o + P_VY] = S[o + P_GRAV] - t.slide;
      S[o + P_HELPLESS] = 0; S[o + P_LAND_T] = 0;
      return;
    }
    if (side) { S[o + P_VX] = 0; endCling(m, p, S[v + CLING_T] >= t.clingMax ? 2 : 1); }
  },
  afterPositions(m, p) {
    const S = m.S, o = pOff(p), v = o + P_TRAIT;
    if (S[v + PITCH] > 0 && --S[v + PITCH] === 0) trait(m, p, 8, 0, 0, 0, 0);
    if (S[v + SLOW_T] > 0 && --S[v + SLOW_T] === 0) { S[v + SLOW_MEM] = 0; trait(m, p, 4, 0, 0, 0, 0); }
    if (S[v + CLING] && (S[o + P_STATE] !== ST_JUMP || !S[o + P_AIR])) endCling(m, p, 3);
    if (!S[o + P_AIR]) { S[v + ZIP] = 0; S[v + CLING_T] = 0; }
  },
};
