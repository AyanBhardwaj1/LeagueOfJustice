// League of Justice: renderer. Owner: render.
// createRenderer(canvas, { quality }) -> { frame(viewPrev, viewNow, alpha, events), resize(), load(), stats, setOptions() }
// (CONTRACT section 7). Plain WebGL2: one shadow pass (moving key light), one MSAA scene pass, resolve, post.
// frame() allocates nothing: every buffer, batch, pool and scratch object is made here or in load().
// Works with null views (draws the stage backdrop with an idle camera) and before load() (grey-box room).

import {
  createGL, useProgram, bindVAO, bindFBO, viewport, setBlend, setDepth, setCull, resetState,
  drawElementsInstanced, drawElements, drawArrays, drawArraysInstanced, createProgram, createBuffer, attribs,
  createSceneTarget, createShadowTarget, BLEND_OFF, BLEND_ALPHA, BLEND_ADD,
} from './gl.js';
import { BLOB_VS, CAPS_VS, BODY_FS, DEPTH_FS, STAGE_VS, STAGE_FS, FX_VS, FX_FS, BOX_VS, BOX_FS, POST_VS, POST_FS } from './shaders.js';
import { buildBlobMesh, buildCapsuleMesh } from './meshes.js';
import { createBatch, pushBox, pushBlob, BLOB_FLOATS, CAPS_FLOATS } from './inst.js';
import { createDynRes, setLimit, dynResFrame, sizeFor } from './dynres.js';
import { createCamera, updateCamera, cameraHit, cameraShake, cameraDrop } from './camera.js';
import { createAnimator, updateAnimator, emitAnimator, animHit, animConnect } from './animator.js';
import { buildStage, hexLin, SV_FLOATS } from './stage.js';
import {
  createFx, updateFx, clearFx, hitSpark, blockSpark, perfectRing, dust, sweat, burst, trail, chips, debris, updateDebris,
  FX_FLOATS, rand,
} from './fx.js';
import { clamp, damp, mat4LookAt, mat4Ortho, mat4Mul } from './mathx.js';

// event types (src/sim/events.js; duplicated as numbers so the renderer loads without the sim)
const EV_HIT = 1, EV_BLOCK = 2, EV_PERFECT = 3, EV_THROW = 6, EV_BREAKAWAY = 8, EV_KO = 9, EV_ROUND_START = 10,
  EV_WALL_SPLAT = 14, EV_WALL_BREAK = 15, EV_FLOOR_BREAK = 16, EV_GROUND_BOUNCE = 17, EV_KNOCKDOWN = 18, EV_WAKEUP = 19,
  EV_SUPER_FLASH = 20, EV_VOW_START = 22, EV_JUMP = 24, EV_LAND = 25, EV_DASH = 26, EV_TRAIT = 27,
  EV_PROJ_SPAWN = 29, EV_PROJ_HIT = 30, EV_STAGE_TRANSITION = 31;
const F_COUNTER = 1, F_LAUNCH = 4, F_SUPER = 64, F_KO = 1024;

const DU = 0.16; // dust colour (linear, unlit)
const MAX_BLOBS = 640, MAX_CAPS = 96, MAX_BOXES = 96;
const SHADOW_HALF_W = 8.5, SHADOW_HALF_H = 5.5;

const QUALITY = {
  low: { samples: 0, shadow: 1024, fixedPixels: 600000, dynamic: false },
  medium: { samples: 2, shadow: 1536, fixedPixels: 900000, dynamic: false },
  high: { samples: 4, shadow: 2048, fixedPixels: 2300000, dynamic: false },
  auto: { samples: 4, shadow: 2048, fixedPixels: 0, dynamic: true },
};

export function createRenderer(canvas, opts) {
  const o = opts || {};
  const stats = {
    fps: 0, cpuMs: 0, gpuMs: -1, drawCalls: 0, triangles: 0, pixels: 0, scale: 1, dpr: 1,
    gpuName: '', timerQuery: false, internalW: 0, internalH: 0, quality: 'auto', samples: 0, shadowSize: 0,
    targetMB: 0, error: '',
  };
  const S = createGL(canvas);
  if (!S) {
    stats.error = 'WebGL2 is not available';
    return { stats, frame() {}, resize() {}, setOptions() {}, async load() {}, dispose() {} };
  }
  const gl = S.gl;
  stats.gpuName = S.ext.dbg ? gl.getParameter(S.ext.dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  stats.timerQuery = !!S.ext.timer;

  const options = { reduceFlash: false, reduceShake: false, showBoxes: false, colorBlind: false };
  let qname = QUALITY[o.quality] ? o.quality : 'auto';
  let Q = QUALITY[qname];

  // ------------------------------------------------------------ programs
  const P = {
    blob: createProgram(S, 'blob', BLOB_VS(false), BODY_FS),
    blobSh: createProgram(S, 'blobShadow', BLOB_VS(true), DEPTH_FS),
    caps: createProgram(S, 'caps', CAPS_VS(false), BODY_FS),
    capsSh: createProgram(S, 'capsShadow', CAPS_VS(true), DEPTH_FS),
    stage: createProgram(S, 'stage', STAGE_VS(false), STAGE_FS),
    stageSh: createProgram(S, 'stageShadow', STAGE_VS(true), DEPTH_FS),
    fx: createProgram(S, 'fx', FX_VS, FX_FS),
    box: createProgram(S, 'box', BOX_VS, BOX_FS),
    post: createProgram(S, 'post', POST_VS, POST_FS),
  };
  // samplers: shadow map on unit 0 (shared with chartech), scene on unit 1
  for (const k of ['blob', 'caps', 'stage']) { useProgram(S, P[k]); if (P[k].u.uShadowMap) gl.uniform1i(P[k].u.uShadowMap, 0); }
  useProgram(S, P.post); gl.uniform1i(P.post.u.uScene, 1);

  // ------------------------------------------------------------ frame uniforms
  const U = new Float32Array(104);
  const ubo = createBuffer(S, gl.UNIFORM_BUFFER, U.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, ubo);

  // ------------------------------------------------------------ meshes + instance buffers
  const F32 = gl.FLOAT;
  const blobMesh = buildBlobMesh(6), capsMesh = buildCapsuleMesh(16, 5);
  const Bb = createBatch(MAX_BLOBS, BLOB_FLOATS), Cb = createBatch(MAX_CAPS, CAPS_FLOATS);
  const blobVAO = gl.createVertexArray();
  gl.bindVertexArray(blobVAO);
  attribs(S, createBuffer(S, gl.ARRAY_BUFFER, blobMesh.verts), 24, [[0, 3, F32, false, 0], [1, 3, F32, false, 12]], 0);
  createBuffer(S, gl.ELEMENT_ARRAY_BUFFER, blobMesh.idx);
  const blobInst = createBuffer(S, gl.ARRAY_BUFFER, MAX_BLOBS * BLOB_FLOATS * 4, gl.DYNAMIC_DRAW);
  attribs(S, blobInst, 80, [[2, 4, F32, false, 0], [3, 4, F32, false, 16], [4, 4, F32, false, 32], [5, 4, F32, false, 48], [6, 4, F32, false, 64]], 1);
  const capsVAO = gl.createVertexArray();
  gl.bindVertexArray(capsVAO);
  attribs(S, createBuffer(S, gl.ARRAY_BUFFER, capsMesh.verts), 16, [[0, 3, F32, false, 0], [1, 1, F32, false, 12]], 0);
  createBuffer(S, gl.ELEMENT_ARRAY_BUFFER, capsMesh.idx);
  const capsInst = createBuffer(S, gl.ARRAY_BUFFER, MAX_CAPS * CAPS_FLOATS * 4, gl.DYNAMIC_DRAW);
  attribs(S, capsInst, 80, [[2, 4, F32, false, 0], [3, 4, F32, false, 16], [4, 4, F32, false, 32], [5, 4, F32, false, 48], [6, 4, F32, false, 64]], 1);

  const fx = createFx();
  function fxVAO(maxN) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = createBuffer(S, gl.ARRAY_BUFFER, maxN * FX_FLOATS * 4, gl.DYNAMIC_DRAW);
    attribs(S, buf, 64, [[0, 4, F32, false, 0], [1, 4, F32, false, 16], [2, 4, F32, false, 32], [3, 4, F32, false, 48]], 1);
    return { vao, buf };
  }
  const fxAdd = fxVAO(fx.add.max), fxAlpha = fxVAO(fx.alpha.max);
  const boxData = new Float32Array(MAX_BOXES * 8);
  const boxVAO = gl.createVertexArray();
  gl.bindVertexArray(boxVAO);
  const boxBuf = createBuffer(S, gl.ARRAY_BUFFER, boxData.byteLength, gl.DYNAMIC_DRAW);
  attribs(S, boxBuf, 32, [[0, 4, F32, false, 0], [1, 4, F32, false, 16]], 1);
  const emptyVAO = gl.createVertexArray();
  gl.bindVertexArray(null);
  S.vao = null;

  // ------------------------------------------------------------ targets
  let T = null, SH = null;
  function allocTargets(w, h) {
    if (T && T.w >= w && T.h >= h && T.reqSamples === Q.samples) return;
    if (T) {
      gl.deleteFramebuffer(T.resolveFbo); gl.deleteTexture(T.tex);
      if (T.msFbo !== T.resolveFbo) { gl.deleteFramebuffer(T.msFbo); gl.deleteRenderbuffer(T.msColor); }
      gl.deleteRenderbuffer(T.msDepth);
    }
    T = createSceneTarget(S, w, h, Q.samples);
    T.reqSamples = Q.samples;
    stats.samples = T.samples;
  }
  function allocShadow() {
    if (SH && SH.size === Q.shadow) return;
    if (SH) { gl.deleteFramebuffer(SH.fbo); gl.deleteTexture(SH.tex); }
    SH = createShadowTarget(S, Q.shadow);
    stats.shadowSize = SH.size;
  }
  allocShadow();

  const D = createDynRes({ fixed: !Q.dynamic, startPixels: Q.fixedPixels || undefined });
  const isize = new Int32Array(2);
  const MAX_CANVAS_PIXELS = 2300000;

  function resize() {
    const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
    const cw = canvas.clientWidth || canvas.width || 960, ch = canvas.clientHeight || canvas.height || 540;
    let bw = cw * dpr, bh = ch * dpr;
    const k = Math.min(1, Math.sqrt(MAX_CANVAS_PIXELS / (bw * bh)));
    bw = Math.max(16, Math.round(bw * k)); bh = Math.max(16, Math.round(bh * k));
    if (canvas.width !== bw) canvas.width = bw;
    if (canvas.height !== bh) canvas.height = bh;
    stats.dpr = dpr;
    allocTargets(bw, bh);
    setLimit(D, bw * bh);
    if (!Q.dynamic) D.pixels = Math.min(Q.fixedPixels, bw * bh);
    stats.targetMB = Math.round((T.bytes + SH.bytes) / 1048576);
  }

  // ------------------------------------------------------------ stage
  let stage = null, stageVAO = null, stageIdxType = gl.UNSIGNED_INT;
  const wallSide = new Int8Array(2); // 1 = broken (index 0 left, 1 right)
  function uploadStage(st) {
    if (stageVAO) gl.deleteVertexArray(stageVAO);
    stage = st;
    stageVAO = gl.createVertexArray();
    gl.bindVertexArray(stageVAO);
    const stride = SV_FLOATS * 4;
    attribs(S, createBuffer(S, gl.ARRAY_BUFFER, st.verts), stride,
      [[0, 3, F32, false, 0], [1, 3, F32, false, 12], [2, 3, F32, false, 24], [3, 3, F32, false, 36], [4, 2, F32, false, 48]], 0);
    createBuffer(S, gl.ELEMENT_ARRAY_BUFFER, st.idx);
    gl.bindVertexArray(null); S.vao = null;
    for (let a = 0; a < st.areas.length; a++) {
      const A = st.areas[a];
      let first = 1e12, last = 0, cf = 1e12, cl = 0;
      for (const r of A.ranges) {
        first = Math.min(first, r.first); last = Math.max(last, r.first + r.count);
        if (r.casts) { cf = Math.min(cf, r.first); cl = Math.max(cl, r.first + r.count); }
      }
      A.drawFirst = first; A.drawCount = Math.max(0, last - first);
      A.castFirst = cf; A.castCount = Math.max(0, cl - cf);
      prepLight(A);
    }
    wallSide[0] = 0; wallSide[1] = 0;
  }
  // light block -> linear floats once
  function prepLight(A) {
    const L = A.light || {};
    const key = L.key || {}, rim = L.rim || {}, amb = L.ambient || {}, fog = L.fog || {};
    const kd = key.dir || [-0.42, 0.78, 0.46];
    const kl = Math.hypot(kd[0], kd[1], kd[2]) || 1;
    const rd = rim.dir || [0.55, 0.3, -0.78];
    const rl = Math.hypot(rd[0], rd[1], rd[2]) || 1;
    const c = new Float32Array(3);
    const lt = {
      key: new Float32Array([kd[0] / kl, kd[1] / kl, kd[2] / kl]), keyCol: new Float32Array(3),
      rim: new Float32Array([rd[0] / rl, rd[1] / rl, rd[2] / rl]), rimCol: new Float32Array(3), rimI: rim.intensity != null ? rim.intensity : 1,
      sky: new Float32Array(3), ground: new Float32Array(3), fog: new Float32Array(3),
      fogNear: (fog.near || 2500) / 100, fogFar: (fog.far || 12000) / 100,
      exposure: Math.pow(2, L.exposure || 0), shadow: key.shadow === false ? 0 : 0.85,
    };
    const ki = (key.intensity != null ? key.intensity : 1) * 2.4;
    hexLin(key.color || '#f2efe8', c, 0); lt.keyCol[0] = c[0] * ki; lt.keyCol[1] = c[1] * ki; lt.keyCol[2] = c[2] * ki;
    hexLin(rim.color || '#cfe0ff', c, 0); lt.rimCol[0] = c[0]; lt.rimCol[1] = c[1]; lt.rimCol[2] = c[2];
    const ai = (amb.intensity != null ? amb.intensity : 0.55) * 0.9;
    hexLin(amb.sky || '#8d939c', c, 0); lt.sky[0] = c[0] * ai; lt.sky[1] = c[1] * ai; lt.sky[2] = c[2] * ai;
    hexLin(amb.ground || '#4a4c50', c, 0); lt.ground[0] = c[0] * ai; lt.ground[1] = c[1] * ai; lt.ground[2] = c[2] * ai;
    hexLin(fog.color || '#9aa0a8', c, 0); lt.fog[0] = c[0] * 0.25; lt.fog[1] = c[1] * 0.25; lt.fog[2] = c[2] * 0.25;
    A.lt = lt;
  }
  uploadStage(buildStage(null));

  // ------------------------------------------------------------ fighters
  let anims = [createAnimator(null, 0), createAnimator(null, 1)];
  const accent = [new Float32Array([1.6, 0.9, 0.4]), new Float32Array([0.5, 0.9, 1.6])];
  function setAccent(i, json) {
    const cols = json && json.body && json.body.colors;
    const c = accent[i];
    hexLin((cols && cols[2]) || (i ? '#5aa8ff' : '#ffa040'), c, 0);
    const m = Math.max(c[0], c[1], c[2], 0.05);
    c[0] = c[0] / m * 1.8; c[1] = c[1] / m * 1.8; c[2] = c[2] / m * 1.8;
  }
  setAccent(0, null); setAccent(1, null);

  async function load(args) {
    const a = args || {};
    const fj = a.fighters || [];
    anims = [createAnimator(fj[0] || null, 0), createAnimator(fj[1] || null, 1)];
    setAccent(0, fj[0]); setAccent(1, fj[1]);
    uploadStage(buildStage(a.stage || null));
    clearFx(fx);
    cam.ready = false;
  }

  // ------------------------------------------------------------ per-frame state (all preallocated)
  const cam = createCamera();
  const camCtx = { x0: 0, y0: 0, x1: 0, y1: 0, floorY: 0, originX: 0, cam: null, aspect: 16 / 9, dt: 0, t: 0,
    phase: 'fight', superBy: -1, superX: 0, superY: 0, superFacing: 1, hitstop: 0, koX: 0, hasFighters: false };
  const lightView = new Float32Array(16), lightProj = new Float32Array(16), lightVP = new Float32Array(16);
  let lastNow = 0, time = 0, fpsAcc = 0, fpsN = 0;
  let flashAmt = 0, pulse = 0, superDark = 0, koDesat = 0;
  const flashCol = new Float32Array([1, 1, 1]);
  let lastArea = -1, lastSimFrame = -1, moteClock = 0;
  // GPU timer queries (ring of 4, never overlapping)
  const queries = [];
  let qHead = 0, qActive = null;
  if (S.ext.timer) for (let i = 0; i < 4; i++) queries.push({ q: gl.createQuery(), busy: false });

  function setOptions(op) {
    if (!op) return;
    if (op.reduceFlash !== undefined) options.reduceFlash = !!op.reduceFlash;
    if (op.reduceShake !== undefined) { options.reduceShake = !!op.reduceShake; cam.reduceShake = options.reduceShake; }
    if (op.showBoxes !== undefined) options.showBoxes = !!op.showBoxes;
    if (op.colorBlind !== undefined) options.colorBlind = !!op.colorBlind;
    if (op.quality !== undefined && QUALITY[op.quality] && op.quality !== qname) {
      qname = op.quality; Q = QUALITY[qname];
      D.fixed = !Q.dynamic;
      if (Q.dynamic) D.pixels = Math.min(D.startPixels, canvas.width * canvas.height);
      allocShadow();
      resize(); // re-allocates the scene target if the sample count changed
    }
    stats.quality = qname;
  }
  stats.quality = qname;

  // ------------------------------------------------------------ events
  function area() { return stage.areas[lastArea >= 0 && lastArea < stage.areas.length ? lastArea : 0]; }

  function processEvents(ev, vn) {
    if (!ev || !ev.data || !vn) return;
    const d = ev.data, n = Math.min(ev.count | 0, (d.length / 8) | 0);
    const A = area();
    const ox = A.origin[0], oy = A.origin[1];
    const reduce = options.reduceFlash;
    for (let i = 0; i < n; i++) {
      const o = i * 8;
      const type = d[o], pl = d[o + 2], a = d[o + 3], b = d[o + 4], c = d[o + 5];
      const x = ox + d[o + 6] / 100, y = oy + d[o + 7] / 100;
      const pi = pl === 0 || pl === 1 ? pl : 0;
      const me = vn.p[pi], other = vn.p[1 - pi];
      const dir = me.facing < 0 ? -1 : 1;
      switch (type) {
        case EV_HIT: {
          const strength = clamp(b, 0, 4), counter = (c & F_COUNTER) !== 0;
          const cc = accent[pi];
          hitSpark(fx, x, y, 0.25, dir, strength, counter, cc[0], cc[1], cc[2], reduce);
          animHit(anims[1 - pi], strength, d[o + 7] - other.y * 100, false, c);
          animConnect(anims[pi], strength);
          cameraHit(cam, strength, x, y, counter);
          if (strength >= 3) { sweat(fx, ox + other.x, oy + other.y + anims[1 - pi].P.H * 0.92, 0.1, dir, 4 + strength * 2); pulse = Math.min(1, pulse + 0.45 + 0.15 * strength); }
          if (counter || (c & F_SUPER)) {
            flashAmt = Math.max(flashAmt, (counter ? 0.16 : 0.12) * (reduce ? 0.25 : 1));
            flashCol[0] = 1; flashCol[1] = 0.95; flashCol[2] = 0.85;
          }
          if (c & F_KO) { flashAmt = Math.max(flashAmt, reduce ? 0.1 : 0.4); cameraShake(cam, 0.5); }
          if (c & F_LAUNCH) dust(fx, ox + other.x, oy, 0.1, 0.5, dir, DU, DU * 0.96, DU * 0.9);
          break;
        }
        case EV_BLOCK: {
          const strength = clamp(b, 0, 4);
          blockSpark(fx, x, y, 0.25, dir, strength, reduce);
          animHit(anims[1 - pi], strength, d[o + 7] - other.y * 100, true, c);
          cameraShake(cam, 0.04 + strength * 0.04);
          if (strength >= 2) dust(fx, ox + other.x - dir * 0.15, oy, 0.1, 0.1 + strength * 0.08, -dir, DU, DU * 0.96, DU * 0.9);
          break;
        }
        case EV_PERFECT:
          perfectRing(fx, x, y, 0.3, reduce);
          flashAmt = Math.max(flashAmt, reduce ? 0.03 : 0.1); flashCol[0] = 0.7; flashCol[1] = 0.9; flashCol[2] = 1;
          break;
        case EV_THROW: case EV_BREAKAWAY:
          burst(fx, ox + (me.x + other.x) * 0.5, oy + 1.2, 0.2, 1.2, 1.1, 1.0, 0.5, 8);
          cameraShake(cam, 0.15);
          break;
        case EV_WALL_SPLAT: {
          const wx = ox + (a < 0 ? -1 : 1) * Math.min(A.halfWidth, 6.2);
          chips(fx, wx, oy + 1.3, 0.1, 14, a < 0 ? 1 : -1, 0.55, 0.57, 0.6);
          dust(fx, wx, oy + 1.0, 0.1, 0.8, a < 0 ? 1 : -1, DU, DU, DU);
          cameraShake(cam, 0.45);
          break;
        }
        case EV_WALL_BREAK: breakWall(a < 0 ? 0 : 1, A); break;
        case EV_FLOOR_BREAK:
          for (let k = 0; k < 18; k++) {
            debris(fx, ox + (rand(fx) - 0.5) * 3, oy - 0.1, (rand(fx) - 0.5) * 2, (rand(fx) - 0.5) * 4, 1 + rand(fx) * 4, (rand(fx) - 0.5) * 3,
              0.15 + rand(fx) * 0.25, 0.05 + rand(fx) * 0.08, 0.12 + rand(fx) * 0.2, 0.06, 0.065, 0.07, 3);
          }
          cameraShake(cam, 0.8); flashAmt = Math.max(flashAmt, reduce ? 0.05 : 0.25);
          break;
        case EV_GROUND_BOUNCE: case EV_KNOCKDOWN:
          dust(fx, ox + me.x, oy, 0.1, type === EV_GROUND_BOUNCE ? 1.1 : 0.8, 0, DU, DU * 0.96, DU * 0.9);
          cameraShake(cam, type === EV_GROUND_BOUNCE ? 0.3 : 0.15);
          break;
        case EV_LAND:
          dust(fx, ox + me.x, oy, 0.1, clamp((a | 0) / 2000, 0.15, 0.9), 0, DU, DU * 0.96, DU * 0.9);
          break;
        case EV_DASH:
          dust(fx, ox + me.x - (a < 0 ? -1 : 1) * dir * 0.2, oy, 0.1, 0.35, -(a < 0 ? -1 : 1) * dir, DU, DU * 0.96, DU * 0.9);
          break;
        case EV_JUMP: dust(fx, ox + me.x, oy, 0.1, 0.2, 0, DU, DU * 0.96, DU * 0.9); break;
        case EV_WAKEUP: dust(fx, ox + me.x, oy, 0.1, 0.25, 0, DU, DU * 0.96, DU * 0.9); break;
        case EV_SUPER_FLASH: case EV_VOW_START: {
          const cc = accent[pi];
          burst(fx, ox + me.x + dir * 0.1, oy + me.y + anims[pi].P.H * 0.6, 0.3, cc[0] * 1.5, cc[1] * 1.5, cc[2] * 1.5, 1.2, 18);
          flashAmt = Math.max(flashAmt, reduce ? 0.05 : 0.22); flashCol[0] = cc[0] * 0.5; flashCol[1] = cc[1] * 0.5; flashCol[2] = cc[2] * 0.5;
          superDark = 1;
          break;
        }
        case EV_TRAIT: {
          const cc = accent[pi];
          burst(fx, ox + me.x + dir * 0.3, oy + me.y + 1.2, 0.2, cc[0], cc[1], cc[2], 0.6, 8);
          break;
        }
        case EV_PROJ_SPAWN: { const cc = accent[pi]; burst(fx, x, y, 0.25, cc[0], cc[1], cc[2], 0.5, 6); break; }
        case EV_PROJ_HIT: { const cc = accent[pi]; burst(fx, x, y, 0.25, cc[0] * 1.4, cc[1] * 1.4, cc[2] * 1.4, 0.9, 12); cameraShake(cam, 0.2); break; }
        case EV_KO:
          flashAmt = Math.max(flashAmt, reduce ? 0.08 : 0.35); flashCol[0] = 1; flashCol[1] = 1; flashCol[2] = 1;
          cameraShake(cam, 0.6); pulse = 1;
          break;
        case EV_ROUND_START:
          wallSide[0] = 0; wallSide[1] = 0; clearFx(fx);
          break;
        case EV_STAGE_TRANSITION:
          cameraShake(cam, 0.6);
          break;
        default: break;
      }
    }
  }

  function breakWall(side, A) {
    if (wallSide[side]) return;
    wallSide[side] = 1;
    const s = side === 0 ? -1 : 1;
    for (let i = 0; i < A.pieces.length; i++) {
      const pc = A.pieces[i];
      if (pc.side !== s) continue;
      // each panel shatters into a few chunks flying outward
      for (let k = 0; k < 3; k++) {
        debris(fx, pc.x + (rand(fx) - 0.5) * 0.2, pc.y + (rand(fx) - 0.5) * pc.hy, pc.z + (rand(fx) - 0.5) * pc.hz,
          s * (2 + rand(fx) * 5), 1 + rand(fx) * 3.5, (rand(fx) - 0.3) * 3,
          pc.hx * (0.6 + rand(fx) * 0.5), pc.hy * (0.3 + rand(fx) * 0.3), pc.hz * (0.3 + rand(fx) * 0.3),
          pc.c[0] * 1.3, pc.c[1] * 1.3, pc.c[2] * 1.3, 4 + rand(fx) * 2);
      }
    }
    chips(fx, A.origin[0] + s * 6.2, A.origin[1] + 1.5, 0.1, 30, s, 0.5, 0.52, 0.55);
    dust(fx, A.origin[0] + s * 6.2, A.origin[1] + 0.5, 0.1, 1.5, s, DU, DU, DU);
    cameraShake(cam, 1);
    flashAmt = Math.max(flashAmt, options.reduceFlash ? 0.06 : 0.3); flashCol[0] = 1; flashCol[1] = 0.95; flashCol[2] = 0.9;
  }

  // ------------------------------------------------------------ uniforms
  function fillUBO(A) {
    const lt = A.lt;
    U.set(cam.viewProj, 0); U.set(cam.view, 16);
    // shadow matrix: light clip -> uv/depth 0..1
    for (let i = 0; i < 16; i++) U[32 + i] = lightVP[i];
    for (let c = 0; c < 4; c++) {
      const b = 32 + c * 4;
      U[b] = U[b] * 0.5 + U[b + 3] * 0.5; U[b + 1] = U[b + 1] * 0.5 + U[b + 3] * 0.5; U[b + 2] = U[b + 2] * 0.5 + U[b + 3] * 0.5;
    }
    U[48] = cam.eye[0]; U[49] = cam.eye[1]; U[50] = cam.eye[2]; U[51] = time;
    U[52] = keyDir[0]; U[53] = keyDir[1]; U[54] = keyDir[2]; U[55] = lt.shadow;
    const kb = 1 - superDark * 0.55;
    U[56] = lt.keyCol[0] * kb; U[57] = lt.keyCol[1] * kb; U[58] = lt.keyCol[2] * kb; U[59] = lt.exposure * 1.25;
    U[60] = lt.sky[0]; U[61] = lt.sky[1]; U[62] = lt.sky[2]; U[63] = 2.3 / Math.max(lt.fogFar - lt.fogNear, 1);
    U[64] = lt.ground[0]; U[65] = lt.ground[1]; U[66] = lt.ground[2]; U[67] = lt.fogNear;
    U[68] = lt.fog[0]; U[69] = lt.fog[1]; U[70] = lt.fog[2]; U[71] = 0.04;
    // one rim light per fighter: from behind the fighter's back, tinted toward the fighter's accent
    for (let i = 0; i < 2; i++) {
      const f = anims[i].facing;
      U[72 + i * 4] = -f * Math.abs(lt.rim[0]) * 0.9; U[73 + i * 4] = lt.rim[1] + 0.1; U[74 + i * 4] = lt.rim[2]; U[75 + i * 4] = lt.rimI * 1.1 * (1 + superDark * 0.6);
      const ac = accent[i];
      U[80 + i * 4] = lt.rimCol[0] * 0.75 + ac[0] * 0.12; U[81 + i * 4] = lt.rimCol[1] * 0.75 + ac[1] * 0.12; U[82 + i * 4] = lt.rimCol[2] * 0.75 + ac[2] * 0.12; U[83 + i * 4] = 0;
    }
    U[88] = flashCol[0]; U[89] = flashCol[1]; U[90] = flashCol[2]; U[91] = flashAmt * 0.5;
    U[92] = 1 / SH.size; U[93] = 0.0015; U[94] = 0.44; U[95] = 0.3;
    U[96] = 0.55; U[97] = 0.35; U[98] = 0.76; U[99] = 0;
    U[100] = lt.sky[0] * 0.25; U[101] = lt.sky[1] * 0.25; U[102] = lt.sky[2] * 0.3; U[103] = 0;
    gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, U);
  }

  const keyDir = new Float32Array(3);
  function updateLight(A) {
    const lt = A.lt;
    // the key light sways slowly (one moving light): yaw and a little pitch
    const yaw = Math.sin(time * 0.11) * 0.22, pit = Math.sin(time * 0.07 + 1.1) * 0.06;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    let x = lt.key[0] * cy + lt.key[2] * sy, y = lt.key[1] + pit, z = -lt.key[0] * sy + lt.key[2] * cy;
    const l = Math.hypot(x, y, z) || 1;
    keyDir[0] = x / l; keyDir[1] = y / l; keyDir[2] = z / l;
    // shadow frustum follows the fight; the pool drifts a little around it; centre snapped to texels
    const tex = (2 * SHADOW_HALF_W) / SH.size;
    let cx = cam.cx + Math.sin(time * 0.13) * 0.8;
    cx = Math.round(cx / tex) * tex;
    const cyy = A.floorY + 1.2;
    const dist = 30;
    mat4LookAt(lightView, cx + keyDir[0] * dist, cyy + keyDir[1] * dist, keyDir[2] * dist, cx, cyy, 0, 0, 1, 0);
    mat4Ortho(lightProj, -SHADOW_HALF_W, SHADOW_HALF_W, -SHADOW_HALF_H, SHADOW_HALF_H, 1, 60);
    mat4Mul(lightVP, lightProj, lightView);
  }

  // ------------------------------------------------------------ batches
  function emitStageDynamic(A, vn) {
    // breakable wall panels (hidden on a broken side), cracked by view.stage.cracks when the sim provides it
    const cracks = vn && vn.stage && typeof vn.stage.cracks === 'number' ? vn.stage.cracks : 0;
    for (let i = 0; i < A.pieces.length; i++) {
      const pc = A.pieces[i];
      const side = pc.side < 0 ? 0 : 1;
      if (wallSide[side]) continue;
      const j = cracks > 0 ? cracks * 0.012 * (((pc.seed * 7) % 5) - 2) : 0;
      pushBox(Bb, pc.x + j, pc.y, pc.z, pc.hx, pc.hy * (1 - cracks * 0.01), pc.hz, 0.03, 3, pc.c[0], pc.c[1], pc.c[2], 0.15);
    }
    // props (crates, plates)
    const objs = vn && vn.stage && vn.stage.objects;
    for (let i = 0; i < A.props.length; i++) {
      const pr = A.props[i];
      let px = pr.x;
      if (objs && objs[pr.index]) {
        const ob = objs[pr.index];
        if (ob.active === false || ob.state === 'gone' || ob.state === 'broken' || ob.state === 'used') continue;
        if (typeof ob.x === 'number' && ob.kind) px = A.origin[0] + ob.x; // view objects are in metres
      }
      if (pr.kind === 'crate') {
        pushBox(Bb, px, pr.y, pr.z, pr.hx, pr.hy, pr.hz, 0.03, 0, pr.c[0], pr.c[1], pr.c[2], 0.1);
        pushBox(Bb, px, pr.y, pr.z + pr.hz + 0.003, pr.hx * 0.86, pr.hy * 0.86, 0.01, 0.005, 0, pr.c[0] * 0.6, pr.c[1] * 0.6, pr.c[2] * 0.6, 0.1);
      } else {
        pushBox(Bb, px, pr.y, pr.z, pr.hx, pr.hy, pr.hz, 0.02, 2, pr.c[0], pr.c[1], pr.c[2], 0.6);
      }
    }
  }

  function emitProjectiles(vn, A, advanced) {
    if (!vn || !vn.ents) return;
    for (let i = 0; i < vn.ents.length; i++) {
      const e = vn.ents[i];
      if (!e || !e.active) continue;
      const own = e.owner === 1 ? 1 : 0;
      const cc = accent[own];
      const x = A.origin[0] + e.x, y = A.origin[1] + e.y;
      const pulseK = 1 + 0.15 * Math.sin(time * 30 + i);
      pushBlob(Bb, x, y, 0.1, 0, 1, 0, 0, 0.2 * pulseK, 0, 1, 0, 0.16 * pulseK, 0, 0, 1, 0.16 * pulseK, 4, -1, 0, cc[0] * 0.6, cc[1] * 0.6, cc[2] * 0.6, 0.5);
      if (advanced) trail(fx, x - (e.vx || 0) * 0.02, y, 0.1, cc[0], cc[1], cc[2], 0.32);
    }
  }

  function emitBoxes(vn, vp, alpha, A) {
    let n = 0;
    if (!vn) return 0;
    const cb = options.colorBlind;
    for (let i = 0; i < 2; i++) {
      const p = vn.p[i];
      const q = vp ? vp.p[i] : p;
      const dx = A.origin[0] + (q.x + (p.x - q.x) * alpha - p.x), dy = A.origin[1] + (q.y + (p.y - q.y) * alpha - p.y);
      for (let k = 0; k < (p.nHurt | 0) && n < MAX_BOXES; k++, n++) {
        const o = n * 8, s = k * 4;
        boxData[o] = p.hurt[s] + dx; boxData[o + 1] = p.hurt[s + 1] + dy; boxData[o + 2] = p.hurt[s + 2] + dx; boxData[o + 3] = p.hurt[s + 3] + dy;
        boxData[o + 4] = cb ? 0.2 : 0.25; boxData[o + 5] = cb ? 0.45 : 0.85; boxData[o + 6] = 1.0; boxData[o + 7] = 0.18;
      }
      for (let k = 0; k < (p.nHit | 0) && n < MAX_BOXES; k++, n++) {
        const o = n * 8, s = k * 4;
        boxData[o] = p.hit[s] + dx; boxData[o + 1] = p.hit[s + 1] + dy; boxData[o + 2] = p.hit[s + 2] + dx; boxData[o + 3] = p.hit[s + 3] + dy;
        boxData[o + 4] = 1.0; boxData[o + 5] = cb ? 0.62 : 0.18; boxData[o + 6] = cb ? 0.0 : 0.15; boxData[o + 7] = 0.3;
      }
      if (p.push && n < MAX_BOXES) {
        const o = n * 8;
        boxData[o] = p.push[0] + dx; boxData[o + 1] = p.push[1] + dy; boxData[o + 2] = p.push[2] + dx; boxData[o + 3] = p.push[3] + dy;
        boxData[o + 4] = 1; boxData[o + 5] = 1; boxData[o + 6] = 1; boxData[o + 7] = 0.0;
        n++;
      }
    }
    return n;
  }

  // ------------------------------------------------------------ draw helpers
  function drawStage(A, shadow) {
    if (!stageVAO) return;
    bindVAO(S, stageVAO);
    if (shadow) drawElements(S, gl.TRIANGLES, A.castCount, stageIdxType, A.castFirst * 4);
    else drawElements(S, gl.TRIANGLES, A.drawCount, stageIdxType, A.drawFirst * 4);
  }
  function drawBodies(shadow) {
    if (Bb.n > 0) {
      useProgram(S, shadow ? P.blobSh : P.blob);
      if (shadow) gl.uniformMatrix4fv(P.blobSh.u.uLightVP, false, lightVP);
      bindVAO(S, blobVAO);
      drawElementsInstanced(S, gl.TRIANGLES, blobMesh.idx.length, gl.UNSIGNED_SHORT, 0, Bb.n, blobMesh.tris);
    }
    if (Cb.n > 0) {
      useProgram(S, shadow ? P.capsSh : P.caps);
      if (shadow) gl.uniformMatrix4fv(P.capsSh.u.uLightVP, false, lightVP);
      bindVAO(S, capsVAO);
      drawElementsInstanced(S, gl.TRIANGLES, capsMesh.idx.length, gl.UNSIGNED_SHORT, 0, Cb.n, capsMesh.tris);
    }
  }
  function drawFx(pool, v) {
    if (pool.n <= 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, v.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pool.inst, 0, pool.n * FX_FLOATS);
    bindVAO(S, v.vao);
    drawArraysInstanced(S, gl.TRIANGLE_STRIP, 0, 4, pool.n);
  }

  // ------------------------------------------------------------ frame
  function frame(vp, vn, alpha, events) {
    const now = performance.now();
    let dt = lastNow ? (now - lastNow) / 1000 : 1 / 60;
    const rawDt = dt;
    lastNow = now;
    if (dt > 0.1) dt = 0.1; if (dt < 0) dt = 0;
    time += dt;
    fpsAcc += rawDt; fpsN++;
    if (fpsAcc >= 0.5) { stats.fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
    if (gl.isContextLost()) return;
    if (!T) resize();
    S.drawCalls = 0; S.triangles = 0;
    if (alpha !== alpha || alpha < 0) alpha = 0; else if (alpha > 1) alpha = 1;
    if (!vp) vp = vn;

    // ---- GPU timing: read the oldest finished query
    if (queries.length) {
      const ext = S.ext.timer;
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      for (let i = 0; i < queries.length; i++) {
        const qq = queries[i];
        if (!qq.busy) continue;
        if (gl.getQueryParameter(qq.q, gl.QUERY_RESULT_AVAILABLE)) {
          const ns = gl.getQueryParameter(qq.q, gl.QUERY_RESULT);
          if (!disjoint) stats.gpuMs = Math.round(ns / 1e4) / 100;
          qq.busy = false;
        }
      }
      const qn = queries[qHead];
      if (!qn.busy) { gl.beginQuery(ext.TIME_ELAPSED_EXT, qn.q); qActive = qn; qHead = (qHead + 1) % queries.length; }
      else qActive = null;
    }

    // ---- dynamic resolution
    const ch = dynResFrame(D, rawDt, stats.gpuMs);
    void ch;
    const aspect = canvas.width / Math.max(canvas.height, 1);
    sizeFor(D, aspect, Math.min(T.w, canvas.width), Math.min(T.h, canvas.height), isize);
    const iw = isize[0], ih = isize[1];
    stats.internalW = iw; stats.internalH = ih; stats.pixels = iw * ih;
    stats.scale = Math.round((iw / canvas.width) * 1000) / 1000;

    // ---- area
    let ai = vn && vn.stage && typeof vn.stage.area === 'number' ? vn.stage.area | 0 : 0;
    if (ai < 0 || ai >= stage.areas.length) ai = 0;
    if (ai !== lastArea) { if (lastArea >= 0) { cameraDrop(cam, 1.6); clearFx(fx); cam.ready = false; } lastArea = ai; }
    const A = stage.areas[ai];
    const ox = A.origin[0], oy = A.origin[1], oz = A.origin[2];
    fx.floorY = A.floorY;

    // ---- events, then fighters
    processEvents(events, vn);
    const simFrame = vn ? vn.frame | 0 : 0;
    const advanced = simFrame !== lastSimFrame;
    lastSimFrame = simFrame;
    Bb.n = 0; Cb.n = 0;
    const globalStop = vn ? vn.hitstop > 0 : false;
    if (vn) {
      for (let i = 0; i < 2; i++) {
        updateAnimator(anims[i], vp.p[i], vn.p[i], alpha, simFrame, globalStop, time, dt, ox, oy, oz);
        emitAnimator(anims[i], Bb, Cb);
      }
    }

    // ---- camera
    const C = camCtx;
    C.hasFighters = !!vn;
    if (vn) {
      C.x0 = anims[0].worldX; C.y0 = anims[0].worldY; C.x1 = anims[1].worldX; C.y1 = anims[1].worldY;
      C.phase = vn.phase || 'fight'; C.superBy = vn.superBy == null ? -1 : vn.superBy; C.hitstop = vn.hitstop | 0;
      if (C.superBy === 0 || C.superBy === 1) { const sa = anims[C.superBy]; C.superX = sa.worldX; C.superY = sa.worldY; C.superFacing = sa.facing; }
      C.koX = vn.p[0].health <= 0 ? anims[0].worldX : anims[1].worldX;
    } else { C.phase = 'idle'; C.superBy = -1; C.hitstop = 0; }
    C.floorY = A.floorY; C.originX = ox; C.cam = A.camera; C.aspect = aspect; C.dt = dt; C.t = time;
    updateCamera(cam, C);
    updateLight(A);

    // ---- effects + stage dynamics
    const timeLow = vn && (vn.phase === 'fight') && vn.timer > 0 && vn.timer <= 10 ? 1 : 0;
    pulse *= Math.exp(-dt * 3.5);
    flashAmt *= Math.exp(-dt * 12);
    const superOn = vn && vn.phase === 'super' ? 1 : 0;
    superDark += (superOn - superDark) * damp(superOn ? 10 : 5, dt);
    const koOn = vn && (vn.phase === 'ko' || vn.phase === 'roundEnd' || vn.phase === 'matchEnd') ? 1 : 0;
    koDesat += (koOn - koDesat) * damp(koOn ? 2 : 6, dt);
    if (A.kind === 'basement') {
      moteClock += dt;
      if (moteClock > 0.12) { moteClock = 0; dust(fx, ox + 1 + (rand(fx) - 0.5) * 2.5, oy + 4.5, -0.5 + rand(fx), 0.05, 0, 0.3, 0.3, 0.32); }
    }
    emitProjectiles(vn, A, advanced);
    updateFx(fx, dt);
    updateDebris(fx, dt, A.floorY, Bb);
    emitStageDynamic(A, vn);

    // ---- upload instances
    if (Bb.n) { gl.bindBuffer(gl.ARRAY_BUFFER, blobInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Bb.data, 0, Bb.n * BLOB_FLOATS); }
    if (Cb.n) { gl.bindBuffer(gl.ARRAY_BUFFER, capsInst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, Cb.data, 0, Cb.n * CAPS_FLOATS); }
    fillUBO(A);

    // ---- shadow pass
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    bindFBO(S, SH.fbo);
    viewport(S, 0, 0, SH.size, SH.size);
    setDepth(S, 1, 1); setBlend(S, BLEND_OFF); setCull(S, 0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2.0);
    useProgram(S, P.stageSh); gl.uniformMatrix4fv(P.stageSh.u.uLightVP, false, lightVP);
    drawStage(A, true);
    drawBodies(true);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // ---- main pass
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, SH.tex);
    bindFBO(S, T.msFbo);
    viewport(S, 0, 0, iw, ih);
    gl.clearColor(0.02, 0.022, 0.03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    setDepth(S, 1, 1); setCull(S, 1);
    useProgram(S, P.stage);
    gl.uniform4f(P.stage.u.uPulse, pulse, timeLow, 0, 0);
    drawStage(A, false);
    drawBodies(false);
    // effects: soft (alpha) then light (additive), depth tested, no depth writes
    setCull(S, 0); setDepth(S, 1, 0);
    useProgram(S, P.fx);
    setBlend(S, BLEND_ALPHA); drawFx(fx.alpha, fxAlpha);
    setBlend(S, BLEND_ADD); drawFx(fx.add, fxAdd);
    if (options.showBoxes && vn) {
      const nb = emitBoxes(vn, vp, alpha, A);
      if (nb > 0) {
        setDepth(S, 0, 0); setBlend(S, BLEND_ALPHA);
        gl.bindBuffer(gl.ARRAY_BUFFER, boxBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, boxData, 0, nb * 8);
        useProgram(S, P.box); bindVAO(S, boxVAO);
        drawArraysInstanced(S, gl.TRIANGLE_STRIP, 0, 4, nb);
      }
    }
    setBlend(S, BLEND_OFF); setDepth(S, 1, 1);

    // ---- resolve MSAA
    if (T.msFbo !== T.resolveFbo) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.msFbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.resolveFbo);
      gl.blitFramebuffer(0, 0, iw, ih, 0, 0, iw, ih, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      S.fbo = undefined;
    }

    // ---- post to the canvas
    bindFBO(S, null);
    viewport(S, 0, 0, canvas.width, canvas.height);
    setDepth(S, 0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.activeTexture(gl.TEXTURE0);
    useProgram(S, P.post);
    gl.uniform4f(P.post.u.uScale, iw / T.w, ih / T.h, 1 / T.w, 1 / T.h);
    gl.uniform4f(P.post.u.uVig, 0.32 + superDark * 0.35 + koDesat * 0.15, aspect, time % 100, 0.018);
    const fa = flashAmt * 0.5;
    gl.uniform4f(P.post.u.uFlashP, flashCol[0], flashCol[1], flashCol[2], options.reduceFlash ? fa * 0.3 : fa);
    gl.uniform4f(P.post.u.uGrade, 1.06, 1.05, 0.25 - superDark * 0.6, Math.max(superDark * 0.35, koDesat * 0.45));
    bindVAO(S, emptyVAO);
    drawArrays(S, gl.TRIANGLES, 0, 3);
    setDepth(S, 1, 1);

    if (qActive) { gl.endQuery(S.ext.timer.TIME_ELAPSED_EXT); qActive.busy = true; qActive = null; }

    stats.drawCalls = S.drawCalls; stats.triangles = S.triangles;
    stats.cpuMs = Math.round((performance.now() - now) * 100) / 100;
  }

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stats.error = 'context lost'; });

  resize();
  return {
    stats, frame, resize, setOptions, load,
    /** For the dev page and tests. */
    debug: { S, cam, anims: () => anims, stage: () => stage, fx, D, resetState: () => resetState(S) },
  };
}
