// League of Justice: camera director. Owner: render.
// Side view with a slight living perspective: frames both fighters inside the stage's art bounds,
// eases distance with their separation, rises with jumps, drifts a little (never still), pushes in on
// heavy hits, shakes with trauma (reduce option), cuts to super close-ups that always ease back out
// over the last frames of the super freeze (and snap back if the freeze ends early), lingers on KOs.
//
// No allocation in updateCamera(): V8 boxes a double that crosses a call it does not inline, so the
// helpers (lerp, damp, smooth, noise) are written out in place and the matrices are built from
// scratch arrays. The camera sits in front of the area's origin z (the eye is origin z + distance).

const LA = new Float64Array(11);  // lookAt: eye xyz, target xyz, up xyz; then fovy, aspect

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
  const s = strength < 0 ? 0 : strength > 4 ? 4 : strength;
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
 * ctx: { x0, y0, x1, y1 (world m), floorY, originX, originZ, cam (stage camera block, cm), aspect, dt, t,
 *        phase, superBy, superX, superY, superFacing, hitstop, koX, hasFighters }
 */
export function updateCamera(C, ctx) {
  const cam = ctx.cam;
  const dt = ctx.dt;
  const oz = ctx.originZ || 0;
  const fovBase = (cam.fov || 30) * 0.017453292519943295;
  const nearD = (cam.distance ? cam.distance[0] : 560) * 0.01, farD = (cam.distance ? cam.distance[1] : 820) * 0.01;
  const height = (cam.height || 135) * 0.01, lookY = (cam.lookY || 110) * 0.01;
  const bx0 = (cam.bounds ? cam.bounds.x[0] : -760) * 0.01 + ctx.originX, bx1 = (cam.bounds ? cam.bounds.x[1] : 760) * 0.01 + ctx.originX;
  const floorY = ctx.floorY;

  // ---- gameplay framing
  let mid, sep, hy;
  if (ctx.hasFighters) {
    mid = (ctx.x0 + ctx.x1) * 0.5; sep = Math.abs(ctx.x1 - ctx.x0);
    hy = (ctx.y0 > ctx.y1 ? ctx.y0 : ctx.y1) - floorY;
  } else {
    mid = ctx.originX + Math.sin(ctx.t * 0.07) * 1.5; sep = 3.5; hy = 0;
  }
  let k = (sep - 1.2) / 4; k = k < 0 ? 0 : k > 1 ? 1 : k; k = k * k * (3 - 2 * k);
  const dist = nearD + (farD - nearD) * k + (hy > 0.6 ? hy - 0.6 : 0) * 0.35;
  const halfW = dist * Math.tan(fovBase * 0.5) * ctx.aspect;
  let lo = bx0 + halfW, hi = bx1 - halfW;
  if (lo > hi) { lo = hi = (bx0 + bx1) * 0.5; }
  const cxT = mid < lo ? lo : mid > hi ? hi : mid;
  const cyT = floorY + lookY + (hy > 0.3 ? hy - 0.3 : 0) * 0.45;
  if (!C.ready) { C.cx = cxT; C.cy = cyT; C.dist = dist; C.lastCx = cxT; C.ready = true; }
  C.cx += (cxT - C.cx) * (1 - Math.exp(-7 * dt));
  C.cy += (cyT - C.cy) * (1 - Math.exp(-4.5 * dt));
  C.dist += (dist - C.dist) * (1 - Math.exp(-3.2 * dt));
  // lead the motion a little (living camera: the eye trails, the lens leads)
  let vel = dt > 0 ? (C.cx - C.lastCx) / dt * 0.12 : 0;
  vel = vel < -0.35 ? -0.35 : vel > 0.35 ? 0.35 : vel;
  C.lastCx = C.cx;
  C.lead += (vel - C.lead) * (1 - Math.exp(-3 * dt));

  // ---- push on heavy hits
  if (C.pushHold > 0) C.pushHold -= dt; else C.push *= Math.exp(-dt * 3.2);
  const pushK = C.push;

  // ---- living drift
  C.driftT += dt;
  const dT = C.driftT;
  const dx = Math.sin(dT * 0.21) * 0.14 + Math.sin(dT * 0.53 + 1.3) * 0.05;
  const dy = Math.sin(dT * 0.37 + 0.4) * 0.035;

  let ex = C.cx + dx - C.lead * 0.6, ey = floorY + height + dy + (C.cy - (floorY + lookY)) * 0.8, ez = oz + C.dist;
  let tx = C.cx + C.lead, ty = C.cy, tz = oz;
  // push: dolly in toward the impact
  ez -= pushK * 1.1 * (C.reduceShake ? 0.4 : 1);
  tx += (C.pushX - tx) * pushK * 0.25; ty += (C.pushY - ty) * pushK * 0.2;
  let fov = fovBase;

  // ---- intro: start wide and high, sweep in
  const intro = ctx.phase === 'intro';
  C.introW += ((intro ? 1 : 0) - C.introW) * (1 - Math.exp(-(intro ? 6 : 1.8) * dt));
  if (C.introW > 0.001) {
    const w = C.introW;
    ez += w * 3.0; ey += w * 1.4; ex += w * Math.sin(ctx.t * 0.25) * 1.2; ty += w * 0.4;
  }

  // ---- KO: drift toward the fallen fighter, low and close
  const ko = (ctx.phase === 'ko' || ctx.phase === 'roundEnd') && ctx.hasFighters;
  C.koW += ((ko ? 1 : 0) - C.koW) * (1 - Math.exp(-(ko ? 1.6 : 6) * dt));
  if (C.koW > 0.001) {
    let w = C.koW; w = w > 1 ? 1 : w; w = w * w * (3 - 2 * w);
    const kx = ctx.koX;
    ex += (kx + 0.8 - ex) * w * 0.6; tx += (kx - tx) * w * 0.7;
    ez += (oz + nearD * 0.72 - ez) * w; ey += (floorY + 0.85 - ey) * w * 0.8; ty += (floorY + 0.7 - ty) * w * 0.6;
  }

  // ---- super close-up: eases in over the freeze and back out over its last 9 frames
  let superT = 0;
  const sup = ctx.phase === 'super';
  if (sup && ctx.superBy >= 0) { superT = ctx.hitstop > 9 ? 1 : (ctx.hitstop - 1) * 0.125; superT = superT < 0 ? 0 : superT > 1 ? 1 : superT; }
  if (superT > 0) { C.superX = ctx.superX; C.superY = ctx.superY; C.superF = ctx.superFacing; }
  if (!sup) C.superW = 0; // control may return now: never still be in a close-up
  else C.superW += (superT - C.superW) * (1 - Math.exp(-(superT > C.superW ? 14 : 22) * dt));
  if (C.superW > 0.001) {
    let w = C.superW; w = w > 1 ? 1 : w; w = w * w * (3 - 2 * w);
    let sd = (cam.superDistance || 300) * 0.01; sd = sd < 1.6 ? 1.6 : sd;
    const sx = C.superX, f = C.superF;
    ex += (sx + f * 1.25 - ex) * w; ey += (floorY + 1.05 - ey) * w; ez += (oz + sd * 0.85 - ez) * w;
    tx += (sx + f * 0.1 - tx) * w; ty += (C.superY + 1.2 - ty) * w; tz += (oz - tz) * w;
    fov += (fovBase * 0.85 - fov) * w;
  }

  // ---- area change: settle down from above
  if (C.dropY > 0.001) { ey += C.dropY; ty += C.dropY * 0.35; C.dropY *= Math.exp(-dt * 3.5); }

  // ---- shake (trauma squared, smooth value noise written out); reduce option keeps a hint of it
  C.trauma = C.trauma - dt * 1.5 > 0 ? C.trauma - dt * 1.5 : 0;
  const sh = C.trauma * C.trauma * (C.reduceShake ? 0.15 : 1);
  let roll = 0;
  if (sh > 0) {
    const n = dT * 34;
    for (let q = 0; q < 5; q++) {
      const x = q === 0 ? n : q === 1 ? n + 57.3 : q === 2 ? n + 13.1 : q === 3 ? n + 91.7 : dT * 21 + 300;
      // x >= 0 here, so |0 floors it (Math.floor can hand back a boxed double)
      const i = x | 0, fr = x - i, u = fr * fr * (3 - 2 * fr);
      const ha = Math.sin(i * 127.1 + 311.7) * 43758.5453, hb = Math.sin((i + 1) * 127.1 + 311.7) * 43758.5453;
      let fa = ha - (ha | 0), fb = hb - (hb | 0);
      fa = fa < 0 ? fa + 1 : fa; fb = fb < 0 ? fb + 1 : fb;
      const a = fa * 2 - 1, b = fb * 2 - 1;
      const v = a + (b - a) * u;
      if (q === 0) ex += v * 0.075 * sh; else if (q === 1) ey += v * 0.06 * sh;
      else if (q === 2) tx += v * 0.05 * sh; else if (q === 3) ty += v * 0.05 * sh; else roll = sh * v * 0.02;
    }
  }
  C.roll = roll;

  C.eye[0] = ex; C.eye[1] = ey; C.eye[2] = ez;
  C.target[0] = tx; C.target[1] = ty; C.target[2] = tz;
  C.fov = fov;
  LA[0] = ex; LA[1] = ey; LA[2] = ez; LA[3] = tx; LA[4] = ty; LA[5] = tz; LA[6] = Math.sin(roll); LA[7] = Math.cos(roll); LA[8] = 0;
  lookAtQ(C.view);
  LA[9] = fov; LA[10] = ctx.aspect;
  perspQ(C.proj);
  mul4(C.viewProj, C.proj, C.view);
}

/** View matrix from LA (eye, target, up). */
function lookAtQ(o) {
  const ex = LA[0], ey = LA[1], ez = LA[2], ux = LA[6], uy = LA[7], uz = LA[8];
  let zx = ex - LA[3], zy = ey - LA[4], zz = ez - LA[5];
  let l = Math.sqrt(zx * zx + zy * zy + zz * zz) || 1; zx /= l; zy /= l; zz /= l;
  let xx = uy * zz - uz * zy, xy = uz * zx - ux * zz, xz = ux * zy - uy * zx;
  l = Math.sqrt(xx * xx + xy * xy + xz * xz) || 1; xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
  o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
  o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
  o[12] = -(xx * ex + xy * ey + xz * ez);
  o[13] = -(yx * ex + yy * ey + yz * ez);
  o[14] = -(zx * ex + zy * ey + zz * ez);
  o[15] = 1;
}

/** Perspective from LA[9] (fovy) and LA[10] (aspect), near 0.1, far 260. */
function perspQ(o) {
  const aspect = LA[10];
  const f = 1 / Math.tan(LA[9] * 0.5), near = 0.1, far = 260, nf = 1 / (near - far);
  o[0] = f / aspect; o[1] = 0; o[2] = 0; o[3] = 0;
  o[4] = 0; o[5] = f; o[6] = 0; o[7] = 0;
  o[8] = 0; o[9] = 0; o[10] = (far + near) * nf; o[11] = -1;
  o[12] = 0; o[13] = 0; o[14] = 2 * far * near * nf; o[15] = 0;
}

function mul4(o, a, b) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
}
