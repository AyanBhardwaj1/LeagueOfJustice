// League of Justice: per-fighter animation driver. Owner: render.
// Reads one fighter's view (prev/now + alpha), picks the clip (attack anim or state pose), cross-fades
// on clip changes, layers spring follow-through on the torso and head, hitstop shake and hit flash,
// then solves the puppet. Allocation-free after createAnimator().

import {
  POSE_N, createPuppet, solvePuppet, toWorld, emitPuppet,
  P_CPITCH, P_CYAW, P_CROLL, P_NPITCH, P_NYAW, P_SQUASH, P_GLOW, P_HX,
} from './puppet.js';
import { compileMoveAnim, attackPose, statePose, mix, copyPose, GAIT_D } from './poses.js';
import { clamp, easeOut } from './mathx.js';

const SPRING_PARAMS = [P_CPITCH, P_CYAW, P_CROLL, P_NPITCH, P_NYAW, P_SQUASH];
const NS = SPRING_PARAMS.length;

/** Cross-fade length (seconds) when entering a clip. Hits snap; floors and idles ease. */
function blendFor(state, isAttack) {
  if (isAttack) return 0.034;
  switch (state) {
    case 'hitHigh': case 'hitLow': case 'hitCrouch': case 'hitAir': case 'wallSplat': case 'block': case 'blockCrouch': return 0.012;
    case 'knockdown': case 'ko': return 0.16;
    case 'crumple': return 0.05;
    case 'walkF': case 'walkB': return 0.12;
    case 'idle': return 0.1;
    case 'crouch': case 'guardCrouch': return 0.06;
    case 'guard': return 0.05;
    case 'prejump': case 'jump': return 0.05;
    case 'land': return 0.03;
    case 'dashF': case 'dashB': return 0.04;
    case 'wakeup': return 0.05;
    case 'thrown': case 'throwing': return 0.05;
    default: return 0.08;
  }
}

export function createAnimator(json, slot) {
  const body = (json && json.body) || null;
  const P = createPuppet(body, slot);
  const moves = new Map();
  const mass = (body && body.mass) || 1;
  let throwFrames = 30;
  if (json && json.moves) {
    for (const m of json.moves) {
      moves.set(m.id, compileMoveAnim(m, P.sc, mass));
      if (m.throw && m.throw.frames) throwFrames = m.throw.frames;
    }
  }
  // stand-in for moves the fighter file does not list (stub sims, renamed moves)
  const fallback = compileMoveAnim({ id: '?', input: '5L', startup: 5, active: 3, recovery: 8 }, P.sc, mass);
  const jump = (json && json.jump) || {};
  const dash = (json && json.dash) || {};
  return {
    P, moves, slot, fallback,
    id: (json && json.id) || '',
    target: new Float32Array(POSE_N), disp: new Float32Array(POSE_N), from: new Float32Array(POSE_N), out: new Float32Array(POSE_N),
    blendT: 1, blendDur: 0.1, clip: null, lastState: null, stateStart: 0, lastFrame: -1,
    hitstunMax: 1, blockstunMax: 1, hitStrength: 1, hitY: 0.8, hitSpin: 0,
    walkPhase: 0, lastX: 0, hasX: false,
    sv: new Float32Array(NS), sp: new Float32Array(NS), springInit: false,
    shakeAmp: 0, flash: 0, glow: 0,
    jumpDur: (jump.frames || 42), dashF: (dash.forward && dash.forward[0]) || 18, dashB: (dash.back && dash.back[0]) || 22,
    throwDur: throwFrames, wakeDur: 24, intro: 150,
    jumpDir: 0,
    ctx: { t: 0, ts: 0, dur: 0, vy: 0, walk: 0, walkDir: 0, hitY: 0.8, strength: 1, prog: 0, spin: 0, back: 0, sc: P.sc },
    worldX: 0, worldY: 0, worldZ: 0, facing: 1,
  };
}

/** React to a hit or block landing on this fighter (from events). */
export function animHit(A, strength, hitYcm, blocked, flags) {
  const s = clamp(strength, 0, 4);
  A.hitStrength = s;
  A.hitY = clamp((hitYcm / 100) / A.P.H, 0, 1.2);
  A.hitSpin = (flags & 64) ? 1 : 0;
  if (blocked) {
    A.sp[0] -= 3 + s * 2; A.sp[3] -= 3 + s * 2;
    A.shakeAmp = 0.006 + s * 0.003;
  } else {
    A.flash = 1;
    // whip: chest and head snap away from the blow (plays out once hitstop ends)
    const high = A.hitY > 0.66;
    A.sp[0] += high ? -(8 + s * 6) : (6 + s * 5);
    A.sp[3] += high ? -(14 + s * 8) : (8 + s * 4);
    A.sp[1] += (s & 1 ? 1 : -1) * (4 + s * 2);
    A.sp[5] -= 0.6 + s * 0.4;
    A.shakeAmp = 0.012 + s * 0.007;
  }
}
/** The attacker's own recoil when its hit connects. */
export function animConnect(A, strength) {
  A.sp[0] += 2 + strength * 1.5;
  A.sp[5] -= 0.3 + strength * 0.2;
}

/**
 * Advance and pose one fighter. pv/nv = this fighter's prev/now view entry, frame = view.frame,
 * globalStop = view.hitstop > 0, t = seconds, dt = render seconds, (ox, oy, oz) = area origin in metres.
 */
export function updateAnimator(A, pv, nv, alpha, frame, globalStop, t, dt, ox, oy, oz) {
  let state = nv.state || 'idle';
  if (state === 'hitstun') state = nv.airborne ? 'hitAir' : 'hitHigh';
  const ownStop = nv.hitstopSelf > 0;
  const frozen = globalStop || ownStop;
  if (frame !== A.lastFrame) {
    if (state !== A.lastState) {
      A.stateStart = frame;
      if (state === 'hitHigh' || state === 'hitLow' || state === 'hitCrouch' || state === 'hitAir') A.hitstunMax = Math.max(nv.hitstun | 0, 1);
      if (state === 'block' || state === 'blockCrouch') A.blockstunMax = Math.max(nv.blockstun | 0, 1);
      if (state === 'jump' || state === 'prejump') A.jumpDir = nv.vx * nv.facing > 0.001 ? 1 : nv.vx * nv.facing < -0.001 ? -1 : A.jumpDir;
    } else if (frozen && A.lastFrame >= 0 && frame > A.lastFrame) A.stateStart += frame - A.lastFrame;
    A.lastFrame = frame;
  }
  A.lastState = state;

  // interpolated position
  let x = nv.x, y = nv.y;
  if (pv && pv !== nv) {
    const dx = nv.x - pv.x;
    if (dx < 1.5 && dx > -1.5) x = pv.x + dx * alpha;
    const dy = nv.y - pv.y;
    if (dy < 1.5 && dy > -1.5) y = pv.y + dy * alpha;
  }
  const facing = nv.facing < 0 ? -1 : 1;

  // walk phase: signed body-space distance travelled
  if (A.hasX) {
    const d = (x - A.lastX) * facing;
    if ((state === 'walkF' || state === 'walkB') && d < 0.5 && d > -0.5) A.walkPhase += d / (GAIT_D * A.P.sc);
  }
  A.lastX = x; A.hasX = true;

  // clip: the move's anim while a move runs, otherwise the state pose
  const M = (nv.move && nv.movePhase) ? (A.moves.get(nv.move) || A.fallback) : undefined;
  if (!M && state === 'attack') state = 'idle';
  const clip = M || state;
  if (clip !== A.clip) {
    copyPose(A.from, A.disp);
    A.blendT = 0;
    A.blendDur = blendFor(state, !!M);
    if (A.clip === null) { A.blendT = 1; A.blendDur = 1; }
    A.clip = clip;
    if (!M && state === 'jump' && A.jumpDir === 0) A.jumpDir = nv.vx * facing > 0.001 ? 1 : nv.vx * facing < -0.001 ? -1 : 0;
  }

  const ts = Math.max(0, frame - A.stateStart - 1 + (frozen ? 0 : alpha));
  if (M) {
    let f = nv.moveFrame;
    if (!frozen && pv && pv.move === nv.move && pv.moveFrame <= nv.moveFrame) f = pv.moveFrame + (nv.moveFrame - pv.moveFrame) * alpha;
    attackPose(A.target, M, f);
  } else {
    const c = A.ctx;
    c.t = t; c.ts = ts; c.vy = nv.vy; c.walk = A.walkPhase; c.walkDir = state === 'walkB' ? -1 : state === 'walkF' ? 1 : 0;
    c.hitY = A.hitY; c.strength = A.hitStrength; c.spin = A.hitSpin; c.back = 0; c.dur = 0; c.prog = 0;
    switch (state) {
      case 'jump': c.dur = A.jumpDur; c.walkDir = A.jumpDir; break;
      case 'dashF': c.dur = A.dashF; break;
      case 'dashB': c.dur = A.dashB; break;
      case 'hitHigh': case 'hitLow': case 'hitCrouch': c.prog = clamp(1 - (nv.hitstun - (frozen ? 0 : alpha)) / A.hitstunMax, 0, 1); break;
      case 'block': case 'blockCrouch': c.prog = clamp(1 - (nv.blockstun - (frozen ? 0 : alpha)) / A.blockstunMax, 0, 1); break;
      case 'wakeup': c.dur = A.wakeDur; break;
      case 'throwing': case 'thrown': c.dur = A.throwDur; break;
      case 'intro': c.dur = A.intro; break;
      default: break;
    }
    statePose(A.target, state, c);
  }

  // cross-fade (paused while frozen so the impact pose holds)
  if (!frozen) A.blendT += dt;
  const bw = A.blendDur > 0 ? clamp(A.blendT / A.blendDur, 0, 1) : 1;
  if (bw >= 1) copyPose(A.disp, A.target); else mix(A.disp, A.from, A.target, easeOut(bw));

  // spring follow-through on the torso and head (frozen during hitstop)
  const out = A.out;
  copyPose(out, A.disp);
  if (!A.springInit) { for (let i = 0; i < NS; i++) { A.sv[i] = A.disp[SPRING_PARAMS[i]]; A.sp[i] = 0; } A.springInit = true; }
  if (!frozen && dt > 0) {
    const h = Math.min(dt, 1 / 30);
    const steps = h > 1 / 90 ? 2 : 1;
    const hs = h / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < NS; i++) {
        const tgt = A.disp[SPRING_PARAMS[i]];
        const k = i >= 3 ? 520 : 900, c = i >= 3 ? 30 : 36;
        A.sp[i] += (k * (tgt - A.sv[i]) - c * A.sp[i]) * hs;
        A.sv[i] += A.sp[i] * hs;
      }
    }
  }
  for (let i = 0; i < NS; i++) out[SPRING_PARAMS[i]] = A.sv[i];

  // hitstop shake: the defender vibrates while frozen
  let shake = 0;
  if (ownStop && A.shakeAmp > 0) shake = ((frame & 1) ? 1 : -1) * A.shakeAmp * clamp(nv.hitstopSelf / 6, 0.35, 1);
  if (!ownStop) A.shakeAmp *= Math.exp(-dt * 8);
  out[P_HX] += shake / A.P.sc;

  if (!frozen) A.flash = Math.max(0, A.flash - dt * 9);
  A.glow = out[P_GLOW];

  solvePuppet(A.P, out);
  toWorld(A.P, ox + x, oy + y, oz, facing);
  A.worldX = ox + x; A.worldY = oy + y; A.worldZ = oz; A.facing = facing;
}

export function emitAnimator(A, Bb, Cb) {
  emitPuppet(A.P, Bb, Cb, A.glow, A.flash * 0.6);
}
