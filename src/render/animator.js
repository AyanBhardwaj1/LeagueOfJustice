// League of Justice: per-fighter animation driver. Owner: anim (animation director).
//
// Reads one fighter's view (prev/now + alpha) and turns it into a solved puppet:
//   1. picks the clip: the move's attack animation (poses.js attackPose, timed on the sim's own frames)
//      or the state pose (statePose) with context gathered from the view (hit height and strength,
//      knockdown kind, wake-up option, throw timing, jump direction, walk and run phases);
//   2. cross-fades on clip changes (in sim frames, so the display is a function of the view);
//   3. adds secondary motion as offsets on top of the pose: torso and head springs kicked by hits and
//      by the pose's own accelerations, hitstop shake, impact squash. Offsets never delay the pose, so a
//      strike is fully out on its first active frame;
//   4. plants the feet: a standing foot stays where it touched the floor while the body moves over it,
//      and takes a quick step when it falls too far behind (no foot sliding in attacks, pushes, settles);
//   5. turns the fighter round over a few frames when the sides swap (cross-ups, jumps over);
//   6. solves the puppet in world space.
// Per-fighter style (data/anims/<id>.json) is compiled once; nothing allocates per frame.

import {
  POSE_N, createPuppet, solvePuppet, toWorld, emitPuppet,
  P_HX, P_HY, P_CPITCH, P_CYAW, P_CROLL, P_NPITCH, P_NYAW, P_SQUASH, P_GLOW,
  P_FLX, P_FLY, P_FLP, P_FRX, P_FRY, P_FRP, P_FLOC, P_KNL, P_KNR, P_FYL, P_FYR,
  P_HLX, P_HLY, P_HLZ, P_HRX, P_HRY, P_HRZ, P_SHL, P_SHR, P_ELL, P_ELR, P_FISTL, P_FISTR, JOINTS,
} from './puppet.js';
import {
  compileMoveAnim, attackPoseAt, ATTACK_FRAME, statePose, mix, copyPose, GAIT_D, RUN_D, runStride, compileStyle, createPoseCtx, STANCE,
  warmPoses,
} from './poses.js';
import { createView } from '../sim/view.js'; // a real player view for the warm-up (read only)
import { clamp, easeOut, smooth } from './mathx.js';

const J_N = 22;
const SPRING_PARAMS = [P_CPITCH, P_CYAW, P_CROLL, P_NPITCH, P_NYAW, P_SQUASH];
const NS = SPRING_PARAMS.length;
const SPRING_K = [420, 300, 380, 260, 240, 700];
const SPRING_C = [26, 22, 24, 18, 18, 30];
const LAG = [0.35, 0.3, 0.3, 0.45, 0.4, 0.25]; // share of each frame's pose change the offset lags behind

const ANK = 0.081;
const INTRO_FRAMES = 90;  // rules.round.introFrames
const WAKE_FRAMES = 16, WAKE_HARD_FRAMES = 18, BACK_ROLL_FRAMES = 30;
const PIVOT_FRAMES = 7;
const STEP_FRAMES = 5;

/** Cross-fade length in sim frames when entering a clip. Hits snap; floors and idles ease. */
function blendFor(state, isAttack) {
  if (isAttack) return 2;
  switch (state) {
    case 'hitHigh': case 'hitLow': case 'hitCrouch': case 'hitAir': case 'wallSplat': case 'block': case 'blockCrouch': return 1;
    case 'knockdown': case 'ko': return 6;
    case 'crumple': return 3;
    case 'walkF': case 'walkB': return 6;
    case 'idle': return 7;
    case 'crouch': case 'guardCrouch': return 3;
    case 'guard': return 3;
    case 'prejump': case 'jump': return 3;
    case 'land': return 2;
    case 'dashF': case 'dashB': return 3;
    case 'wakeup': return 3;
    case 'thrown': case 'throwing': return 3;
    case 'win': case 'lose': return 8;
    case 'tagIn': case 'tagOut': case 'tagLeave': case 'assistIn': case 'assistOut': return 3;
    case 'psych': return 3;
    default: return 5;
  }
}

/** States where planted feet hold their spot on the floor (the rest drive the feet themselves or skid). */
function plantState(state) {
  switch (state) {
    case 'idle': case 'guard': case 'guardCrouch': case 'crouch': case 'attack': case 'land': case 'prejump': case 'psych':
    case 'throwing': case 'throwTech': case 'win': case 'lose': case 'intro': case 'vow': case 'parry': case 'pgWhiff':
    case 'breakaway': return true;
    default: return false;
  }
}
/** States that snap to a new facing instead of turning (being hit, thrown, on the floor). */
function snapFacing(state) {
  switch (state) {
    case 'hitHigh': case 'hitLow': case 'hitCrouch': case 'hitAir': case 'crumple': case 'wallSplat': case 'knockdown':
    case 'wakeup': case 'backRoll': case 'thrown': case 'throwing': case 'ko': case 'throwTech': return true;
    default: return false;
  }
}
function isHit(state) { return state === 'hitHigh' || state === 'hitLow' || state === 'hitCrouch' || state === 'hitAir'; }
function lyingState(state) { return state === 'knockdown' || state === 'ko' || state === 'crumple' || state === 'hitAir' || state === 'wakeup' || state === 'backRoll'; }

// ---------------------------------------------------------------- per-fighter style files

const STYLE_CACHE = new Map(); // id -> parsed data/anims/<id>.json (or null when there is none)
const LIVE = new Set();        // animators waiting for their style file
const SIDES = [null, null]; // the animator on point for each side (throw timing reads the thrower's)

/** Fetch data/anims/<id>.json in the browser (cached). Resolves to the parsed file or null. */
export function loadAnimStyle(id) {
  if (!id) return Promise.resolve(null);
  if (STYLE_CACHE.has(id)) return Promise.resolve(STYLE_CACHE.get(id));
  if (typeof fetch !== 'function' || typeof window === 'undefined') return Promise.resolve(null);
  const url = new URL('../../data/anims/' + id + '.json', import.meta.url);
  return fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
    STYLE_CACHE.set(id, j);
    for (const A of LIVE) if (A.id === id) { restyle(A, j); LIVE.delete(A); }
    return j;
  });
}
/** Load the style files for a list of fighter ids (or fighter jsons) before creating animators. */
export function preloadAnimStyles(list) {
  const ps = [];
  for (const f of list || []) { const id = typeof f === 'string' ? f : f && f.id; if (id) ps.push(loadAnimStyle(id)); }
  return Promise.all(ps);
}
/** Register a style file's contents directly (tests, tools, bundles). */
export function setAnimStyle(id, styleJson) { STYLE_CACHE.set(id, styleJson || null); }

function compileMoves(A, json, style) {
  A.moves.clear();
  const mass = A.P.mass || 1;
  let throwFrames = 30;
  if (json && json.moves) {
    const list = Array.isArray(json.moves) ? json.moves : Object.values(json.moves);
    for (const m of list) {
      A.moves.set(m.id, compileMoveAnim(m, A.P.sc, mass, style));
      if (m.throw && m.throw.frames) throwFrames = m.throw.frames;
    }
  }
  A.throwDur = throwFrames;
  // stand-in for moves the fighter file does not list (stub sims, renamed moves)
  A.fallback = compileMoveAnim({ id: '?', input: '5L', startup: 5, active: 3, recovery: 8 }, A.P.sc, mass, style);
}
function restyle(A, styleJson) {
  A.style = compileStyle(A.json, styleJson);
  A.ctx.style = A.style;
  fitBuild(A);
  compileMoves(A, A.json, A.style);
  A.clip = null;
}

/**
 * The fighter's build, once outside the round: arm length (style.armLength), and for style.hang the fight
 * stance's arms hang to the knees, the knuckles meeting the knee: knees bent, shoulders dropped and rounded
 * forward, wrists a hand's length above the knee (no extra spine stoop: the model carries its own).
 */
function fitBuild(A) {
  const P = A.P, S = A.style;
  if (!(A.upper0 > 0)) { A.upper0 = P.upper; A.fore0 = P.fore; }
  P.upper = A.upper0 * S.armLength; P.fore = A.fore0 * S.armLength;
  const k = S.hang;
  if (!(k > 0)) return;
  const Q = S.STANCE, sc = P.sc, J = P.J, reach = (P.upper + P.fore) * 0.985, hand = 0.045 * P.H;
  Q[P_HY] -= 0.04 * k; Q[P_KNL] += 0.06 * k; Q[P_KNR] += 0.06 * k;
  Q[P_SHL] += 0.09 * k; Q[P_SHR] += 0.08 * k;
  Q[P_ELL] = 0.15 + 0.15 * k; Q[P_ELR] = 0.15 + 0.15 * k; Q[P_FISTL] = 0.8; Q[P_FISTR] = 0.8;
  const hy0 = Q[P_HY];
  for (let it = 0; it < 12; it++) {
    solvePuppet(P, Q);
    let short = 0;
    for (let s = 0; s < 2; s++) {
      const kn = (s === 0 ? JOINTS.J_KNL : JOINTS.J_KNR) * 3, sh = (s === 0 ? JOINTS.J_SHL : JOINTS.J_SHR) * 3;
      const zs = s === 0 ? -1 : 1, ix = s === 0 ? P_HLX : P_HRX;
      // wrist just in front of and outside the knee, a hand's length above it; blend from the old guard by k
      const tx = J[kn] + 0.05 * sc, ty = J[kn + 1] + hand, tz = J[kn + 2] + zs * 0.07 * sc;
      // the chest's translation is added back by the solver (P_HFOL): take it out of the target
      const ch = JOINTS.J_CHEST * 3, fol = Q[35];
      const cdx = (J[ch] - 0.004 * P.H) * fol, cdy = (J[ch + 1] - (P.pelvisY + 0.195 * P.H)) * fol, cdz = J[ch + 2] * fol;
      const qx = (tx - cdx) / sc, qy = (ty - cdy) / sc, qz = (tz - cdz) / sc;
      if (it === 0) { A.hang0[s * 3] = Q[ix]; A.hang0[s * 3 + 1] = Q[ix + 1]; A.hang0[s * 3 + 2] = Q[ix + 2]; }
      Q[ix] = A.hang0[s * 3] + (qx - A.hang0[s * 3]) * k; Q[ix + 1] = A.hang0[s * 3 + 1] + (qy - A.hang0[s * 3 + 1]) * k;
      Q[ix + 2] = A.hang0[s * 3 + 2] + (qz - A.hang0[s * 3 + 2]) * k;
      const dx = tx - J[sh], dy = ty - J[sh + 1], dz = tz - J[sh + 2];
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) > reach) short = 1;
    }
    // out of reach: sink a little lower into the knees and try again
    if (short && Q[P_HY] > hy0 - 0.03) { Q[P_HY] -= 0.01; Q[P_KNL] += 0.01; Q[P_KNR] += 0.01; } else if (it > 1) break;
  }
}

/**
 * Create the animator for one fighter. json = data/fighters/<id>.json (or null), slot = 0..3,
 * styleJson = data/anims/<id>.json contents (optional: loaded and cached automatically in the browser).
 */
export function createAnimator(json, slot, styleJson) {
  const body = (json && json.body) || null;
  const P = createPuppet(body, slot);
  P.scale = 1.5; P.scale = 1; // size factor (setAnimatorScale); seeded with a fraction so the field holds a double, set here so the puppet's shape never changes mid-round
  const id = (json && json.id) || '';
  let sj = styleJson;
  if (sj === undefined && STYLE_CACHE.has(id)) sj = STYLE_CACHE.get(id);
  const style = compileStyle(json, sj || null);
  const jump = (json && json.jump) || {};
  const dash = (json && json.dash) || {};
  const tp = (json && json.trait && json.trait.params) || {};
  const A = {
    P, moves: new Map(), slot, fallback: null, json, id, style,
    target: new Float32Array(POSE_N), disp: new Float32Array(POSE_N), from: new Float32Array(POSE_N), out: new Float32Array(POSE_N),
    prevDisp: new Float32Array(POSE_N),
    blendStart: 0, blendDur: 1, clip: null, lastState: null, prevState: null, stateStart: 0, lastFrame: -1, act: 0, now: 0, rootX: 0,
    hitstunMax: 1, blockstunMax: 1, hitStrength: 1, hitY: 0.8, hitSpin: 0, hitCount: 0, hitFlags: 0, counter: 0, launch: 0,
    faceDown: 0, hardDown: 0, wake: 0, koFrom: 0, loseFrom: 0, jumpDir: 0, winCount: 0,
    flyLean: 0, feintAt: -1, feintRec: tp.feintRecovery > 0 ? tp.feintRecovery : 6, upper0: 0, fore0: 0, hang0: new Float32Array(6),
    walkPhase: 0, dashPhase: 0, lastX: 0, hasX: false, lastPivotFacing: 0,
    sv: new Float32Array(NS), sp: new Float32Array(NS), springInit: false,
    shakeAmp: 0, flash: 0, glow: 0, ev: new Float32Array(EV_MAX * 4), evN: 0,
    // foot planting: [lead, rear] locked world x, step progress, step start
    lockOn: new Uint8Array(2), lockX: new Float64Array(2), stepT: new Float32Array(2), stepFrom: new Float64Array(2), authPrev: new Float64Array(2),
    footInit: false,
    // turnaround
    pivotStart: -100, pivotFacing: 0,
    jumpDur: (jump.frames || 42), dashF: (dash.forward && dash.forward[0]) || 18, dashB: (dash.back && dash.back[0]) || 22,
    throwDur: 30, wakeDur: WAKE_FRAMES, intro: INTRO_FRAMES, throwM: null,
    ctx: createPoseCtx(style),
    worldX: 0, worldY: 0, worldZ: 0, facing: 1, side: slot & 1, scale: 1, scaleTo: 1,
  };
  A.ctx.sc = P.sc;
  fitBuild(A);
  compileMoves(A, json, style);
  if (slot === 0 || slot === 1) SIDES[slot] = A;
  if (sj === undefined && id) { LIVE.add(A); loadAnimStyle(id); }
  if (!WARMED) warmAnimator(json, style);
  return A;
}

let WARMED = false;
/**
 * Once per page, at the first createAnimator: run a throwaway animator through every state, a few moves,
 * hits, hitstop, a side swap and a teleport, and every move through its phases, so V8 has type feedback
 * for every branch before it optimises (see warmPoses). A few milliseconds.
 */
function warmAnimator(json, style) {
  WARMED = true;
  warmPoses();
  const A = createAnimator(json, 3, null);
  for (const M of A.moves.values()) {
    const fr = [0.5, M.at0 - M.strikeT - 0.5, M.at0 - 0.5, M.at0 + 0.25, M.lastEnd - 0.5, M.lastEnd + 0.5, M.total - 0.5, M.total + 1.5];
    for (let i = 0; i < fr.length; i++) { ATTACK_FRAME[0] = fr[i]; attackPoseAt(A.target, M); }
  }
  const V = createView(), pv = V.p[0], nv = V.p[1];
  const F = new Float64Array(6);
  const moves = [...A.moves.keys()];
  const throwId = moves.find((k) => { const M = A.moves.get(k); return M && M.throwFrames > 0; }) || '';
  const seq = ['intro', 'idle', 'walkF', 'walkB', 'dashF', 'idle', 'dashB', 'prejump', 'jump', 'land', 'crouch', 'guard', 'guardCrouch',
    'block', 'blockCrouch', 'attack', 'idle', 'hitstun', 'hitHigh', 'hitLow', 'hitCrouch', 'hitAir', 'wallSplat', 'crumple', 'knockdown',
    'wakeup', 'knockdown', 'backRoll', 'wakeup', 'throwing', 'thrown', 'throwTech', 'breakaway', 'pgWhiff', 'parry', 'attack', 'ko', 'win',
    'lose', 'vow', 'tagIn', 'tagLeave', 'assistIn', 'assistOut', 'partner', 'feint', 'fly', 'idle', 'feint', 'off', 'idle'];
  let frame = 1, x = 0;
  for (let si = 0; si < seq.length; si++) {
    const pseudo = seq[si], st = pseudo === 'feint' ? 'attack' : pseudo === 'fly' ? 'jump' : pseudo;
    const mv = st === 'attack' ? moves[(si * 7) % Math.max(moves.length, 1)] || '' : st === 'throwing' ? throwId : '';
    const M = mv ? A.moves.get(mv) : null;
    const len = M ? Math.min(M.total + 2, 40) : 10;
    if (st === 'hitHigh' || st === 'hitAir' || st === 'block') animHit(A, si % 4, 120 + si * 3, st === 'block', si & 1 ? 1 | 4 : 16);
    if (st === 'attack') animConnect(A, 2);
    for (let f = 0; f < len; f++) {
      pv.x = nv.x; pv.y = nv.y; pv.state = nv.state; pv.stateFrame = nv.stateFrame; pv.move = nv.move; pv.moveFrame = nv.moveFrame;
      nv.state = st; nv.stateFrame = f; nv.move = mv; nv.moveFrame = mv ? f + 1 : 0;
      nv.movePhase = !M ? '' : f + 1 < M.at0 ? 'startup' : f + 1 < M.lastEnd ? 'active' : 'recovery';
      x += st === 'walkF' ? 0.031 : st === 'walkB' ? -0.027 : st === 'dashF' || st === 'tagIn' ? 0.113 : st === 'dashB' ? -0.09 : 0;
      if (si === 30 && f === 0) x += 2.5; // teleport
      nv.x = x; nv.vx = 0.013 * (si % 3 - 1); nv.vy = st === 'jump' || st === 'hitAir' || st === 'assistIn' ? 0.12 - f * 0.017 : 0;
      nv.y = nv.vy !== 0 ? 0.4 + f * 0.01 : 0; nv.airborne = nv.vy !== 0;
      nv.facing = si > 20 && si < 34 ? -1 : 1;
      nv.hitstun = st.startsWith('hit') ? 14 - f : 0; nv.blockstun = st.startsWith('block') ? 10 - f : 0;
      nv.hitstopSelf = f < 3 && (st === 'hitHigh' || st === 'block') ? 3 - f : 0;
      nv.wakeIn = st === 'knockdown' ? 50 - f : 0; nv.wakeOption = si % 4; nv.knockdown = st === 'knockdown';
      nv.feinted = pseudo === 'feint' && f > 3; nv.flying = pseudo === 'fly';
      if (nv.flying) { nv.vx = 0.07 * Math.sin(f * 0.4); nv.vy = 0.01 * ((f % 3) - 1); nv.y = 1.2; nv.airborne = true; }
      F[0] = (f % 4) * 0.25 + 0.125; F[1] = frame / 60; F[2] = 1 / 60 + (f & 1) * 0.002; F[3] = 0.25; F[4] = 0; F[5] = -0.5;
      updateAnimatorF(A, pv, nv, F, frame, f === 5 && si === 15);
      frame++;
    }
  }
}

/**
 * Grow or shrink the fighter (e.g. Caber's temper: 1 + 0.1 * tier). The animator eases to it over about
 * 20 frames and scales the solved body about the floor under it, reach included; A.scale is the current
 * value, for the mesh and capsule radii. Call when the value changes.
 */
export function setAnimatorScale(A, k) { A.scaleTo = k > 0.2 ? (k < 3 ? k : 3) : 0.2; }

/** Tell the animator which side it fights for and whether it is on point (call on every tag swap). */
export function setAnimatorSlot(A, side, onPoint) {
  A.side = side & 1;
  if (onPoint !== false) SIDES[A.side] = A;
}

// Hit events are queued and applied at the next update: they arrive rarely, so their code would run
// unoptimised, where every number computed is boxed. The queue store is garbage-free in any tier.
const EV_MAX = 8;
/** React to a hit or block landing on this fighter (from events). flags: 1 counter, 4 launch, 8 wall, 16 down, 64 super. */
export function animHit(A, strength, hitYcm, blocked, flags) {
  const n = A.evN;
  if (n >= EV_MAX) return;
  const E = A.ev, k = n * 4;
  E[k] = blocked ? 2 : 1; E[k + 1] = strength; E[k + 2] = hitYcm; E[k + 3] = flags | 0;
  A.evN = n + 1;
}
/** The attacker's own recoil when its hit connects. */
export function animConnect(A, strength) {
  const n = A.evN;
  if (n >= EV_MAX) return;
  const E = A.ev, k = n * 4;
  E[k] = 3; E[k + 1] = strength; E[k + 2] = 0; E[k + 3] = 0;
  A.evN = n + 1;
}
const TP = new Float32Array(POSE_N); // scratch

const UF = new Float64Array(6); // scratch for the updateAnimator wrapper

/**
 * Advance and pose one fighter. pv/nv = this fighter's prev/now view entry (a player view or a tag
 * partner view), frame = view.frame, globalStop = view.hitstop > 0, t = seconds, dt = render seconds,
 * (ox, oy, oz) = area origin in metres. Prefer updateAnimatorF in a per-frame loop: numbers passed as
 * arguments to a function V8 does not inline are boxed (garbage every frame).
 */
export function updateAnimator(A, pv, nv, alpha, frame, globalStop, t, dt, ox, oy, oz) {
  UF[0] = alpha; UF[1] = t; UF[2] = dt; UF[3] = ox; UF[4] = oy; UF[5] = oz;
  updateAnimatorF(A, pv, nv, UF, frame, globalStop);
}

/** updateAnimator with the numbers in a Float64Array F = [alpha, t, dt, ox, oy, oz] (no garbage). */
export function updateAnimatorF(A, pv, nv, F, frame, globalStop) {
  const alpha = F[0], t = F[1], dt = F[2], ox = F[3], oy = F[4], oz = F[5];
  // ---- queued hit events (written out here: a helper this rarely called would run unoptimised)
  if (A.evN > 0) {
    const E = A.ev, sp = A.sp;
    for (let i = 0; i < A.evN; i++) {
      const k = i * 4, kind = E[k];
      const s = Math.min(Math.max(E[k + 1], 0), 4);
      if (kind === 3) { sp[0] += 1.5 + s * 1.2; sp[5] -= 0.25 + s * 0.18; continue; }
      const flags = E[k + 3] | 0;
      A.hitStrength = s;
      A.hitY = Math.min(Math.max((E[k + 2] / 100) / A.P.H, 0), 1.2);
      A.hitSpin = (flags & 64) ? 1 : 0;
      A.hitFlags = flags;
      A.counter = (flags & 1) ? 1 : 0;
      A.launch = (flags & 4) ? 1 : 0;
      A.hitCount++;
      if (kind === 2) {
        sp[0] -= 2 + s * 1.5; sp[3] -= 3 + s * 2;
        A.shakeAmp = 0.006 + s * 0.003;
      } else {
        A.flash = 1;
        // whip: chest and head snap away from the blow (plays out once hitstop ends)
        const high = A.hitY > 0.66;
        const side = (A.hitCount & 1) ? 1 : -1;
        sp[0] += high ? -(6 + s * 4) : (5 + s * 4);
        sp[3] += high ? -(10 + s * 6) : (6 + s * 3);
        sp[1] += side * (3 + s * 2);
        sp[4] += side * (5 + s * 3);
        sp[5] -= 0.5 + s * 0.35;
        A.shakeAmp = 0.012 + s * 0.007 + (A.counter ? 0.006 : 0);
      }
    }
    A.evN = 0;
  }
  let state = nv.state || 'idle';
  if (state === 'hitstun') state = nv.airborne ? 'hitAir' : 'hitHigh';
  const ownStop = nv.hitstopSelf > 0;
  const frozen = globalStop || ownStop;
  const facing = nv.facing < 0 ? -1 : 1;

  // ---- sim-frame clock (frozen frames do not count) and state bookkeeping
  if (frame !== A.lastFrame) {
    const df = A.lastFrame >= 0 ? frame - A.lastFrame : 0;
    if (!frozen && df > 0 && df < 600) A.act += df;
    if (state !== A.lastState) enterState(A, state, A.lastState, nv, facing, frame);
    else if (frozen && df > 0) A.stateStart += df;
    A.lastFrame = frame;
  }
  A.lastState = state;
  const now = A.act + (frozen ? 0 : alpha);
  A.now = now;

  // interpolated position
  let x = nv.x, y = nv.y;
  if (pv && pv !== nv) {
    const dx = nv.x - pv.x;
    if (dx < 1.5 && dx > -1.5) x = pv.x + dx * alpha;
    const dy = nv.y - pv.y;
    if (dy < 1.5 && dy > -1.5) y = pv.y + dy * alpha;
  }

  // walk and run phases: signed body-space distance travelled (feet stay planted while the body moves)
  if (A.hasX) {
    const d = (x - A.lastX) * facing;
    if (d > 0.4 || d < -0.4) A.footInit = false; // teleport (round reset, side swap): re-plant
    if (d < 0.5 && d > -0.5) {
      if (state === 'walkF' || state === 'walkB') A.walkPhase += d / (GAIT_D * A.style.stride * A.P.sc);
      else if (state === 'dashF' || state === 'tagIn') A.dashPhase += (d < 0 ? -d : d) / (RUN_D * runStride(A.style, state) * A.P.sc);
    }
  }
  A.lastX = x; A.hasX = true;

  // ---- clip: the move's animation while a move runs, otherwise the state pose
  const inMove = nv.move && (nv.movePhase || nv.moveFrame > 0) && state !== 'throwing' && state !== 'thrown';
  // a feinted move stops showing its strike: the 'psych' pose takes over until the move's short recovery ends
  const feint = inMove && nv.feinted === true;
  if (!feint) A.feintAt = -1;
  else if (A.feintAt < 0) A.feintAt = pv && pv.move === nv.move && pv.moveFrame < nv.moveFrame ? pv.moveFrame : nv.moveFrame;
  const M = inMove && !feint ? (A.moves.get(nv.move) || A.fallback) : undefined;
  if (feint) state = 'psych';
  else if (!M && state === 'attack') state = 'idle';
  // trait flight: the body leans into its travel (eased)
  {
    let lt = 0;
    if (nv.flying === true) { lt = (nv.vx || 0) * facing * 20; lt = lt > 1 ? 1 : lt < -1 ? -1 : lt; }
    A.flyLean += (lt - A.flyLean) * (1 - Math.exp(-(dt > 0.05 ? 0.05 : dt) * 6));
  }
  const clip = M || state;
  if (clip !== A.clip) {
    copyPose(A.from, A.disp);
    A.blendStart = now;
    A.blendDur = blendFor(state, !!M);
    if (A.clip === null) A.blendDur = 0;
    A.clip = clip;
  }

  // frames in the state (fractional)
  let ts;
  if (typeof nv.stateFrame === 'number' && pv && pv.state === nv.state && typeof pv.stateFrame === 'number' && pv.stateFrame <= nv.stateFrame) {
    ts = pv.stateFrame + (nv.stateFrame - pv.stateFrame) * (frozen ? 1 : alpha);
  } else if (typeof nv.stateFrame === 'number') ts = nv.stateFrame;
  else ts = Math.max(0, frame - A.stateStart - 1 + (frozen ? 0 : alpha));

  if (M) {
    let f = nv.moveFrame;
    if (!frozen && pv && pv.move === nv.move && pv.moveFrame <= nv.moveFrame) f = pv.moveFrame + (nv.moveFrame - pv.moveFrame) * alpha;
    ATTACK_FRAME[0] = f; attackPoseAt(A.target, M);
  } else {
    const c = A.ctx;
    c.t = t; c.ts = ts; c.vy = nv.vy || 0; c.walk = A.walkPhase; c.dash = A.dashPhase;
    c.walkDir = state === 'walkB' ? -1 : state === 'walkF' ? 1 : 0;
    c.hitY = A.hitY; c.strength = A.hitStrength; c.spin = A.hitSpin; c.back = 0; c.dur = 0; c.prog = 0;
    c.counter = A.counter; c.launch = A.launch; c.alt = A.hitCount; c.faceDown = A.faceDown; c.hard = A.hardDown;
    c.wake = A.wake; c.from = 0; c.slam = 0; c.atFrac = 0.88; c.variant = state === 'win' && (A.winCount & 1) === 0 ? 1 : 0;
    c.fly = nv.flying === true ? 1 : 0; c.lean = A.flyLean; c.air = nv.airborne ? 1 : 0;
    switch (state) {
      case 'jump': c.dur = A.jumpDur; c.walkDir = A.jumpDir; break;
      case 'dashF': c.dur = A.dashF; break;
      case 'dashB': c.dur = A.dashB; break;
      case 'hitHigh': case 'hitLow': case 'hitCrouch': c.prog = Math.min(Math.max(1 - ((nv.hitstun | 0) - (frozen ? 0 : alpha)) / A.hitstunMax, 0), 1); break;
      case 'block': case 'blockCrouch': c.prog = Math.min(Math.max(1 - ((nv.blockstun | 0) - (frozen ? 0 : alpha)) / A.blockstunMax, 0), 1); break;
      case 'wakeup': c.dur = A.wakeDur; break;
      case 'backRoll': c.dur = BACK_ROLL_FRAMES; break;
      case 'ko': c.from = A.koFrom; break;
      case 'lose': c.from = A.loseFrom; break;
      case 'throwing': {
        const T = A.throwM;
        c.dur = T && T.throwFrames ? T.throwFrames : A.throwDur;
        c.atFrac = T && T.throwFrames ? Math.min(Math.max(T.throwAt / T.throwFrames, 0.3), 0.97) : 0.88;
        c.back = T && T.throwBack ? 1 : 0; c.slam = T && T.throwSlam ? 1 : 0;
        break;
      }
      case 'thrown': {
        // timing from the thrower's animator when it is the opposing slot
        const O = SIDES[1 - A.side];
        const T = O && O.lastState === 'throwing' ? O.throwM : null;
        c.dur = T && T.throwFrames ? T.throwFrames : A.throwDur + 2;
        c.atFrac = T && T.throwFrames ? Math.min(Math.max(T.throwAt / T.throwFrames, 0.3), 0.97) : 0.9;
        break;
      }
      case 'intro': c.dur = A.intro; break;
      case 'tagOut': case 'tagLeave': c.dur = 24; break;
      case 'assistOut': c.dur = 18; break;
      case 'psych': { const q = (nv.moveFrame + (frozen ? 0 : alpha) - 1 - A.feintAt) / A.feintRec; c.prog = q < 0 ? 0 : q > 1 ? 1 : q; break; }
      default: break;
    }
    statePose(A.target, state, c);
  }

  // touching down: the feet meet the floor on the landing frame instead of fading down to it
  if (now - A.blendStart < 0.001 && A.from[P_FLOC] > 0.3 && A.target[P_FLOC] < 0.3 && !nv.airborne && (nv.y || 0) < 0.02) {
    for (let i = P_FLX; i <= P_FRP; i++) A.from[i] = A.target[i];
    A.from[P_FLOC] = A.target[P_FLOC];
    A.from[P_KNL] = A.target[P_KNL]; A.from[P_KNR] = A.target[P_KNR];
    A.from[P_FYL] = A.target[P_FYL]; A.from[P_FYR] = A.target[P_FYR];
  }
  // ---- cross-fade (frozen frames do not advance it, so the impact pose holds)
  const bw = A.blendDur > 0 ? Math.min(Math.max((now - A.blendStart) / A.blendDur, 0), 1) : 1;
  if (bw >= 1) copyPose(A.disp, A.target);
  else {
    const u = 1 - bw, e = 1 - u * u, D = A.disp, Fr = A.from, Tg = A.target;
    for (let i = 0; i < POSE_N; i++) D[i] = Fr[i] + (Tg[i] - Fr[i]) * e;
  }
  guardNaN(A.disp, A.target);

  // ---- secondary motion: spring offsets on top of the pose (kicked by hits and by the pose's own changes)
  const out = A.out;
  copyPose(out, A.disp);
  if (!A.springInit) { for (let i = 0; i < NS; i++) { A.sv[i] = 0; A.sp[i] = 0; } copyPose(A.prevDisp, A.disp); A.springInit = true; }
  if (!frozen && dt > 0) {
    const h = Math.min(dt, 1 / 30);
    const steps = h > 1 / 90 ? 2 : 1;
    const hs = h / steps;
    for (let i = 0; i < NS; i++) {
      const pi = SPRING_PARAMS[i];
      let d = A.disp[pi] - A.prevDisp[pi];
      if (d > 0.6 || d < -0.6) d = 0; // clip changes and big flips: no lag
      A.sv[i] -= d * LAG[i];
      for (let s = 0; s < steps; s++) {
        A.sp[i] += (-SPRING_K[i] * A.sv[i] - SPRING_C[i] * A.sp[i]) * hs;
        A.sv[i] += A.sp[i] * hs;
      }
      if (A.sv[i] > 0.6) A.sv[i] = 0.6; else if (A.sv[i] < -0.6) A.sv[i] = -0.6;
    }
    copyPose(A.prevDisp, A.disp);
  }
  for (let i = 0; i < NS; i++) out[SPRING_PARAMS[i]] += A.sv[i];

  // hitstop shake: the defender vibrates while frozen
  let shake = 0;
  if (ownStop && A.shakeAmp > 0) shake = ((frame & 1) ? 1 : -1) * A.shakeAmp * Math.min(Math.max(nv.hitstopSelf / 6, 0.35), 1);
  if (!ownStop) A.shakeAmp *= Math.exp(-dt * 8);
  out[P_HX] += shake / A.P.sc;

  if (!frozen) A.flash = Math.max(0, A.flash - dt * 9);
  A.glow = out[P_GLOW];

  // ---- turnaround: when the sides swap, turn through half a circle over a few frames
  if (A.pivotFacing === 0) A.pivotFacing = facing;
  if (facing !== A.pivotFacing) {
    A.pivotFacing = facing;
    if (!snapFacing(state) && !lyingState(state)) A.pivotStart = now; else A.pivotStart = -100;
    A.footInit = false; // feet re-plant after a turn
  }
  const pv01 = (now - A.pivotStart) / PIVOT_FRAMES;
  const pivoting = pv01 >= 0 && pv01 < 1;
  if (pivoting) {
    // a small hop on the turn
    const hop = Math.sin(pv01 * Math.PI) * 0.035;
    out[P_HY] += hop * 0.5; out[P_FLY] += hop; out[P_FRY] += hop * 1.2;
  }

  // ---- foot planting
  A.rootX = ox + x;
  plantFeet(A, out, state, facing, frozen, pivoting, M);

  solvePuppet(A.P, out);
  if (pivoting) {
    // the chest turns through the camera side: rotate the solved body (joints and frames) about the
    // vertical through the pelvis. Written out here: this rare path must not pass numbers to a helper.
    const e = pv01 * pv01 * (3 - 2 * pv01);
    const a = -Math.PI * (1 - e);
    const cs = Math.cos(a), sn = Math.sin(a);
    const P = A.P, J = P.J;
    const px = J[3], pz = J[5];
    for (let j = 0; j < J_N; j++) {
      const k = j * 3;
      const dx = J[k] - px, dz = J[k + 2] - pz;
      J[k] = px + dx * cs + dz * sn;
      J[k + 2] = pz - dx * sn + dz * cs;
    }
    for (let fi = 0; fi < 4; fi++) {
      const R = fi === 0 ? P.Rp : fi === 1 ? P.Rw : fi === 2 ? P.Rc : P.Rh;
      for (let col = 0; col < 3; col++) {
        const o = col * 3, rx = R[o], rz = R[o + 2];
        R[o] = rx * cs + rz * sn; R[o + 2] = -rx * sn + rz * cs;
      }
    }
  }
  // size change (setAnimatorScale): eased, then the whole solved body scales about the floor under the root
  if (A.scale !== A.scaleTo) {
    const d = A.scaleTo - A.scale;
    A.scale = d < 0.0005 && d > -0.0005 ? A.scaleTo : A.scale + d * (1 - Math.exp(-(dt > 0.05 ? 0.05 : dt) * 9));
  }
  A.P.scale = A.scale; // the skinned mesh reads it (P.J below is already scaled by it)
  if (A.scale !== 1) {
    const J = A.P.J, k = A.scale;
    for (let i = 0; i < J_N * 3; i++) J[i] *= k;
  }
  toWorld(A.P, A.rootX, oy + y, oz, facing);
  A.worldX = ox + x; A.worldY = oy + y; A.worldZ = oz; A.facing = facing;
}

/** Bookkeeping on a state change: what the next state's pose needs to know about how it started. */
function enterState(A, state, prev, nv, facing, frame) {
  A.prevState = prev;
  A.stateStart = frame;
  if (isHit(state)) {
    A.hitstunMax = Math.max(nv.hitstun | 0, 1);
    if (!isHit(prev)) A.hitCount = A.hitCount & 1; // keep alternating sides within one combo
  } else if (state === 'block' || state === 'blockCrouch') A.blockstunMax = Math.max(nv.blockstun | 0, 1);
  else if (state === 'jump' || state === 'prejump') {
    const v = (nv.vx || 0) * facing;
    A.jumpDir = v > 0.001 ? 1 : v < -0.001 ? -1 : state === 'prejump' ? 0 : A.jumpDir;
  } else if (state === 'knockdown') {
    A.faceDown = prev === 'crumple' ? 1 : 0;
    A.hardDown = (nv.wakeIn | 0) > 45 || (A.hitFlags & 16) && A.hitStrength >= 3 ? 1 : 0;
    A.wakeDur = A.hardDown ? WAKE_HARD_FRAMES : WAKE_FRAMES;
  } else if (state === 'wakeup') {
    A.wake = prev === 'backRoll' ? 3 : (nv.wakeOption | 0);
    if (A.wake === 3) A.faceDown = 0;
  } else if (state === 'ko') {
    A.koFrom = prev === 'knockdown' || prev === 'hitAir' || prev === 'crumple' || prev === 'wakeup' || prev === 'wallSplat' ? 0 : 1;
    if (prev !== 'crumple' && prev !== 'knockdown') A.faceDown = 0;
  } else if (state === 'lose') {
    A.loseFrom = prev === 'ko' || prev === 'knockdown' ? 2 : 0;
  } else if (state === 'win') {
    A.winCount = (A.winCount + 1) | 0;
  } else if (state === 'throwing') {
    A.throwM = nv.move ? A.moves.get(nv.move) || null : null;
  } else if (state === 'dashF' || state === 'tagIn') A.dashPhase = 0; // the run starts from the fighting stance
  if (!isHit(state) && state !== 'hitAir' && state !== 'wallSplat' && state !== 'crumple' && state !== 'knockdown' && state !== 'ko') {
    A.counter = 0; A.launch = 0;
  }
}

function guardNaN(p, fallback) {
  let bad = false;
  for (let i = 0; i < POSE_N; i++) if (p[i] !== p[i]) { bad = true; break; }
  if (!bad) return;
  for (let i = 0; i < POSE_N; i++) { const v = fallback[i]; p[i] = v === v ? v : STANCE[i]; }
}

/**
 * Keep grounded feet planted. Each foot locks its world x when it touches down and stays there while the
 * body moves over it (root motion, lunges, pushback, the pose shifting its weight). When the pose wants the
 * foot more than a short distance away, the foot takes a quick lifted step there; small leftovers are
 * tidied by a settle step after a moment of calm. Lifted feet (kicks, hops) follow the pose.
 */
function plantFeet(A, out, state, facing, frozen, pivoting, M) {
  const sc = A.P.sc, rootX = A.rootX, now = A.now;
  const enable = plantState(state) && !pivoting && out[P_FLOC] < 0.02 && !(M && M.air);
  if (!enable) { A.footInit = false; return; }
  const limit = 0.11 * sc, settle = 0.035 * sc;
  const calm = !M && state !== 'land' && state !== 'prejump';
  for (let s = 0; s < 2; s++) {
    const ix = s === 0 ? P_FLX : P_FRX;
    const auth = rootX + facing * out[ix] * sc; // where the pose puts the foot this frame (world)
    const lifted = out[ix + 1] > ANK + 0.025;
    if (!A.footInit || lifted) {
      A.lockX[s] = auth; A.lockOn[s] = lifted ? 0 : 1; A.stepT[s] = -1; A.authPrev[s] = now;
      continue;
    }
    if (A.stepT[s] >= 0) {
      // stepping: travel from where it was to the pose's spot, lifted in an arc
      const u = Math.min(Math.max((now - A.stepT[s]) / STEP_FRAMES, 0), 1);
      const e = u * u * (3 - 2 * u);
      const wx = A.stepFrom[s] + (auth - A.stepFrom[s]) * e;
      out[ix] = (wx - rootX) * facing / sc;
      out[ix + 1] += Math.sin(u * Math.PI) * 0.07;
      out[ix + 3] += Math.sin(u * Math.PI) * (s === 0 ? 0.3 : -0.4);
      if (u >= 1) { A.stepT[s] = -1; A.lockX[s] = auth; A.authPrev[s] = now; }
      continue;
    }
    const err = auth - A.lockX[s];
    const ae = err < 0 ? -err : err;
    const o = 1 - s;
    const otherFree = A.stepT[o] < 0 || now - A.stepT[o] > STEP_FRAMES * 0.5;
    if (!frozen && ((ae > limit && (otherFree || ae > limit * 2)) || (calm && ae > settle && otherFree && now - A.authPrev[s] > 12))) {
      // the body has moved off the foot, or the stance wants it elsewhere: step
      A.stepT[s] = now; A.stepFrom[s] = A.lockX[s];
    }
    out[ix] = (A.lockX[s] - rootX) * facing / sc;
  }
  A.footInit = true;
  // feet never cross through each other on the floor
  if (out[P_FLX] < out[P_FRX] + 0.06) out[P_FLX] = out[P_FRX] + 0.06;
}

export function emitAnimator(A, Bb, Cb) {
  emitPuppet(A.P, Bb, Cb, A.glow, A.flash * 0.6);
}
