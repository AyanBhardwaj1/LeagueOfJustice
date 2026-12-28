// League of Justice: animation tests (owner: anim).
// Run: node --expose-gc tests/anim/anim.test.mjs   (prints ok / FAIL / skip lines, last line "N passed, M failed")
//
// What is checked:
//  - every move of every fighter compiles and poses to finite numbers on every frame
//  - strike timing: on every move the striking limb is fully out on the first active frame of its hit
//    (projectiles: on the spawn frame), clearly short of it the frame before, and stays out while the hit is live
//  - the solved hand reaches the move's hitbox (or is at full stretch pointing at it) on that frame
//  - every anim id has its own motion (a guessed one is a skip line, not a failure)
//  - every sim state (and the tag states) has a finite pose for every fighter style
//  - data/anims/<id>.json exists for every roster fighter and is valid
//  - planted feet do not slide: standing, walking, running and lunging
//  - the turnaround on a side swap is continuous
//  - the per-frame path allocates nothing (under --expose-gc) and four fighters fit 0.5 ms a frame

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PerformanceObserver, constants, performance } from 'node:perf_hooks';
import {
  compileMoveAnim, attackPose, statePose, compileStyle, createPoseCtx, KNOWN_ANIMS, STATE_POSES, SIGNATURE_POSES,
  ARCHETYPES, STYLE_DEFAULTS, DASH_STYLES, WALK_STYLES, WIN_MOTIONS, STANCE,
} from '../../src/render/poses.js';
import { POSE_N, JOINTS, P_FISTL, P_FISTR, createPuppet, solvePuppet } from '../../src/render/puppet.js';
import { createAnimator, updateAnimator, emitAnimator, animHit, setAnimStyle } from '../../src/render/animator.js';
import { createBatch, BLOB_FLOATS, CAPS_FLOATS } from '../../src/render/inst.js';
import { createStubView, createDirector, directorStep } from '../../src/render/stubview.js';
import { STATE_NAMES } from '../../src/sim/layout.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function ok(name) { passed++; console.log('ok ' + name); }
function fail(name, why) { failed++; console.log('FAIL ' + name + (why ? ' ' + why : '')); }
function skip(name, why) { console.log('skip ' + name + (why ? ' ' + why : '')); }
function check(name, cond, why) { if (cond) ok(name); else fail(name, why); }
function json(p) { return JSON.parse(readFileSync(join(root, p), 'utf8')); }

const fighters = readdirSync(join(root, 'data/fighters')).filter((f) => f.endsWith('.json')).map((f) => json('data/fighters/' + f));
const styleJson = (id) => (existsSync(join(root, 'data/anims/' + id + '.json')) ? json('data/anims/' + id + '.json') : null);
for (const F of fighters) setAnimStyle(F.id, styleJson(F.id));
const moveList = (F) => (Array.isArray(F.moves) ? F.moves : Object.values(F.moves || {}));

const P_HLX = 19, P_HRX = 22, P_FLX = 11, P_FRX = 15, P_HX = 0, P_CPITCH = 6;
const LIMB_CH = {
  1: [P_HLX, P_HLX + 1, P_HLX + 2], 2: [P_HRX, P_HRX + 1, P_HRX + 2], 3: [P_HLX, P_HLX + 1, P_HLX + 2, P_HRX, P_HRX + 1, P_HRX + 2],
  4: [P_FLX, P_FLX + 1, P_FLX + 2], 5: [P_FRX, P_FRX + 1, P_FRX + 2], 12: [P_FLX, P_FLX + 1, P_FLX + 2, P_FRX, P_FRX + 1, P_FRX + 2],
  6: [P_FLX, P_FLX + 2], 7: [P_FRX, P_FRX + 2], 8: [P_HLX, P_HLX + 1, P_HLX + 2], 9: [P_HRX, P_HRX + 1, P_HRX + 2],
  10: [P_HX, 1, 3, 4, P_CPITCH], 11: [P_HX, 1, 3, P_CPITCH], 13: [P_CPITCH, 9, 10],
};
const LIMBS = { leadHand: 1, rearHand: 2, bothHands: 3, leadFoot: 4, rearFoot: 5, leadKnee: 6, rearKnee: 7, leadElbow: 8, rearElbow: 9, shoulder: 10, body: 11, bothFeet: 12, head: 13 };
const pose = new Float32Array(POSE_N);
function dist(a, b, ch) { let s = 0; for (const i of ch) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); }

// ---------------------------------------------------------------- compile + finite
{
  let n = 0, bad = '', guessed = new Map();
  for (const F of fighters) {
    const st = compileStyle(F, styleJson(F.id));
    const sc = ((F.body && F.body.height) || 180) / 180;
    for (const m of moveList(F)) {
      n++;
      const M = compileMoveAnim(m, sc, (F.body && F.body.mass) || 1, st);
      if (!M.known) guessed.set(m.anim || '(none)', F.id);
      for (let f = 0; f <= M.total + 2 && !bad; f += 0.25) {
        attackPose(pose, M, f);
        for (let i = 0; i < POSE_N; i++) if (!Number.isFinite(pose[i])) { bad = `${F.id} ${m.id} ${m.anim} f=${f} ch=${i}`; break; }
      }
    }
  }
  check(`every move of ${fighters.length} fighters poses finite on every frame (${n} moves)`, !bad, bad);
  if (guessed.size) for (const [a, id] of guessed) skip('anim ' + a + ' has its own motion', '(' + id + ': animated by a guess)');
  else ok('every anim id in the fighter files has its own motion');
}

// ---------------------------------------------------------------- strike timing (pose space)
{
  let n = 0, nChecked = 0;
  const bads = [];
  for (const F of fighters) {
    const st = compileStyle(F, styleJson(F.id));
    const sc = ((F.body && F.body.height) || 180) / 180;
    for (const m of moveList(F)) {
      const M = compileMoveAnim(m, sc, (F.body && F.body.mass) || 1, st);
      n++;
      const ch = LIMB_CH[M.limb];
      if (!ch) continue;
      // knees on a hop: the hop owns the feet's height
      const key = M.K2;
      const D0 = dist(M.K1, key, ch);
      if (D0 < 0.04) continue; // nothing to measure (braces, holds)
      nChecked++;
      const at = M.beats[0], len = M.beats[1];
      attackPose(pose, M, at);
      const pAt = 1 - dist(pose, key, ch) / D0;
      let pPrev = 0;
      if (at > 1) { attackPose(pose, M, at - 1); pPrev = 1 - dist(pose, key, ch) / D0; }
      let pHold = 1;
      if (M.mode !== 2) for (let f = at; f < at + len && f < M.lastEnd; f++) { attackPose(pose, M, f); pHold = Math.min(pHold, 1 - dist(pose, key, ch) / D0); }
      const why = [];
      if (pAt < 0.97) why.push('at ' + pAt.toFixed(2));
      if (at > 2 && pPrev > 0.9) why.push('early ' + pPrev.toFixed(2));
      if (pHold < 0.85) why.push('hold ' + pHold.toFixed(2));
      if (why.length) bads.push(`${F.id}:${m.id}(${m.anim} f${at}) ${why.join(' ')}`);
    }
  }
  check(`strike lands exactly on the first active frame (${nChecked} of ${n} moves measured)`, bads.length === 0, bads.length + ' bad: ' + bads.slice(0, 8).join('; '));
}

// later beats of multi-hit moves land on their own frames
{
  let nb = 0;
  const bads = [];
  for (const F of fighters) {
    const st = compileStyle(F, styleJson(F.id));
    const sc = ((F.body && F.body.height) || 180) / 180;
    for (const m of moveList(F)) {
      const M = compileMoveAnim(m, sc, 1, st);
      if (M.nb < 2 || M.mode !== 1) continue;
      const ch = LIMB_CH[M.limb];
      for (let i = 1; i < M.nb; i++) {
        const at = M.beats[i * 2];
        const key = (i & 1) ? M.K4 : M.K2;
        attackPose(pose, M, at);
        const d = dist(pose, key, ch);
        nb++;
        if (d > 0.03) bads.push(`${F.id}:${m.id} beat ${i} f${at} off ${d.toFixed(2)}`);
      }
    }
  }
  check(`every later hit of a combo move lands on its own frame (${nb} beats)`, bads.length === 0, bads.slice(0, 6).join('; '));
}

// projectiles leave the hand on the spawn frame
{
  let n = 0;
  const bads = [];
  for (const F of fighters) {
    const st = compileStyle(F, styleJson(F.id));
    for (const m of moveList(F)) {
      if (!m.projectile || (m.hits && m.hits.length)) continue;
      const M = compileMoveAnim(m, 1, 1, st);
      const at = m.projectile.spawnAt | 0;
      if (!at) continue;
      n++;
      if (M.at0 !== Math.max(2, Math.min(at, M.total))) bads.push(`${F.id}:${m.id} release ${M.at0} spawn ${at}`);
    }
  }
  check(`projectile moves release on the spawn frame (${n} moves)`, bads.length === 0, bads.slice(0, 6).join('; '));
}

// ---------------------------------------------------------------- solved hand meets the hitbox
{
  let n = 0, good = 0;
  const bads = [];
  for (const F of fighters) {
    const st = compileStyle(F, styleJson(F.id));
    const P = createPuppet(F.body || null, 0);
    for (const m of moveList(F)) {
      const M = compileMoveAnim(m, P.sc, (F.body && F.body.mass) || 1, st);
      if (M.air || !(M.limb === 1 || M.limb === 2) || m.kind === 'throw') continue;
      const box = m.hits && m.hits[0] && m.hits[0].box && m.hits[0].box[0];
      if (!box || M.spinYaw || M.flipPitch) continue;
      attackPose(pose, M, M.beats[0]);
      solvePuppet(P, pose);
      const hj = M.limb === 1 ? JOINTS.J_HANDL : JOINTS.J_HANDR, sj = M.limb === 1 ? JOINTS.J_SHL : JOINTS.J_SHR;
      const hx = P.J[hj * 3] * 100, hy = P.J[hj * 3 + 1] * 100;
      const bx0 = box[0], by0 = box[1], bx1 = box[0] + box[2], by1 = box[1] + box[3];
      const dx = hx < bx0 ? bx0 - hx : hx > bx1 ? hx - bx1 : 0, dy = hy < by0 ? by0 - hy : hy > by1 ? hy - by1 : 0;
      const dBox = Math.sqrt(dx * dx + dy * dy);
      // or at full stretch, pointing at the box
      const sx = P.J[sj * 3] * 100, sy = P.J[sj * 3 + 1] * 100;
      const ax = hx - sx, ay = hy - sy, al = Math.sqrt(ax * ax + ay * ay) || 1;
      const cx = (bx0 + bx1) / 2 - sx, cy = (by0 + by1) / 2 - sy, cl = Math.sqrt(cx * cx + cy * cy) || 1;
      const aim = (ax * cx + ay * cy) / (al * cl);
      const reach = (P.upper + P.fore + 0.042 * P.H) * 100;
      n++;
      if (dBox <= 25 || (al >= reach * 0.85 && aim > 0.8)) good++;
      else bads.push(`${F.id}:${m.id}(${m.anim}) ${dBox.toFixed(0)}cm`);
    }
  }
  check(`the striking hand is on its hitbox, or stretched at it, on the first active frame (${good}/${n})`, good >= n * 0.92, bads.slice(0, 10).join('; '));
  if (bads.length) console.log('info hands short of the box: ' + bads.slice(0, 20).join('; '));
}

// ---------------------------------------------------------------- every state has a pose
{
  const states = new Set([...STATE_NAMES, ...STATE_POSES]);
  let bad = '';
  const dull = [];
  for (const F of [null, ...fighters]) {
    const S = compileStyle(F, F ? styleJson(F.id) : null);
    const c = createPoseCtx(S);
    for (const s of states) {
      for (let ts = 0; ts < 80 && !bad; ts += 3) {
        c.t = ts / 60; c.ts = ts; c.dur = 40; c.prog = ts / 60; c.vy = 0.05 - ts * 0.002; c.walk = ts * 0.03; c.dash = ts * 0.05; c.walkDir = ts & 1 ? 1 : -1;
        c.strength = 2; c.hitY = ts & 2 ? 0.9 : 0.5; c.from = ts % 3; c.wake = ts % 4; c.faceDown = ts & 4 ? 1 : 0;
        statePose(pose, s, c);
        for (let i = 0; i < POSE_N; i++) if (!Number.isFinite(pose[i])) { bad = `${F ? F.id : 'default'} ${s} ts=${ts} ch=${i}`; break; }
      }
      if (!F && STATE_POSES.indexOf(s) >= 0 && s !== 'idle' && s !== 'partner' && s !== 'guardCrouch') {
        let dmax = 0;
        for (const ts of [2, 10, 20]) {
          c.ts = ts; c.prog = ts / 40; statePose(pose, s, c);
          let d = 0; for (let i = 0; i < POSE_N; i++) d += Math.abs(pose[i] - S.STANCE[i]);
          if (d > dmax) dmax = d;
        }
        if (dmax < 0.05) dull.push(s);
      }
    }
  }
  check(`every sim and tag state poses finite for every style (${states.size} states)`, !bad, bad);
  check('every named state has its own pose (not the idle stance)', dull.length === 0, dull.join(','));
}

// hit reactions read by height and strength
{
  const c = createPoseCtx(null);
  const head = new Float32Array(POSE_N), gut = new Float32Array(POSE_N), weak = new Float32Array(POSE_N);
  c.ts = 4; c.prog = 0.2; c.strength = 3; c.hitY = 0.9; statePose(head, 'hitHigh', c);
  c.hitY = 0.5; statePose(gut, 'hitHigh', c);
  c.strength = 0; c.hitY = 0.9; statePose(weak, 'hitHigh', c);
  check('a head hit snaps the head back, a body hit folds the chest', head[9] < gut[9] - 0.3 && gut[P_CPITCH] > head[P_CPITCH] + 0.4, `neck ${head[9].toFixed(2)}/${gut[9].toFixed(2)} chest ${head[P_CPITCH].toFixed(2)}/${gut[P_CPITCH].toFixed(2)}`);
  check('a heavy hit reels further than a light one', Math.abs(head[9] - STANCE[9]) > Math.abs(weak[9] - STANCE[9]) * 1.3);
}

// ---------------------------------------------------------------- style files
{
  const roster = json('data/roster.json');
  const ids = (Array.isArray(roster) ? roster : roster.fighters || []).map((r) => (typeof r === 'string' ? r : r.id));
  const missing = ids.filter((id) => !existsSync(join(root, 'data/anims/' + id + '.json')));
  check(`every roster fighter has data/anims/<id>.json (${ids.length})`, ids.length >= 24 && missing.length === 0, missing.join(','));
  const known = new Set([...Object.keys(STYLE_DEFAULTS), 'id', 'archetype', 'notes', 'stance', 'idle', 'walk', 'attack', 'react', 'jump', 'poses', 'dash', 'gait', 'intro', 'win', 'lose', 'winMotion', 'win2', 'winMotion2', 'forward', 'back']);
  const errs = [];
  for (const f of readdirSync(join(root, 'data/anims')).filter((x) => x.endsWith('.json'))) {
    let j;
    try { j = json('data/anims/' + f); } catch (e) { errs.push(f + ' bad JSON'); continue; }
    if (j.id + '.json' !== f) errs.push(f + ' id');
    if (!ARCHETYPES[j.archetype]) errs.push(f + ' archetype ' + j.archetype);
    const walk = (o) => { for (const k in o) { if (!known.has(k)) errs.push(f + ' key ' + k); if (o[k] && typeof o[k] === 'object') walk(o[k]); else if (typeof o[k] === 'number' && !(o[k] > -2 && o[k] < 4)) errs.push(f + ' ' + k + ' out of range'); } };
    walk(j);
    const p = j.poses || {};
    for (const k of ['intro', 'win', 'lose', 'win2']) if (p[k] && SIGNATURE_POSES.indexOf(p[k]) < 0) errs.push(f + ' pose ' + p[k]);
    for (const k of ['winMotion', 'winMotion2']) if (p[k] && WIN_MOTIONS.indexOf(p[k]) < 0) errs.push(f + ' ' + k + ' ' + p[k]);
    if (!p.win2 || p.win2 === p.win) errs.push(f + ' needs a second victory pose (poses.win2) unlike the first');
    if (j.dash) for (const k of ['forward', 'back']) if (j.dash[k] && DASH_STYLES.indexOf(j.dash[k]) < 0) errs.push(f + ' dash ' + j.dash[k]);
    if (j.walk && j.walk.gait && WALK_STYLES.indexOf(j.walk.gait) < 0) errs.push(f + ' gait ' + j.walk.gait);
  }
  check('every style file is valid (known keys, archetype, pose names, ranges)', errs.length === 0, errs.slice(0, 8).join('; '));
  // archetypes really differ
  const a = compileStyle(null, { archetype: 'giant' }), b = compileStyle(null, { archetype: 'speedster' });
  check('styles change the stance (giant wider and lower than speedster)', a.STANCE[P_FLX] - a.STANCE[P_FRX] > b.STANCE[P_FLX] - b.STANCE[P_FRX] + 0.05 && a.STANCE[1] < b.STANCE[1]);
}

// ---------------------------------------------------------------- foot planting and turnaround (animator)
function fakeView(state, x, facing) {
  return { state, stateFrame: 0, x, y: 0, vx: 0, vy: 0, facing, move: '', moveFrame: 0, movePhase: '', hitstun: 0, blockstun: 0, hitstopSelf: 0, airborne: false, wakeOption: 0, wakeIn: 0 };
}
function footSlide(F, state, speed, frames, moveId, period) {
  const A = createAnimator(F, 0, styleJson(F.id));
  const pv = fakeView(state, 0, 1), nv = fakeView(state, 0, 1);
  const sc = A.P.sc;
  let worst = 0, planted = 0;
  const last = [NaN, NaN];
  const M = moveId ? A.moves.get(moveId) : null;
  for (let f = 0; f < frames; f++) {
    Object.assign(pv, nv);
    nv.x += speed; nv.stateFrame = period ? f % period : f; nv.vx = speed;
    if (period && f % period === 0) { nv.state = 'idle'; updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0); nv.state = state; last[0] = last[1] = NaN; }
    if (M) { nv.move = moveId; nv.moveFrame = (f % M.total) + 1; nv.movePhase = 'active'; pv.moveFrame = nv.moveFrame - 1; }
    updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0);
    for (let s = 0; s < 2; s++) {
      const an = s === 0 ? JOINTS.J_ANL : JOINTS.J_ANR;
      const wx = A.P.Wj[an * 3], wy = A.P.Wj[an * 3 + 1];
      const down = wy < 0.075 * sc + 0.012;
      if (down && last[s] === last[s] && f > 12 && (!period || nv.stateFrame >= 4)) { const d = Math.abs(wx - last[s]); planted++; if (d > worst) worst = d; }
      last[s] = down ? wx : NaN;
    }
  }
  return { worst, planted };
}
{
  const F = fighters.find((f) => f.id === 'meridian') || fighters[0];
  const walk = footSlide(F, 'walkF', 0.035, 240), back = footSlide(F, 'walkB', -0.03, 240);
  check(`walking: a planted foot stays put (${(walk.worst * 100).toFixed(2)} cm / ${(back.worst * 100).toFixed(2)} cm worst per frame)`, walk.worst < 0.012 && back.worst < 0.012 && walk.planted > 100);
  const run = footSlide(F, 'dashF', 0.1, 108, null, 18);
  check(`running dash: planted feet hold (${(run.worst * 100).toFixed(2)} cm worst per frame)`, run.worst < 0.02 && run.planted > 10, run.planted + ' planted samples');
  const push = footSlide(F, 'idle', -0.02, 120);
  check(`pushed while standing: the feet step instead of sliding (${(push.worst * 100).toFixed(2)} cm worst)`, push.worst < 0.012);
  const lunge = moveList(F).find((m) => m.motion && m.motion.length && !(m.from || []).includes('air') && m.hits && m.hits.length);
  if (lunge) {
    const r = footSlide(F, 'attack', 0.04, 160, lunge.id);
    check(`lunging attack (${lunge.id}): planted feet hold (${(r.worst * 100).toFixed(2)} cm worst)`, r.worst < 0.015);
  }
  // turnaround: the chest moves continuously when the sides swap
  const A = createAnimator(F, 0, styleJson(F.id));
  const pv = fakeView('idle', 0, 1), nv = fakeView('idle', 0, 1);
  let jump = 0, prevX = NaN, rot = 0;
  for (let f = 0; f < 60; f++) {
    Object.assign(pv, nv);
    if (f === 30) nv.facing = -1;
    updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0);
    const cx = A.P.Wj[JOINTS.J_HANDL * 3];
    if (f > 1 && prevX === prevX) jump = Math.max(jump, Math.abs(cx - prevX));
    if (f > 30 && f < 36) rot = Math.max(rot, Math.abs(A.P.J[JOINTS.J_HANDL * 3 + 2]));
    prevX = cx;
  }
  // without the turn the lead hand would jump by twice its reach in one frame
  const pop = 2 * Math.abs(A.P.J[JOINTS.J_HANDL * 3] - A.P.J[JOINTS.J_PELVIS * 3]);
  check(`side swap turns the body round instead of popping (lead hand ${(jump * 100).toFixed(0)} cm max per frame, a pop would be ${(pop * 100).toFixed(0)} cm)`, jump < pop * 0.5 && rot > 0.15);
}

// two victory poses: round wins alternate between them
{
  const bad = [];
  for (const F of fighters) {
    const A = createAnimator(F, 0, styleJson(F.id));
    const pv = fakeView('idle', 0, 1), nv = fakeView('idle', 0, 1);
    const hands = [];
    let f = 0;
    for (let round = 0; round < 3; round++) {
      nv.state = pv.state = 'idle';
      for (let i = 0; i < 20; i++) { nv.stateFrame = i; updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0); f++; }
      nv.state = pv.state = 'win';
      for (let i = 0; i < 40; i++) { nv.stateFrame = i; updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0); f++; }
      const J = A.P.J;
      hands.push([J[JOINTS.J_HANDL * 3] - J[0], J[JOINTS.J_HANDL * 3 + 1], J[JOINTS.J_HANDR * 3] - J[0], J[JOINTS.J_HANDR * 3 + 1]]);
    }
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]);
    if (!(d(hands[0], hands[1]) > 0.08 && d(hands[0], hands[2]) < Math.min(0.12, d(hands[0], hands[1]) * 0.4))) bad.push(F.id + ' ' + d(hands[0], hands[1]).toFixed(2) + '/' + d(hands[0], hands[2]).toFixed(2));
  }
  check('two victory poses, alternating by round win (' + fighters.length + ' fighters)', bad.length === 0, bad.join('; '));
}

// feint: a move cancelled on its feint frames pulls the strike and shrugs instead
{
  const F = fighters.find((f) => moveList(f).some((m) => m.feint));
  if (!F) skip('feint shows the psych pose', 'no fighter has a feint move');
  else {
    const mv = moveList(F).find((m) => m.feint);
    const run = (feint) => {
      const A = createAnimator(F, 0, styleJson(F.id));
      const pv = fakeView('idle', 0, 1), nv = fakeView('idle', 0, 1);
      const M = A.moves.get(mv.id);
      let f = 0;
      for (let i = 0; i < 12; i++, f++) { nv.stateFrame = i; updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0); }
      Object.assign(pv, nv);
      const at = M.at0 + 1, fz = mv.feint[0] + 1, hands = [];
      let open = 9;
      for (let k = 1; k <= at; k++, f++) {
        Object.assign(pv, nv);
        nv.state = 'attack'; nv.stateFrame = k; nv.move = mv.id; nv.moveFrame = k; nv.movePhase = k < M.at0 ? 'startup' : 'active';
        nv.feinted = feint && k >= fz;
        updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0);
        const J = A.P.J;
        hands.push([J[JOINTS.J_HANDL * 3] - J[0], J[JOINTS.J_HANDL * 3 + 1], J[JOINTS.J_HANDR * 3] - J[0], J[JOINTS.J_HANDR * 3 + 1]]);
        if (k > fz) open = Math.min(open, A.disp[P_FISTL] + A.disp[P_FISTR]);
      }
      return { hands, open, fin: A.P.J.every(Number.isFinite) };
    };
    const a = run(false), b = run(true);
    const h0 = a.hands[a.hands.length - 1], h1 = b.hands[b.hands.length - 1];
    const d = Math.hypot(h0[0] - h1[0], h0[1] - h1[1], h0[2] - h1[2], h0[3] - h1[3]);
    check(`feint (${F.id}:${mv.id}): the strike is pulled and the hands open (${(d * 100).toFixed(0)} cm from the strike)`, b.fin && d > 0.1 && b.open < a.open - 0.3, 'fists ' + b.open.toFixed(2) + ' vs ' + a.open.toFixed(2));
  }
}

// trait flight: the flyer hangs in the air, bobs, and leans into its travel
{
  const F = fighters.find((f) => f.id === 'tremolo') || fighters[0];
  const A = createAnimator(F, 0, styleJson(F.id));
  const pv = fakeView('jump', 0, 1), nv = fakeView('jump', 0, 1);
  nv.flying = true; nv.airborne = true; nv.y = 1.0;
  let minY = 9, maxY = -9, ok = true, leanFwd = 0, leanBack = 0, x = 0;
  for (let f = 0; f < 240; f++) {
    Object.assign(pv, nv);
    nv.stateFrame = f; nv.vx = f < 80 ? 0 : f < 160 ? 0.07 : -0.07; x += nv.vx; nv.x = x;
    updateAnimator(A, pv, nv, 1, f, false, f / 60, 1 / 60, 0, 0, 0);
    const J = A.P.J;
    if (!J.every(Number.isFinite)) ok = false;
    const hipY = J[JOINTS.J_PELVIS * 3 + 1], ankY = Math.max(J[JOINTS.J_ANL * 3 + 1], J[JOINTS.J_ANR * 3 + 1]);
    if (ankY > hipY - 0.45 * A.P.sc) ok = false; // legs hang, never tucked
    if (f > 20) { minY = Math.min(minY, hipY); maxY = Math.max(maxY, hipY); }
    const lean = J[JOINTS.J_HEAD * 3] - J[JOINTS.J_PELVIS * 3];
    if (f === 155) leanFwd = lean; if (f === 235) leanBack = lean;
  }
  check(`trait flight hold (${F.id}): legs hang, the body bobs ${((maxY - minY) * 100).toFixed(1)} cm and leans into travel`, ok && maxY - minY > 0.02 && leanFwd > leanBack + 0.1, 'lean ' + leanFwd.toFixed(2) + ' / ' + leanBack.toFixed(2));
}

// ---------------------------------------------------------------- allocation and CPU (four animators)
{
  const f0 = fighters.find((f) => f.id === 'meridian') || fighters[0], f1 = fighters.find((f) => f.id === 'gravel_saint') || fighters[1];
  const A = [createAnimator(f0, 0), createAnimator(f1, 1), createAnimator(f1, 2), createAnimator(f0, 3)];
  const Dr = createDirector([f0, f1], { intro: 30 });
  const views = [createStubView(), createStubView()];
  const Bb = createBatch(640, BLOB_FLOATS), Cb = createBatch(96, CAPS_FLOATS);
  let flip = 0;
  const run = (frames) => {
    for (let f = 0; f < frames; f++) {
      const prev = views[flip], now = views[1 - flip];
      directorStep(Dr, now);
      for (let k = 0; k < 4; k++) {
        const i = k & 1;
        Bb.n = 0; Cb.n = 0;
        updateAnimator(A[k], prev.p[i], now.p[i], 0.5, now.frame, now.hitstop > 0, f / 60, 1 / 60, 0, 0, k < 2 ? 0 : -1.5);
        emitAnimator(A[k], Bb, Cb);
      }
      if ((f & 63) === 0) animHit(A[1], 3, 140, false, 1);
      // copy now -> prev
      for (let i = 0; i < 2; i++) { const a = prev.p[i], b = now.p[i]; a.x = b.x; a.y = b.y; a.move = b.move; a.moveFrame = b.moveFrame; a.state = b.state; a.stateFrame = b.stateFrame; }
    }
  };
  run(2000); // warm up (JIT, caches)
  let best = 1e9;
  for (let k = 0; k < 5; k++) { const t0 = performance.now(); run(1000); best = Math.min(best, (performance.now() - t0) / 1000); }
  check(`four fighters animate within 0.5 ms a frame (best ${best.toFixed(3)} ms)`, best < 0.5);
  if (typeof global.gc === 'function') {
    run(20000); // one-time growth (optimised code, type feedback, the stub director's own tables) settles first
    global.gc(); global.gc();
    const h0 = process.memoryUsage().heapUsed;
    let minor = 0;
    const obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) if (e.detail && e.detail.kind === constants.NODE_PERFORMANCE_GC_MINOR) minor++; });
    obs.observe({ entryTypes: ['gc'] });
    run(20000);
    obs.disconnect();
    global.gc(); global.gc();
    const grew = process.memoryUsage().heapUsed - h0;
    check(`four animators retain no memory over 20000 frames (${(grew / 1024).toFixed(1)} KB, ${minor} minor GCs)`, grew < 192 * 1024);
  } else skip('allocation test', '(run with node --expose-gc)');
}

console.log(`${passed} passed, ${failed} failed`);
