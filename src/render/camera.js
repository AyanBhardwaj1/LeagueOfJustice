// League of Justice: camera director. Owner: render.
// Side view with a slight living perspective: frames both fighters inside the stage's art bounds,
// eases distance with their separation, rises with jumps, drifts a little (never still), pushes in on
// heavy hits, shakes with trauma (reduce option), cuts to super close-ups that always ease back out
// over the last frames of the super freeze (and snap back if the freeze ends early), lingers on KOs.
// Pure math, no allocation in updateCamera().

import { clamp, lerp, damp, noise1, smooth, mat4LookAt, mat4Perspective, mat4Mul } from './mathx.js';

export function createCamera() {
  return {
    eye: new Float32Array(3), target: new Float32Array(3), fov: 30 * Math.PI / 180,
    view: new Float32Array(16), proj: new Float32Array(16), viewProj: new Float32Array(16),
    cx: 0, cy: 1.1, dist: 6.5, ready: false,
    trauma: 0, push: 0, pushX: 0, pushY: 1.2, pushHold: 0,
    superW: 0, superX: 0, superY: 1.2, superF: 1, koW: 0, koX: 0, introW: 0, dropY: 0,
    driftT: 0, lastCx: 0, lead: 0, roll: 0,
    reduceShake: false,
  };
}

/** Add camera trauma (0..1) and an optional push toward (x, y) in world metres. */
export function cameraHit(C, strength, x, y, counter) {
  const s = clamp(strength, 0, 4);
  C.trauma = Math.min(1, C.trauma + (0.12 + s * 0.13 + (counter ? 0.15 : 0)));
  if (s >= 2 || counter) {
    const p = 0.35 + (s - 2) * 0.25 + (counter ? 0.2 : 0);
    if (p > C.push) { C.push = p; C.pushX = x; C.pushY = y; }
    C.pushHold = 0.06 + s * 0.02;
  }
}
export function cameraShake(C, amount) { C.trauma = Math.min(1, C.trauma + amount); }
/** Area change: start the camera above and let it settle down into the new area. */
export function cameraDrop(C, h) { C.dropY = h; }

/**
 * ctx: { x0, y0, x1, y1 (world m), floorY, originX, cam (stage camera block, cm), aspect, dt, t,
 *        phase, superBy, superX, superY, superFacing, hitstop, koX, hasFighters }
 */
export function updateCamera(C, ctx) {
  const cam = ctx.cam;
  const dt = ctx.dt;
  const fovBase = (cam.fov || 30) * Math.PI / 180;
  const nearD = (cam.distance ? cam.distance[0] : 560) / 100, farD = (cam.distance ? cam.distance[1] : 820) / 100;
  const height = (cam.height || 135) / 100, lookY = (cam.lookY || 110) / 100;
  const bx0 = (cam.bounds ? cam.bounds.x[0] : -760) / 100 + ctx.originX, bx1 = (cam.bounds ? cam.bounds.x[1] : 760) / 100 + ctx.originX;
  const floorY = ctx.floorY;

  // ---- gameplay framing
  let mid, sep, hy;
  if (ctx.hasFighters) {
    mid = (ctx.x0 + ctx.x1) * 0.5; sep = Math.abs(ctx.x1 - ctx.x0);
    hy = Math.max(ctx.y0, ctx.y1) - floorY;
  } else {
    mid = ctx.originX + Math.sin(ctx.t * 0.07) * 1.5; sep = 3.5; hy = 0;
  }
  const k = smooth((sep - 1.2) / (5.2 - 1.2));
  let dist = lerp(nearD, farD, k) + Math.max(hy - 0.6, 0) * 0.35;
  const tanH = Math.tan(fovBase * 0.5);
  const halfW = dist * tanH * ctx.aspect;
  let lo = bx0 + halfW, hi = bx1 - halfW;
  if (lo > hi) { lo = hi = (bx0 + bx1) * 0.5; }
  const cxT = clamp(mid, lo, hi);
  const cyT = floorY + lookY + Math.max(hy - 0.3, 0) * 0.45;
  if (!C.ready) { C.cx = cxT; C.cy = cyT; C.dist = dist; C.lastCx = cxT; C.ready = true; }
  C.cx += (cxT - C.cx) * damp(7, dt);
  C.cy += (cyT - C.cy) * damp(4.5, dt);
  C.dist += (dist - C.dist) * damp(3.2, dt);
  // lead the motion a little (living camera: the eye trails, the lens leads)
  const vel = dt > 0 ? (C.cx - C.lastCx) / dt : 0;
  C.lastCx = C.cx;
  C.lead += (clamp(vel * 0.12, -0.35, 0.35) - C.lead) * damp(3, dt);

  // ---- push on heavy hits
  if (C.pushHold > 0) C.pushHold -= dt; else C.push *= Math.exp(-dt * 3.2);
  const pushK = C.push;

  // ---- living drift
  C.driftT += dt;
  const dx = Math.sin(C.driftT * 0.21) * 0.14 + Math.sin(C.driftT * 0.53 + 1.3) * 0.05;
  const dy = Math.sin(C.driftT * 0.37 + 0.4) * 0.035;

  let ex = C.cx + dx - C.lead * 0.6, ey = floorY + height + dy + (C.cy - (floorY + lookY)) * 0.8, ez = C.dist;
  let tx = C.cx + C.lead, ty = C.cy, tz = 0;
  // push: dolly in toward the impact
  ez -= pushK * 1.1 * (C.reduceShake ? 0.4 : 1);
  tx += (C.pushX - tx) * pushK * 0.25; ty += (C.pushY - ty) * pushK * 0.2;
  let fov = fovBase;

  // ---- intro: start wide and high, sweep in
  const introT = ctx.phase === 'intro' ? 1 : 0;
  C.introW += (introT - C.introW) * damp(introT ? 6 : 1.8, dt);
  if (C.introW > 0.001) {
    const w = C.introW;
    ez += w * 3.0; ey += w * 1.4; ex += w * Math.sin(ctx.t * 0.25) * 1.2; ty += w * 0.4;
  }

  // ---- KO: drift toward the fallen fighter, low and close
  const koT = (ctx.phase === 'ko' || ctx.phase === 'roundEnd') && ctx.hasFighters ? 1 : 0;
  C.koW += (koT - C.koW) * damp(koT ? 1.6 : 6, dt);
  if (C.koW > 0.001) {
    const w = smooth(C.koW);
    ex = lerp(ex, ctx.koX + 0.8, w * 0.6); tx = lerp(tx, ctx.koX, w * 0.7);
    ez = lerp(ez, nearD * 0.72, w); ey = lerp(ey, floorY + 0.85, w * 0.8); ty = lerp(ty, floorY + 0.7, w * 0.6);
  }

  // ---- super close-up: eases in over the freeze and back out over its last 9 frames
  let superT = 0;
  if (ctx.phase === 'super' && ctx.superBy >= 0) superT = ctx.hitstop > 9 ? 1 : clamp((ctx.hitstop - 1) / 8, 0, 1);
  if (superT > 0) { C.superX = ctx.superX; C.superY = ctx.superY; C.superF = ctx.superFacing; }
  if (ctx.phase !== 'super') C.superW = 0; // control may return now: never still be in a close-up
  else C.superW += (superT - C.superW) * damp(superT > C.superW ? 14 : 22, dt);
  if (C.superW > 0.001) {
    const w = smooth(C.superW);
    const sd = Math.max((cam.superDistance || 300) / 100, 1.6);
    const sx = C.superX, f = C.superF;
    ex = lerp(ex, sx + f * 1.25, w); ey = lerp(ey, floorY + 1.05, w); ez = lerp(ez, sd * 0.85, w);
    tx = lerp(tx, sx + f * 0.1, w); ty = lerp(ty, C.superY + 1.2, w); tz = lerp(tz, 0, w);
    fov = lerp(fov, fovBase * 0.85, w);
  }

  // ---- area change: settle down from above
  if (C.dropY > 0.001) { ey += C.dropY; ty += C.dropY * 0.35; C.dropY *= Math.exp(-dt * 3.5); }

  // ---- shake (trauma squared, smooth noise); reduce option keeps a hint of it
  C.trauma = Math.max(0, C.trauma - dt * 1.5);
  const sh = C.trauma * C.trauma * (C.reduceShake ? 0.15 : 1);
  if (sh > 0) {
    const n = C.driftT * 34;
    ex += noise1(n) * 0.075 * sh; ey += noise1(n + 57.3) * 0.06 * sh;
    tx += noise1(n + 13.1) * 0.05 * sh; ty += noise1(n + 91.7) * 0.05 * sh;
  }
  C.roll = sh * noise1(C.driftT * 21 + 300) * 0.02;

  C.eye[0] = ex; C.eye[1] = ey; C.eye[2] = ez;
  C.target[0] = tx; C.target[1] = ty; C.target[2] = tz;
  C.fov = fov;
  const ux = Math.sin(C.roll), uy = Math.cos(C.roll);
  mat4LookAt(C.view, ex, ey, ez, tx, ty, tz, ux, uy, 0);
  mat4Perspective(C.proj, fov, ctx.aspect, 0.1, 260);
  mat4Mul(C.viewProj, C.proj, C.view);
}
