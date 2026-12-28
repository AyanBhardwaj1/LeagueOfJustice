// League of Justice: renderer. Owner: render.
// createRenderer(canvas, { quality }) -> { frame(viewPrev, viewNow, alpha, events), resize(), load(), stats, setOptions() }
// (CONTRACT section 7). Plain WebGL2: one shadow pass (moving key light), one MSAA scene pass, resolve, post.
// frame() allocates nothing: every buffer, batch, pool and scratch object is made here or in load().
// Works with null views (draws the stage backdrop with an idle camera) and before load() (grey-box room).

import {
  createGL, useProgram, bindVAO, bindFBO, viewport, setBlend, setDepth, setCull, resetState,
  drawElementsInstanced, drawElements, drawArrays, drawArraysInstanced, createProgram, finishPrograms, createBuffer, attribs,
  createSceneTarget, createShadowTarget, BLEND_OFF, BLEND_ALPHA, BLEND_ADD,
} from './gl.js';
import { BLOB_VS, CAPS_VS, BODY_FS, DEPTH_FS, STAGE_VS, STAGE_FS, FX_VS, FX_FS, SEG_VS, SEG_FS, BOX_VS, BOX_FS, POST_VS, POST_FS } from './shaders.js';
import { createKitFx, compileKit, clearKit, updateKit, swapKitSlots, SEG_FLOATS } from './kitfx.js';
import { TRAIT_VARS } from '../sim/traits/index.js';   // names of each fighter's trait vars (read only)
import { createPartnerView, stepPartnerView } from './tagrig.js';
import { buildBlobMesh, buildCapsuleMesh } from './meshes.js';
import { createBatch, pushBox, pushBlob, BLOB_FLOATS, CAPS_FLOATS } from './inst.js';
import { createDynRes, setLimit, dynResStep, sizeForQ } from './dynres.js';
import { createCamera, updateCamera, cameraHit, cameraShake, cameraDrop } from './camera.js';
import { createAnimator, updateAnimator, emitAnimator, animHit, animConnect } from './animator.js';
import * as ANIM from './animator.js';
import { buildStage, hexLin, SV_FLOATS } from './stage.js';
import {
  createFx, updateFx, clearFx, hitSpark, blockSpark, perfectRing, dust, sweat, burst, chips, DQ, debrisQ, updateFxQ, packPieces, piecesQ,
  FX_FLOATS, rand, warmFx } from './fx.js';
import { clamp, damp, mat4LookAt, mat4LookAtA, mat4Ortho, mat4Mul } from './mathx.js';

// event types (src/sim/events.js; duplicated as numbers so the renderer loads without the sim)
const EV_HIT = 1, EV_BLOCK = 2, EV_PERFECT = 3, EV_THROW = 6, EV_BREAKAWAY = 8, EV_KO = 9, EV_ROUND_START = 10,
  EV_WALL_SPLAT = 14, EV_WALL_BREAK = 15, EV_FLOOR_BREAK = 16, EV_GROUND_BOUNCE = 17, EV_KNOCKDOWN = 18, EV_WAKEUP = 19,
  EV_SUPER_FLASH = 20, EV_VOW_START = 22, EV_JUMP = 24, EV_LAND = 25, EV_DASH = 26, EV_TRAIT = 27,
  EV_PROJ_SPAWN = 29, EV_PROJ_HIT = 30, EV_STAGE_TRANSITION = 31, EV_COMPANION_HIT = 40, EV_RULE = 41;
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

const NO_PIECES = new Float64Array(0);   // stage areas before a break (see flyPieces)
const SMEAR_DEFAULT = [-9, 1, 0.6, 0.3, -3, 1, 0.6, 0.3, 3, 1, 0.6, 0.3, 9, 1, 0.6, 0.3];   // wet-floor sodium streaks
const LIFE_ON = { round_start: 1, hit_heavy: 2 };   // stage life cues

export function createRenderer(canvas, opts) {
  const o = opts || {};
  const stats = {
    fps: 0, cpuMs: 0.5, gpuMs: -1.5, drawCalls: 0, triangles: 0, pixels: 0, scale: 1, dpr: 1,
    gpuName: '', timerQuery: false, internalW: 0, internalH: 0, quality: 'auto', samples: 0, shadowSize: 0,
    targetMB: 0, error: '', fxSegs: 0, kit: [0, 0],
  };
  stats.cpuMs = 0; stats.gpuMs = -1;   // (made with fractions above so the two fields keep a double representation)
  const S = createGL(canvas);
  if (!S) {
    stats.error = 'WebGL2 is not available';
    return { stats, frame() {}, resize() {}, setOptions() {}, async load() {}, dispose() {} };
  }
  const gl = S.gl;
  stats.gpuName = S.ext.dbg ? gl.getParameter(S.ext.dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  stats.timerQuery = !!S.ext.timer;

  const options = { reduceFlash: false, reduceShake: false, showBoxes: false, colorBlind: false, models: o.models !== false, fixedDt: 0 };
  let qname = QUALITY[o.quality] ? o.quality : 'auto';
  let Q = QUALITY[qname];

  // ------------------------------------------------------------ programs
  const P = {
    blob: createProgram(S, 'blob', BLOB_VS(false), BODY_FS, null, true),
    blobSh: createProgram(S, 'blobShadow', BLOB_VS(true), DEPTH_FS, null, true),
    caps: createProgram(S, 'caps', CAPS_VS(false), BODY_FS, null, true),
    capsSh: createProgram(S, 'capsShadow', CAPS_VS(true), DEPTH_FS, null, true),
    stage: createProgram(S, 'stage', STAGE_VS(false), STAGE_FS, null, true),
    stageSh: createProgram(S, 'stageShadow', STAGE_VS(true), DEPTH_FS, null, true),
    fx: createProgram(S, 'fx', FX_VS, FX_FS, null, true),
    seg: createProgram(S, 'seg', SEG_VS, SEG_FS, null, true),
    box: createProgram(S, 'box', BOX_VS, BOX_FS, null, true),
    post: createProgram(S, 'post', POST_VS, POST_FS, null, true),
  };
  finishPrograms(S);   // all ten were sent first, so their compiles overlap (KHR_parallel_shader_compile)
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
  warmFx();   // get the event-rate emitters optimized before the first fight (no boxing on hits)
  function fxVAO(maxN) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = createBuffer(S, gl.ARRAY_BUFFER, maxN * FX_FLOATS * 4, gl.DYNAMIC_DRAW);
    attribs(S, buf, 64, [[0, 4, F32, false, 0], [1, 4, F32, false, 16], [2, 4, F32, false, 32], [3, 4, F32, false, 48]], 1);
    return { vao, buf };
  }
  const fxAdd = fxVAO(fx.add.max), fxAlpha = fxVAO(fx.alpha.max);
  // kit effects (beams, bolts, lines, vines, ...): two ribbon pools, one instanced draw each
  const kit = createKitFx();
  function segVAO(maxN) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = createBuffer(S, gl.ARRAY_BUFFER, maxN * SEG_FLOATS * 4, gl.DYNAMIC_DRAW);
    attribs(S, buf, 64, [[0, 4, F32, false, 0], [1, 4, F32, false, 16], [2, 4, F32, false, 32], [3, 4, F32, false, 48]], 1);
    return { vao, buf };
  }
  const segAdd = segVAO(kit.add.max), segAlpha = segVAO(kit.alpha.max);
  const kitCtx = {
    vn: null, anims: null, floorY: 0, wallL: -6, wallR: 6, ox: 0, oy: 0, oz: 0, dt: 0, t: 0, advanced: false,
    frozen0: false, frozen1: false, fx, Bb: null, Cb: null, events: null,
  };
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
  let floorBroken = 0;
  // every GL object a stage owns (its procedural buffers, the scene files' VAOs and buffers): deleted when the next
  // stage is uploaded. Without this each match leaked the last stage's geometry (several MB to tens of MB).
  const stageGL = [];
  function freeStageGL() {
    for (let i = 0; i < stageGL.length; i++) {
      const o = stageGL[i];
      if (o.kind === 0) gl.deleteVertexArray(o.obj); else gl.deleteBuffer(o.obj);
    }
    stageGL.length = 0;
    stageVAO = null;
    gl.bindVertexArray(null); S.vao = null;
  }
  function uploadStage(st) {
    freeStageGL();
    stage = st;
    stageVAO = gl.createVertexArray();
    gl.bindVertexArray(stageVAO);
    const stride = SV_FLOATS * 4;
    const svb = createBuffer(S, gl.ARRAY_BUFFER, st.verts);
    attribs(S, svb, stride,
      [[0, 3, F32, false, 0], [1, 3, F32, false, 12], [2, 3, F32, false, 24], [3, 3, F32, false, 36], [4, 2, F32, false, 48]], 0);
    const sib = createBuffer(S, gl.ELEMENT_ARRAY_BUFFER, st.idx);
    gl.bindVertexArray(null); S.vao = null;
    stageGL.push({ kind: 0, obj: stageVAO }, { kind: 1, obj: svb }, { kind: 1, obj: sib });
    for (let a = 0; a < st.areas.length; a++) {
      const A = st.areas[a];
      let first = 1e12, last = 0, cf = 1e12, cl = 0;
      for (const r of A.ranges) {
        first = Math.min(first, r.first); last = Math.max(last, r.first + r.count);
        if (r.casts) { cf = Math.min(cf, r.first); cl = Math.max(cl, r.first + r.count); }
      }
      A.drawFirst = first; A.drawCount = Math.max(0, last - first);
      A.castFirst = cf; A.castCount = Math.max(0, cl - cf);
      A.vao = stageVAO; A.packed = 0; A.off = new Float32Array(3); A.debris = []; A.debrisP = NO_PIECES; A.piecesP = NO_PIECES; A.rubble = new Float32Array([0.06, 0.065, 0.07]);
      // every field the scene-file path sets exists on every area from here, so all areas share one map (an area
      // with an extra field would deoptimize frame() the first time the fight moved there)
      A.sceneFile = '';
      A.moon = new Float32Array(4);
      A.rng = A.ranges.map((r) => mkRange(r.first, r.count, r.casts, 'always', 0, ''));
      A.smear = new Float32Array(SMEAR_DEFAULT);
      A.lifeN = 0;
      prepLight(A);
    }
    wallSide[0] = 0; wallSide[1] = 0; floorBroken = 0;
  }
  // light block -> linear floats once
  function prepLight(A) {
    const L = A.light || {};
    const key = L.key || {}, rim = L.rim || {}, amb = L.ambient || {}, fog = L.fog || {};
    const kd = key.dir || [-0.42, 0.78, 0.46];
    const kl = Math.sqrt(kd[0] * kd[0] + kd[1] * kd[1] + kd[2] * kd[2]) || 1;
    const rd = rim.dir || [0.55, 0.3, -0.78];
    const rl = Math.sqrt(rd[0] * rd[0] + rd[1] * rd[1] + rd[2] * rd[2]) || 1;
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
  const accent = [new Float32Array([1.6, 0.9, 0.4]), new Float32Array([0.5, 0.9, 1.6]), new Float32Array(3), new Float32Array(3)];
  // tag (2v2): member animators per side ([side][member]); anims[side] is the one on point. A partner on screen
  // (entering, leaving, assisting) is posed from a small view filled from view.team[side].partner.
  let mem = null, memChar = [[null, null], [null, null]], pointOf = new Int32Array(2), tagMode = false;
  const partnerV = [createPartnerView(), createPartnerView()], partnerP = [createPartnerView(), createPartnerView()];
  const partnerOn = new Int32Array(2);
  function setAccent(i, json) {
    const cols = json && json.body && json.body.colors;
    const c = accent[i];
    hexLin((cols && cols[2]) || (i ? '#5aa8ff' : '#ffa040'), c, 0);
    const m = Math.max(c[0], c[1], c[2], 0.05);
    c[0] = c[0] / m * 1.8; c[1] = c[1] / m * 1.8; c[2] = c[2] / m * 1.8;
  }
  setAccent(0, null); setAccent(1, null);

  // load(): everything the fight needs to be drawn (puppets, kit effects, the procedural room, camera and
  // effect resets) is set up before the first await, so frame() may run at once. Then the stage's scene
  // files are awaited (the promise resolves when they are in) and the skinned models stream in behind it
  // (stats.streaming counts what is still coming; loadDone() resolves when the models are in as well).
  // A newer load() wins: every late result of an older one is dropped (token check).
  let loadToken = 0, modelsDone = Promise.resolve();
  async function load(args) {
    const a = args || {};
    const fj = a.fighters || [];
    const tok = ++loadToken;
    const pj = a.partners && a.partners.length === 2 ? a.partners : null;
    anims = [createAnimator(fj[0] || null, 0), createAnimator(fj[1] || null, 1)];
    setAccent(0, fj[0]); setAccent(1, fj[1]);
    const tv = (j) => (j && TRAIT_VARS[j.id]) || null;   // trait var names, for the kit's trait-driven looks
    stats.kit = [compileKit(kit, 0, fj[0] || null, accent[0], tv(fj[0])).length, compileKit(kit, 1, fj[1] || null, accent[1], tv(fj[1])).length];
    tagMode = !!pj;
    pointOf[0] = 0; pointOf[1] = 0; partnerOn[0] = 0; partnerOn[1] = 0;
    sizeLast.fill(-1); growLast.fill(-1);
    disgOn[0] = 0; disgOn[1] = 0; disgK[0] = 0; disgK[1] = 0;
    for (let s2 = 0; s2 < 2; s2++) { freeCharInst(disgInst[s2]); disgInst[s2] = null; }
    if (pj) {
      // partners take animator slots 2, 3 (anim's throw-timing registry), but draw as their side (rim light per side)
      mem = [[anims[0], createAnimator(pj[0] || null, 2)], [anims[1], createAnimator(pj[1] || null, 3)]];
      mem[0][1].P.slot = 0; mem[1][1].P.slot = 1;
      setAccent(2, pj[0]); setAccent(3, pj[1]);
      stats.kit.push(compileKit(kit, 2, pj[0] || null, accent[2], tv(pj[0])).length, compileKit(kit, 3, pj[1] || null, accent[3], tv(pj[1])).length);
    } else {
      mem = null;
      compileKit(kit, 2, null, null); compileKit(kit, 3, null, null);
    }
    clearKit(kit);
    uploadStage(buildStage(a.stage || null));
    charInst[0] = null; charInst[1] = null; stats.models = 0;
    // each instance owns a bone UBO: free the last match's (the models themselves stay cached)
    for (let s2 = 0; s2 < 2; s2++) for (let m2 = 0; m2 < 2; m2++) freeCharInst(memChar[s2][m2]);
    memChar = [[null, null], [null, null]];
    clearFx(fx);
    cam.ready = false;
    lastArea = -1;
    stats.streaming = 2;
    let scenes = Promise.resolve();
    if (a.stage && a.stage.areas) scenes = loadSceneFiles(a.stage, tok).catch(() => {});
    modelsDone = scenes.then(() => loadChars(fj, tok, pj)).catch(() => {}).then(() => { if (tok === loadToken) stats.streaming = 0; });
    await scenes;
    if (tok === loadToken) stats.streaming = 1;
  }
  function loadDone() { return modelsDone; }
  function freeCharInst(inst) {
    if (!inst) return;
    if (CR && CR.destroyInstance) { CR.destroyInstance(inst); return; }
    if (inst.ubo) { gl.deleteBuffer(inst.ubo); inst.ubo = null; }
  }

  // Skinned fighters from chartech (src/render/char/chardraw.js, assets/fighters/<id>/model.json).
  // A fighter without a model keeps the procedural puppet; the puppet still drives the model's pose.
  let CR = null;
  const charInst = [null, null], modelCache = new Map();
  const face = [{ effort: 0, pain: 0, contempt: 0, triumph: 0, blink: 0 }, { effort: 0, pain: 0, contempt: 0, triumph: 0, blink: 0 }];
  // Which fighters have a skinned model: assets/fighters/index.json {"models": [ids]}, kept by chartech. Only those
  // are fetched, so a fighter without one costs no request (and no 404 in the console). No manifest: no models.
  let modelIds = null;
  function modelManifest() {
    if (!modelIds) {
      modelIds = fetch(new URL('assets/fighters/index.json', ROOT).href, { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => new Set((j && Array.isArray(j.models) && j.models) || []))
        .catch(() => new Set());
    }
    return modelIds;
  }
  async function loadChars(fj, tok, pj) {
    if (!options.models) return;
    const have = await modelManifest();
    if (tok !== loadToken) return;
    for (let k = 0; k < (pj ? 4 : 2); k++) {
      if (tok !== loadToken) return;
      const i = k & 1, member = k >> 1;
      const js = member ? pj[i] : fj[i];
      const id = js && js.id;
      if (!id) continue;
      const url = new URL('assets/fighters/' + id + '/model.json', ROOT).href;
      try {
        let model = modelCache.get(id);
        if (!model) {
          if (!have.has(id)) continue;   // no skinned model: the puppet, silently
          if (!CR) { const mod = await import('./char/chardraw.js'); CR = mod.createCharRenderer(gl); }
          model = await CR.load(url);
          modelCache.set(id, model);
        }
        if (tok !== loadToken) return;   // a newer match took over while this one streamed
        const inst = CR.createInstance(model, i);
        memChar[i][member] = inst;
        // whoever is on point right now wears it; the benched one is drawn at the far LOD while on screen
        if (member === pointOf[i]) charInst[i] = inst; else inst.lod = 9;
      } catch (e) {
        stats.error = 'model ' + id + ': ' + e.message + ' (puppet used)';
      }
      resetState(S);
      stats.models = (memChar[0][0] ? 1 : 0) + (memChar[1][0] ? 1 : 0) + (memChar[0][1] ? 1 : 0) + (memChar[1][1] ? 1 : 0);
    }
    // a fighter who can disguise himself as the opponent gets an instance of the opponent's model (if it has one)
    for (let i = 0; i < 2; i++) {
      if (tok !== loadToken) return;
      const F = kit.fighter[i], other = fj[1 - i];
      if (!F || !F.disguise || !other || !CR) continue;
      const om = modelCache.get(other.id);
      if (!om) continue;
      try { disgInst[i] = CR.createInstance(om, i); } catch (e) { disgInst[i] = null; }
    }
  }
  // body size and Caber's flush (its own function: a first-time path here would deoptimize all of frame())
  function growStep(i, vn) {
    // a fighter that grows with a trait var (fighter.fx.grow: Caber's temper)
    // body size: view.p[].size (percent; the sim scales hurt and push boxes by it) wins over fighter.fx.grow
    const gw = kit.fighter[i] && kit.fighter[i].grow, tr = vn.p[i].trait, pz = vn.p[i].size;
    if (ANIM.setAnimatorScale && pz > 0 && pz !== sizeLast[i]) { sizeLast[i] = pz; ANIM.setAnimatorScale(anims[i], pz * 0.01); }
    if (gw && tr && gw.v >= 0) {
      const gv = tr[gw.v] | 0;
      if (gv !== growLast[i]) { growLast[i] = gv; if (ANIM.setAnimatorScale && !(pz > 0)) ANIM.setAnimatorScale(anims[i], 1 + gw.per * gv); }
      // the skin flushes ruddy to brick red with the steps, veins from the first (chartech inst.look:
      // scale, tint rgb, vein; scale stays 1: the mesh follows the animator's scale)
      const L = charInst[i] && charInst[i].look;
      if (L && L.length >= 5) { const g = gv < 0 ? 0 : gv > 3 ? 3 : gv; L[1] = 1 + 0.07 * g; L[2] = 1 - 0.1 * g; L[3] = 1 - 0.13 * g; L[4] = g > 0 ? 0.25 + 0.25 * g : 0; }
    }
  }
  /** Mirrorjack's disguise: swap in the opponent's model and palette while the trait var is up. */
  function disguiseStep(i, vn) {
    const D = kit.fighter[i] && kit.fighter[i].disguise;
    if (!D) { disgK[i] = 0; return; }
    const tr = vn.p[i].trait;
    const on = tr && tr[D.v] > 0 ? 1 : 0;
    disgK[i] += ((on ? 1 : 0) - disgK[i]) * 0.2;
    if (on === disgOn[i]) return;
    disgOn[i] = on;
    const P = anims[i].P;
    if (on) { ownPal[i].set(P.colors); P.colors.set(anims[1 - i].P.colors); }
    else P.colors.set(ownPal[i]);
    const own = mem ? memChar[i][pointOf[i]] : memChar[i][0];
    charInst[i] = on ? (disgInst[i] || null) : own;
    if (charInst[i]) charInst[i].lod = 0;
  }
  let faceTick = 0;
  function charFace(i, nv) {
    if (i === 0) faceTick = (faceTick + 1) % 1000000;
    const st = nv.state;
    const effort = nv.movePhase === 'startup' || nv.movePhase === 'active' ? 1 : nv.movePhase === 'recovery' ? 0.4 : 0;
    const pain = st === 'hitHigh' || st === 'hitLow' || st === 'hitCrouch' || st === 'hitAir' || st === 'crumple' || st === 'wallSplat' || st === 'knockdown' || st === 'thrown' || st === 'ko' ? 1 : 0;
    const triumph = st === 'win' ? 1 : 0;
    const contempt = st === 'intro' || st === 'vow' ? 0.6 : 0;
    // blink for 7 frames in every 234 (integer clock: no double maths here)
    const bt = (faceTick + i * 102) % 234;
    const blink = pain > 0 ? 0.6 : bt < 7 ? 1 : 0;
    // straight into the instance's weights (chardraw FACES order: effort, pain, contempt, triumph, blink): going
    // through an object and setFace's keyed reads boxes every double weight (perf: 11-15 B a frame)
    const fw = charInst[i].face;
    if (fw && fw.length === 5) { fw[0] = effort; fw[1] = pain; fw[2] = contempt; fw[3] = triumph; fw[4] = blink; return; }
    const f = face[i];
    f.effort = effort; f.pain = pain; f.triumph = triumph; f.contempt = contempt; f.blink = blink;
    CR.setFace(charInst[i], f);
  }

  function fixCharState() {
    S.program = null; S.vao = null; S.cull = -1; S.blend = -1; S.depthWrite = -1; S.depthTest = -1;
  }
  function charDrawCount(inst, shadow) {
    const n = inst.model.lods.length;
    const L = inst.model.lods[shadow ? Math.min(Math.max(inst.lod, 1), n - 1) : Math.min(inst.lod, n - 1)];
    // the shadow pass draws merged batches (no eyes, mouth or strands)
    S.drawCalls += shadow && L.shadowBatches ? L.shadowBatches.length : L.subs.length; S.triangles += L.triangles | 0;
  }

  // Scene files from the stages desk (docs/stages/scene-format.md): one VAO per area, packed 28-byte vertices.
  const ROOT = new URL('../../', import.meta.url);
  async function loadSceneFiles(sj, tok) {
    const st = stage;
    for (let a = 0; a < sj.areas.length && a < st.areas.length; a++) {
      const scene = sj.areas[a].scene || '';
      if (!/\.json$/.test(scene) || scene.indexOf('procedural:') === 0) continue;
      try {
        const url = new URL(scene, ROOT);
        const jr = await fetch(url); if (!jr.ok) throw new Error('scene ' + jr.status);
        const J = await jr.json();
        const br = await fetch(new URL(J.bin, url)); if (!br.ok) throw new Error('bin ' + br.status);
        const bin = await br.arrayBuffer();
        if (tok !== loadToken || st !== stage) return;   // superseded: make no GL objects for a stage that is gone
        if (bin.byteLength < J.vertexCount * 28 + J.indexCount * 4) throw new Error('bin too small');
        const A = st.areas[a];
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const vb = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bin, 0, J.vertexCount * 28), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 28, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 28, 16);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, 20);
        gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 3, gl.UNSIGNED_BYTE, false, 28, 24);
        const ib = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(bin, J.vertexCount * 28, J.indexCount * 4), gl.STATIC_DRAW);
        gl.bindVertexArray(null); S.vao = null;
        stageGL.push({ kind: 0, obj: vao }, { kind: 1, obj: vb }, { kind: 1, obj: ib });
        A.vao = vao; A.packed = 1;
        A.off[0] = A.origin[0]; A.off[1] = A.origin[1]; A.off[2] = A.origin[2];
        A.rng = (J.ranges || []).map((r) => mkRange(r.first | 0, r.count | 0, !!r.casts, r.show || 'always', r.side | 0, r.object || ''));
        stageLife(A, J);
        const objs = sj.areas[a].objects || [];
        for (const r of A.rng) if (r.object) r.objIndex = objs.findIndex((o) => o.id === r.object);
        A.pieces = []; A.props = []; A.piecesP = NO_PIECES; A.debrisP = NO_PIECES;
        A.debris = (J.breakPieces || []).map((b) => {
          const c = hexLin(b.albedo || '#808080', new Float32Array(3), 0);
          return { side: b.side | 0, x: A.origin[0] + b.box[0], y: A.origin[1] + b.box[1], z: A.origin[2] + b.box[2], hx: b.box[3], hy: b.box[4], hz: b.box[5], c, crack: b.crack | 0, seed: b.seed | 0 };
        });
        // the floor break's loose rubble takes the floor pieces' colour (oak boards splinter brown, not concrete grey)
        let rn = 0, rr = 0, rg = 0, rb = 0;
        for (const d of A.debris) if (d.side === 0) { rr += d.c[0]; rg += d.c[1]; rb += d.c[2]; rn++; }
        if (rn) { A.rubble[0] = rr / rn; A.rubble[1] = rg / rn; A.rubble[2] = rb / rn; }
        if (J.moon && J.moon.dir) { A.moon[0] = J.moon.dir[0]; A.moon[1] = J.moon.dir[1]; A.moon[2] = J.moon.dir[2]; A.moon[3] = J.moon.size || 1; }
        A.sceneFile = scene;
        stats.stageFile = (stats.stageFile ? stats.stageFile + ' ' : '') + J.area;
      } catch (e) {
        stats.error = 'stage scene ' + scene + ': ' + e.message + ' (procedural stand-in used)';
      }
    }
  }

  // ------------------------------------------------------------ per-frame state (all preallocated)
  const cam = createCamera();
  const camCtx = { x0: 0, y0: 0, x1: 0, y1: 0, floorY: 0, originX: 0, originZ: 0, cam: null, aspect: 16 / 9, dt: 0, t: 0,
    phase: 'fight', superBy: -1, superX: 0, superY: 0, superFacing: 1, hitstop: 0, koX: 0, hasFighters: false };
  const lightView = new Float32Array(16), lightProj = new Float32Array(16), lightVP = new Float32Array(16);
  const LAQ = new Float64Array(9);                     // light lookAt: eye, target, up
  mat4Ortho(lightProj, -SHADOW_HALF_W, SHADOW_HALF_W, -SHADOW_HALF_H, SHADOW_HALF_H, 1, 60);   // fixed: made once
  // the animator's per-frame doubles (alpha, t, dt, ox, oy, oz) travel in an array: no boxing at the call
  const AF = new Float64Array(6);
  const growLast = new Int32Array([-1, -1]);
  // Mirrorjack's disguise: the opponent's model instance (when it has one) and palette while trait disguise > 0
  const disgInst = [null, null], disgOn = new Int8Array(2), disgK = new Float64Array([0.5, 0.5]);
  const ownPal = [new Float32Array(15), new Float32Array(15)];
  disgK[0] = 0; disgK[1] = 0;
  const sizeLast = new Int32Array([-1, -1]);
  const updF = typeof ANIM.updateAnimatorF === 'function' ? ANIM.updateAnimatorF : null;
  function animate(A, pv, nv, simFrame, globalStop) {
    // view.p[].lift (m): the Regent's "above it all" lifts his boxes, so the whole body floats that high
    const lift = nv.lift > 0 ? nv.lift : 0, oy = AF[4];
    if (lift > 0) AF[4] = oy + lift;
    if (updF) updF(A, pv, nv, AF, simFrame, globalStop);
    else updateAnimator(A, pv, nv, AF[0], simFrame, globalStop, AF[1], AF[2], AF[3], AF[4], AF[5]);
    if (lift > 0) AF[4] = oy;
  }
  const INV_D = [gl.DEPTH_ATTACHMENT], INV_C = [gl.COLOR_ATTACHMENT0];
  // computed doubles handed to a WebGL call are boxed one by one: per-frame uniforms go through this array instead
  const U4 = new Float32Array(4);
  // Per-frame doubles live on one object (fields stored in place); closure `let` doubles would be re-boxed
  // (16 B) on every write. Seeded with fractions so every field starts with the double representation.
  const FV = { lastNow: 0.5, time: 0.5, fpsAcc: 0.5, flashAmt: 0.5, pulse: 0.5, superDark: 0.5, koDesat: 0.5, moteClock: 0.5 };
  FV.lastNow = 0; FV.time = 0; FV.fpsAcc = 0; FV.flashAmt = 0; FV.pulse = 0; FV.superDark = 0; FV.koDesat = 0; FV.moteClock = 0;
  let fpsN = 0;
  const flashCol = new Float32Array([1, 1, 1]);
  let lastArea = -1, lastSimFrame = -1;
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
    // fixedDt > 0: animate by exactly this many seconds per frame() (captures, replays, tests); 0 = wall clock
    if (op.fixedDt !== undefined) options.fixedDt = op.fixedDt > 0 ? +op.fixedDt : 0;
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
          if (strength >= 3) { sweat(fx, ox + other.x, oy + other.y + anims[1 - pi].P.H * 0.92, 0.1, dir, 4 + strength * 2); FV.pulse = Math.min(1, FV.pulse + 0.45 + 0.15 * strength); }
          if (counter || (c & F_SUPER)) {
            FV.flashAmt = Math.max(FV.flashAmt, (counter ? 0.16 : 0.12) * (reduce ? 0.25 : 1));
            flashCol[0] = 1; flashCol[1] = 0.95; flashCol[2] = 0.85;
          }
          if (c & F_KO) { FV.flashAmt = Math.max(FV.flashAmt, reduce ? 0.1 : 0.4); cameraShake(cam, 0.5); }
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
          FV.flashAmt = Math.max(FV.flashAmt, reduce ? 0.03 : 0.1); flashCol[0] = 0.7; flashCol[1] = 0.9; flashCol[2] = 1;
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
          floorBroken = 1;
          flyPieces(A, 0);
          for (let k = 0; k < (A.debris.length ? 6 : 18); k++) {
            DQ[0] = ox + (rand(fx) - 0.5) * 3; DQ[1] = oy - 0.1; DQ[2] = (rand(fx) - 0.5) * 2;
            DQ[3] = (rand(fx) - 0.5) * 4; DQ[4] = 1 + rand(fx) * 4; DQ[5] = (rand(fx) - 0.5) * 3;
            // with real floor pieces this is only splinters and grit between them: smaller, in the pieces' colour
            const ks = A.debris.length ? 0.45 : 1, kc = 0.8 + rand(fx) * 0.4;
            DQ[6] = (0.15 + rand(fx) * 0.25) * ks; DQ[7] = (0.05 + rand(fx) * 0.08) * ks; DQ[8] = (0.12 + rand(fx) * 0.2) * ks;
            DQ[9] = A.rubble[0] * kc; DQ[10] = A.rubble[1] * kc; DQ[11] = A.rubble[2] * kc; DQ[12] = 3;
            debrisQ(fx);
          }
          cameraShake(cam, 0.8); FV.flashAmt = Math.max(FV.flashAmt, reduce ? 0.05 : 0.25);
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
          FV.flashAmt = Math.max(FV.flashAmt, reduce ? 0.05 : 0.22); flashCol[0] = cc[0] * 0.5; flashCol[1] = cc[1] * 0.5; flashCol[2] = cc[2] * 0.5;
          FV.superDark = 1;
          break;
        }
        case EV_TRAIT: {
          const cc = accent[pi];
          burst(fx, ox + me.x + dir * 0.3, oy + me.y + 1.2, 0.2, cc[0], cc[1], cc[2], 0.6, 8);
          break;
        }
        case EV_PROJ_SPAWN: { const cc = accent[pi]; burst(fx, x, y, 0.25, cc[0], cc[1], cc[2], 0.5, 6); break; }
        case EV_PROJ_HIT: {
          const cc = accent[pi];
          // b: 6 a fake vanished (the kit pops its dud flag), 7 caught by a counter stance, 8 reflected
          if (b === 6) { burst(fx, x, y, 0.25, 0.9, 0.9, 0.9, 0.35, 4); break; }
          if (b === 7 || b === 8) {
            perfectRing(fx, x, y, 0.25, reduce);
            burst(fx, x, y, 0.25, 2.2, 2.2, 2.4, b === 8 ? 1.1 : 0.7, b === 8 ? 16 : 10);
            FV.flashAmt = Math.max(FV.flashAmt, reduce ? 0.04 : 0.14); flashCol[0] = 0.9; flashCol[1] = 0.95; flashCol[2] = 1;
            cameraShake(cam, 0.3);
            break;
          }
          burst(fx, x, y, 0.25, cc[0] * 1.4, cc[1] * 1.4, cc[2] * 1.4, 0.9, 12); cameraShake(cam, 0.2); break;
        }
        case EV_KO:
          FV.flashAmt = Math.max(FV.flashAmt, reduce ? 0.08 : 0.35); flashCol[0] = 1; flashCol[1] = 1; flashCol[2] = 1;
          cameraShake(cam, 0.6); FV.pulse = 1;
          break;
        case EV_ROUND_START:
          wallSide[0] = 0; wallSide[1] = 0; floorBroken = 0; clearFx(fx); clearKit(kit);
          break;
        case EV_COMPANION_HIT: {
          // Burr is hit (a = his entity slot, c = hp left: 0 = he goes down on it)
          const en = vn.ents && vn.ents[a];
          if (!en) break;
          const ex = ox + en.x, ey = oy + en.y, cc = accent[1 - pi];
          if (c === 0) { burst(fx, ex, ey, 0.25, 2.2, 1.6, 0.8, 0.45, 16); chips(fx, ex, ey, 0.2, 10, dir, 0.32, 0.34, 0.36); cameraShake(cam, 0.25); }
          else hitSpark(fx, ex, ey, 0.25, -dir, 1, false, cc[0], cc[1], cc[2], reduce);
          break;
        }
        case EV_RULE:
          // a = 1: the decree's "owed" damage comes back on the attacker (side c)
          if (a === 1 && (c === 0 || c === 1) && anims[c]) {
            const q = vn.p[c];
            burst(fx, ox + q.x, oy + q.y + anims[c].P.H * 0.6, 0.25, 1.4, 1.1, 0.6, 0.25, 6);
          }
          break;
        case EV_STAGE_TRANSITION:
          cameraShake(cam, 0.6);
          break;
        default: break;
      }
    }
  }

  function flyPieces(A, side) {
    if (A.debris.length === 0) return;
    // (always a Float64Array in this field: a null -> array change would deprecate A's map and deoptimize frame())
    if (A.debrisP.length === 0 && A.debris.length) A.debrisP = packPieces(A.debris);
    piecesQ(fx, A.debrisP, side, 0);
  }
  function breakWall(side, A) {
    if (wallSide[side]) return;
    wallSide[side] = 1;
    const s = side === 0 ? -1 : 1;
    flyPieces(A, s);
    // each panel shatters into a few chunks flying outward
    if (A.piecesP.length === 0 && A.pieces.length) A.piecesP = packPieces(A.pieces);
    piecesQ(fx, A.piecesP, s, 1);
    chips(fx, A.origin[0] + s * 6.2, A.origin[1] + 1.5, 0.1, 30, s, 0.5, 0.52, 0.55);
    dust(fx, A.origin[0] + s * 6.2, A.origin[1] + 0.5, 0.1, 1.5, s, DU, DU, DU);
    cameraShake(cam, 1);
    FV.flashAmt = Math.max(FV.flashAmt, options.reduceFlash ? 0.06 : 0.3); flashCol[0] = 1; flashCol[1] = 0.95; flashCol[2] = 0.9;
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
    U[48] = cam.eye[0]; U[49] = cam.eye[1]; U[50] = cam.eye[2]; U[51] = FV.time;
    U[52] = keyDir[0]; U[53] = keyDir[1]; U[54] = keyDir[2]; U[55] = lt.shadow;
    const kb = 1 - FV.superDark * 0.55;
    U[56] = lt.keyCol[0] * kb; U[57] = lt.keyCol[1] * kb; U[58] = lt.keyCol[2] * kb; U[59] = lt.exposure * 1.25;
    U[60] = lt.sky[0]; U[61] = lt.sky[1]; U[62] = lt.sky[2]; U[63] = 2.3 / Math.max(lt.fogFar - lt.fogNear, 1);
    U[64] = lt.ground[0]; U[65] = lt.ground[1]; U[66] = lt.ground[2]; U[67] = lt.fogNear;
    U[68] = lt.fog[0]; U[69] = lt.fog[1]; U[70] = lt.fog[2]; U[71] = 0.04;
    // one rim light per fighter: from behind the fighter's back, tinted toward the fighter's accent
    for (let i = 0; i < 2; i++) {
      const f = anims[i].facing;
      U[72 + i * 4] = -f * Math.abs(lt.rim[0]) * 0.9; U[73 + i * 4] = lt.rim[1] + 0.1; U[74 + i * 4] = lt.rim[2]; U[75 + i * 4] = lt.rimI * 1.1 * (1 + FV.superDark * 0.6);
      const ac = accent[i];
      U[80 + i * 4] = lt.rimCol[0] * 0.75 + ac[0] * 0.12; U[81 + i * 4] = lt.rimCol[1] * 0.75 + ac[1] * 0.12; U[82 + i * 4] = lt.rimCol[2] * 0.75 + ac[2] * 0.12; U[83 + i * 4] = 0;
      const dk = disgK[i];
      if (dk > 0.01) {
        // disguised: the rim goes to the edge colour, brighter (the tell that it is not really the opponent)
        const DG = kit.fighter[i] && kit.fighter[i].disguise;
        if (DG) { U[80 + i * 4] += (DG.er * 1.6 - U[80 + i * 4]) * dk; U[81 + i * 4] += (DG.eg * 1.6 - U[81 + i * 4]) * dk; U[82 + i * 4] += (DG.eb * 1.6 - U[82 + i * 4]) * dk; U[75 + i * 4] *= 1 + 0.8 * dk; }
      }
    }
    U[88] = flashCol[0]; U[89] = flashCol[1]; U[90] = flashCol[2]; U[91] = FV.flashAmt * 0.5;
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
    const yaw = Math.sin(FV.time * 0.11) * 0.22, pit = Math.sin(FV.time * 0.07 + 1.1) * 0.06;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    let x = lt.key[0] * cy + lt.key[2] * sy, y = lt.key[1] + pit, z = -lt.key[0] * sy + lt.key[2] * cy;
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    keyDir[0] = x / l; keyDir[1] = y / l; keyDir[2] = z / l;
    // shadow frustum follows the fight; the pool drifts a little around it; centre snapped to texels
    const tex = (2 * SHADOW_HALF_W) / SH.size;
    let cx = cam.cx + Math.sin(FV.time * 0.13) * 0.8;
    cx = Math.round(cx / tex) * tex;
    const cyy = A.floorY + 1.2, czz = A.origin[2];
    const dist = 30;
    LAQ[0] = cx + keyDir[0] * dist; LAQ[1] = cyy + keyDir[1] * dist; LAQ[2] = czz + keyDir[2] * dist;
    LAQ[3] = cx; LAQ[4] = cyy; LAQ[5] = czz; LAQ[6] = 0; LAQ[7] = 1; LAQ[8] = 0;
    mat4LookAtA(lightView, LAQ);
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

  // ------------------------------------------------------------ stage life: moving ranges, wet-floor smears
  // (stages2: assets/stages/*/<area>.json life[] with emitter path | scroll | drop and params.range naming a range)
  function mkRange(first, count, casts, show, side, object) {
    return { first, count, casts, show, side, object, objIndex: -1,
      // motion: mv 0 none, 1 path, 2 scroll, 3 drop; along (ax, ay, az) in m; the offset is worked out per frame
      mv: 0, ax: 0.5, ay: 0.5, az: 0.5, m0: 0.5, m1: 0.5, mT: 0.5, mP: 0.5, mOn: 0, mT0: -1e9, mOff: 0.5, mHide: 0 };
  }
  function stageLife(A, J) {
    const life = J.life || [];
    A.lifeN = 0;
    for (const L of life) {
      const pr = L.params || {};
      const kind = L.emitter === 'path' ? 1 : L.emitter === 'scroll' ? 2 : L.emitter === 'drop' ? 3 : 0;
      if (!kind || typeof pr.range !== 'string') continue;
      const ri = (J.ranges || []).findIndex((r) => r.name === pr.range);
      if (ri < 0 || !A.rng[ri]) continue;
      const r = A.rng[ri], ax = pr.axis || [1, 0, 0];
      r.mv = kind; r.ax = +ax[0] || 0; r.ay = +ax[1] || 0; r.az = +ax[2] || 0;
      if (kind === 1) { r.m0 = +pr.from || 0; r.m1 = +pr.to || 0; r.mT = Math.max(0.1, +pr.seconds || 1); r.mP = +pr.period || 0; r.mOn = LIFE_ON[pr.on || L.on || (r.mP > 0 ? '' : 'round_start')] | 0; }
      else if (kind === 2) { r.m0 = +pr.speed || 0; r.m1 = Math.max(0.1, +pr.wrap || 1); }
      else { r.m0 = +pr.dy || 0; r.m1 = Math.abs(+pr.max || 0); r.mOn = LIFE_ON[pr.on || 'hit_heavy'] | 0; }
      r.mT0 = -1e9; r.mOff = 0; r.mHide = kind === 1 ? 1 : 0;
      A.lifeN++;
    }
    // smear lights on the wet floor (material 6): up to four, x and colour
    const lights = Array.isArray(J.lights) ? J.lights.filter((l) => l.use === 'smear' || l.kind === 'smear') : [];
    if (lights.length) {
      A.smear.fill(0);
      for (let i = 0; i < lights.length && i < 4; i++) {
        const c = hexLin(lights[i].color || '#ffffff', new Float32Array(3), 0);
        A.smear[i * 4] = A.origin[0] + (+(lights[i].pos && lights[i].pos[0]) || 0);
        A.smear[i * 4 + 1] = c[0]; A.smear[i * 4 + 2] = c[1]; A.smear[i * 4 + 3] = c[2];
      }
    }
  }
  /** Per frame: the moving ranges' offsets (own function: its first-time paths must not deoptimize frame()). */
  function stageLifeStep(A, events) {
    if (A.lifeN === 0) return;
    const t = FV.time;   // read here: a double passed in would be boxed on every call
    let round = 0, heavy = 0;
    if (events) for (let k = 0; k < events.count; k++) {
      const ty = events.data[k * 8];
      if (ty === EV_ROUND_START) round = 1;
      else if (ty === EV_HIT && events.data[k * 8 + 4] >= 3) heavy = 1;
    }
    const R = A.rng;
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      if (r.mv === 0) continue;
      if (r.mv === 1) {
        if (r.mOn === 1 && round) r.mT0 = t;
        let c = -1;
        if (r.mP > 0) c = t % r.mP; else if (r.mT0 > -1e8) c = t - r.mT0;
        if (c >= 0 && c < r.mT) { r.mHide = 0; r.mOff = r.m0 + (r.m1 - r.m0) * (c / r.mT); } else r.mHide = 1;
      } else if (r.mv === 2) {
        const sp = r.m0 < 0 ? -r.m0 : r.m0, w = (t * sp) % r.m1;
        r.mOff = r.m0 < 0 ? -w : w - r.m1;
      } else {
        if (round) r.mOff = 0;
        if (heavy) { r.mOff += r.m0; if (r.mOff < -r.m1) r.mOff = -r.m1; if (r.mOff > r.m1) r.mOff = r.m1; }
      }
    }
  }

  // ------------------------------------------------------------ draw helpers
  function rangeVisible(A, r, vn) {
    if (r.show === 'intact' || r.show === 'broken') {
      const broken = r.side < 0 ? wallSide[0] === 1 : r.side > 0 ? wallSide[1] === 1 : floorBroken === 1;
      if ((r.show === 'intact') === broken) return false;
    }
    if (r.objIndex >= 0 && vn && vn.stage && vn.stage.objects) {
      const ob = vn.stage.objects[r.objIndex];
      if (ob && (ob.state === 'gone')) return false;
    }
    return true;
  }
  function drawStage(A, shadow, vn) {
    if (!A.vao) return;
    bindVAO(S, A.vao);
    const prog = shadow ? P.stageSh : P.stage;
    U4[0] = A.packed; U4[1] = A.off[0]; U4[2] = A.off[1]; U4[3] = A.off[2]; gl.uniform4fv(prog.u.uStageP, U4);
    if (!shadow && prog.u.uSmear) gl.uniform4fv(prog.u.uSmear, A.smear);
    // merge neighbouring visible ranges into one draw
    let first = -1, end = -1;
    const R = A.rng;
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      if ((shadow && !r.casts) || !rangeVisible(A, r, vn) || r.count <= 0) continue;
      if (r.mv !== 0) continue;   // moving: drawn below with its offset
      if (first >= 0 && r.first === end) { end += r.count; continue; }
      if (first >= 0) drawElements(S, gl.TRIANGLES, end - first, stageIdxType, first * 4);
      first = r.first; end = r.first + r.count;
    }
    if (first >= 0) drawElements(S, gl.TRIANGLES, end - first, stageIdxType, first * 4);
    if (A.lifeN > 0) drawMoving(A, shadow, vn, prog);
  }
  function drawMoving(A, shadow, vn, prog) {
    const R = A.rng;
    let moved = 0;
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      if (r.mv === 0 || r.mHide || (shadow && !r.casts) || r.count <= 0 || !rangeVisible(A, r, vn)) continue;
      U4[0] = A.packed; U4[1] = A.off[0] + r.ax * r.mOff; U4[2] = A.off[1] + r.ay * r.mOff; U4[3] = A.off[2] + r.az * r.mOff;
      gl.uniform4fv(prog.u.uStageP, U4);
      drawElements(S, gl.TRIANGLES, r.count, stageIdxType, r.first * 4);
      moved = 1;
    }
    if (moved) { U4[0] = A.packed; U4[1] = A.off[0]; U4[2] = A.off[1]; U4[3] = A.off[2]; gl.uniform4fv(prog.u.uStageP, U4); }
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

  function drawSeg(pool, v) {
    if (pool.n <= 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, v.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pool.inst, 0, pool.n * SEG_FLOATS);
    bindVAO(S, v.vao);
    drawArraysInstanced(S, gl.TRIANGLE_STRIP, 0, 4, pool.n);
  }

  // ------------------------------------------------------------ frame
  /** Tag: when a side's point member changes, its animator, model, kit and accent swap with the benched ones. */
  function tagSwap(vn) {
    for (let s = 0; s < 2; s++) {
      const pt = vn.team[s].point === 1 ? 1 : 0;
      if (pt === pointOf[s]) continue;
      if (disgOn[s]) { anims[s].P.colors.set(ownPal[s]); disgOn[s] = 0; }
      pointOf[s] = pt;
      anims[s] = mem[s][pt];
      sizeLast[s] = -1; growLast[s] = -1;
      if (ANIM.setAnimatorSlot) { ANIM.setAnimatorSlot(mem[s][pt], s, true); ANIM.setAnimatorSlot(mem[s][1 - pt], s, false); }
      const out = charInst[s];
      charInst[s] = memChar[s][pt];
      if (charInst[s]) charInst[s].lod = 0;
      if (out) out.lod = 9;
      swapKitSlots(kit, s);
      const a = accent[s], b = accent[s + 2];
      for (let k = 0; k < 3; k++) { const t = a[k]; a[k] = b[k]; b[k] = t; }
      // the incoming fighter's last partner pose carries straight on (no snap), the outgoing one becomes the partner
      partnerOn[s] = 0;
    }
  }

  /** Tag partners on screen (entering, leaving, assisting): posed from view.team[side].partner, far LOD, no shadow cost. */
  function tagPartners(vn, advanced, simFrame, globalStop) {
    for (let s = 0; s < 2; s++) {
      const pv = vn.team[s].partner;
      if (!pv || !pv.present) { partnerOn[s] = 0; continue; }
      const A = mem[s][1 - pointOf[s]];
      const V = partnerV[s], P = partnerP[s];
      if (advanced || !partnerOn[s]) { stepPartnerView(V, P, pv, partnerOn[s]); partnerOn[s] = 1; }
      animate(A, P, V, simFrame, globalStop);
      const inst = memChar[s][1 - pointOf[s]];
      if (inst) { inst.lod = 9; CR.posePuppet(inst, A.P, A.out); }
      else emitAnimator(A, Bb, Cb);
    }
  }

  function frame(vp, vn, alpha, events) {
    const now = performance.now();
    let dt = FV.lastNow ? (now - FV.lastNow) / 1000 : 1 / 60;
    const rawDt = dt;
    FV.lastNow = now;
    if (dt > 0.1) dt = 0.1; if (dt < 0) dt = 0;
    if (options.fixedDt > 0) dt = options.fixedDt;
    FV.time += dt;
    FV.fpsAcc += rawDt; fpsN++;
    if (FV.fpsAcc >= 0.5) { stats.fps = Math.round(fpsN / FV.fpsAcc); FV.fpsAcc = 0; fpsN = 0; }
    if (gl.isContextLost()) return;
    if (!T) resize();
    S.drawCalls = 0; S.triangles = 0;
    if (alpha !== alpha || alpha < 0) alpha = 0; else if (alpha > 1) alpha = 1;
    if (!vp) vp = vn;

    // ---- GPU timing: read the oldest finished query
    if (queries.length) {
      const ext = S.ext.timer;
      // (GPU_DISJOINT is a round trip to the GPU process: ask only when a result is there to use)
      for (let i = 0; i < queries.length; i++) {
        const qq = queries[i];
        if (!qq.busy) continue;
        if (gl.getQueryParameter(qq.q, gl.QUERY_RESULT_AVAILABLE)) {
          const ns = gl.getQueryParameter(qq.q, gl.QUERY_RESULT);
          if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) stats.gpuMs = Math.round(ns / 1e4) / 100;
          qq.busy = false;
        }
      }
      const qn = queries[qHead];
      if (!qn.busy) { gl.beginQuery(ext.TIME_ELAPSED_EXT, qn.q); qActive = qn; qHead = (qHead + 1) % queries.length; }
      else qActive = null;
    }

    // ---- dynamic resolution
    D.inDt = rawDt; D.inGpu = stats.gpuMs;   // through fields: double arguments to a call are boxed
    dynResStep(D);
    const aspect = canvas.width / Math.max(canvas.height, 1);
    D.inAspect = aspect;
    sizeForQ(D, Math.min(T.w, canvas.width), Math.min(T.h, canvas.height), isize);
    const iw = isize[0], ih = isize[1];
    stats.internalW = iw; stats.internalH = ih; stats.pixels = iw * ih;
    stats.scale = Math.round((iw / canvas.width) * 1000) / 1000;

    // ---- area
    let ai = vn && vn.stage && typeof vn.stage.area === 'number' ? vn.stage.area | 0 : 0;
    if (ai < 0 || ai >= stage.areas.length) ai = 0;
    if (ai !== lastArea) { if (lastArea >= 0) { cameraDrop(cam, 1.6); clearFx(fx); clearKit(kit); cam.ready = false; } lastArea = ai; }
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
    AF[0] = alpha; AF[1] = FV.time; AF[2] = dt; AF[3] = ox; AF[4] = oy; AF[5] = oz;
    if (vn) {
      if (tagMode && vn.team) tagSwap(vn);
      for (let i = 0; i < 2; i++) {
        growStep(i, vn);
        disguiseStep(i, vn);
        animate(anims[i], vp.p[i], vn.p[i], simFrame, globalStop);
        anims[i].P.drawScale = anims[i].scale > 0 ? anims[i].scale : 1;
        if (charInst[i]) { CR.posePuppet(charInst[i], anims[i].P, anims[i].out); charFace(i, vn.p[i]); }
        else emitAnimator(anims[i], Bb, Cb);
      }
      if (tagMode && vn.team) tagPartners(vn, advanced, simFrame, globalStop);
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
    C.floorY = A.floorY; C.originX = ox; C.originZ = oz; C.cam = A.camera; C.aspect = aspect; C.dt = dt; C.t = FV.time;
    updateCamera(cam, C);
    updateLight(A);

    // ---- effects + stage dynamics
    const timeLow = vn && (vn.phase === 'fight') && vn.timer > 0 && vn.timer <= 10 ? 1 : 0;
    FV.pulse *= Math.exp(-dt * 3.5);
    FV.flashAmt *= Math.exp(-dt * 12);
    const superOn = vn && vn.phase === 'super' ? 1 : 0;
    FV.superDark += (superOn - FV.superDark) * (1 - Math.exp(-(superOn ? 10 : 5) * dt));
    const koOn = vn && (vn.phase === 'ko' || vn.phase === 'roundEnd' || vn.phase === 'matchEnd') ? 1 : 0;
    FV.koDesat += (koOn - FV.koDesat) * (1 - Math.exp(-(koOn ? 2 : 6) * dt));
    if (A.kind === 'basement') {
      FV.moteClock += dt;
      if (FV.moteClock > 0.12) { FV.moteClock = 0; dust(fx, ox + 1 + (rand(fx) - 0.5) * 2.5, oy + 4.5, -0.5 + rand(fx), 0.05, 0, 0.3, 0.3, 0.32); }
    }
    {
      const K = kitCtx;
      K.vn = vn; K.anims = anims; K.floorY = A.floorY; K.wallL = ox - A.halfWidth; K.wallR = ox + A.halfWidth;
      K.ox = ox; K.oy = oy; K.oz = oz; K.dt = dt; K.t = FV.time; K.advanced = advanced; K.events = events;
      K.frozen0 = globalStop || (vn ? vn.p[0].hitstopSelf > 0 : false); K.frozen1 = globalStop || (vn ? vn.p[1].hitstopSelf > 0 : false);
      K.Bb = Bb; K.Cb = Cb;
      updateKit(kit, K);
      stats.fxSegs = kit.add.n + kit.alpha.n;
    }
    fx.dtIn = dt; fx.floorIn = A.floorY;
    updateFxQ(fx, Bb);   // particles + debris chunks
    stageLifeStep(A, events);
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
    drawStage(A, true, vn);
    drawBodies(true);
    if (vn && (charInst[0] || charInst[1])) {
      for (let i = 0; i < 2; i++) if (charInst[i]) { CR.drawShadow(charInst[i], lightVP); charDrawCount(charInst[i], true); }
      fixCharState();
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // ---- main pass
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, SH.tex);
    bindFBO(S, T.msFbo);
    viewport(S, 0, 0, iw, ih);
    gl.clearColor(0.02, 0.022, 0.03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    setDepth(S, 1, 1); setCull(S, 1);
    useProgram(S, P.stage);
    U4[0] = FV.pulse; U4[1] = timeLow; U4[2] = 0; U4[3] = 0; gl.uniform4fv(P.stage.u.uPulse, U4);
    U4[0] = A.moon[0]; U4[1] = A.moon[1]; U4[2] = A.moon[2]; U4[3] = A.moon[3]; gl.uniform4fv(P.stage.u.uMoon, U4);
    drawStage(A, false, vn);
    drawBodies(false);
    if (vn && (charInst[0] || charInst[1] || (tagMode && (partnerOn[0] || partnerOn[1])))) {
      for (let i = 0; i < 2; i++) if (charInst[i]) { CR.draw(charInst[i], ubo); charDrawCount(charInst[i], false); }
      if (tagMode) for (let i = 0; i < 2; i++) { const pi = memChar[i][1 - pointOf[i]]; if (partnerOn[i] && pi) { CR.draw(pi, ubo); charDrawCount(pi, false); } }
      fixCharState();
    }
    // effects: soft (alpha) then light (additive), depth tested, no depth writes
    setCull(S, 0); setDepth(S, 1, 0);
    useProgram(S, P.fx);
    setBlend(S, BLEND_ALPHA); drawFx(fx.alpha, fxAlpha);
    if (kit.alpha.n > 0 || kit.add.n > 0) {
      useProgram(S, P.seg);
      drawSeg(kit.alpha, segAlpha);
      setBlend(S, BLEND_ADD); drawSeg(kit.add, segAdd);
      useProgram(S, P.fx);
    }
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
    // Tile GPUs (Apple M-series): saying the multisampled depth, and after the blit the multisampled colour,
    // are dead lets the driver skip storing them to memory (perf: about 1 ms at 0.9 MP with 4x MSAA).
    if (T.msFbo !== T.resolveFbo) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.msFbo);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, INV_D);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.resolveFbo);
      gl.blitFramebuffer(0, 0, iw, ih, 0, 0, iw, ih, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, INV_C);
      S.fbo = undefined;
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.msFbo);
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, INV_D);
      S.fbo = undefined;
    }

    // ---- post to the canvas
    bindFBO(S, null);
    viewport(S, 0, 0, canvas.width, canvas.height);
    setDepth(S, 0, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.activeTexture(gl.TEXTURE0);
    useProgram(S, P.post);
    U4[0] = iw / T.w; U4[1] = ih / T.h; U4[2] = 1 / T.w; U4[3] = 1 / T.h; gl.uniform4fv(P.post.u.uScale, U4);
    U4[0] = 0.32 + FV.superDark * 0.35 + FV.koDesat * 0.15; U4[1] = aspect; U4[2] = FV.time % 100; U4[3] = 0.018; gl.uniform4fv(P.post.u.uVig, U4);
    const fa = FV.flashAmt * 0.5;
    U4[0] = flashCol[0]; U4[1] = flashCol[1]; U4[2] = flashCol[2]; U4[3] = options.reduceFlash ? fa * 0.3 : fa; gl.uniform4fv(P.post.u.uFlashP, U4);
    U4[0] = 1.06; U4[1] = 1.05; U4[2] = 0.25 - FV.superDark * 0.6; U4[3] = Math.max(FV.superDark * 0.35, FV.koDesat * 0.45); gl.uniform4fv(P.post.u.uGrade, U4);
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
    stats, frame, resize, setOptions, load, loadDone,
    /** For the dev page and tests. */
    debug: { S, cam, anims: () => anims, stage: () => stage, fx, kit, D, resetState: () => resetState(S) },
  };
}
