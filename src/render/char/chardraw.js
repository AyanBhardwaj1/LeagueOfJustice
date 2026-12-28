// League of Justice: skinned fighter drawer. Owner: chartech.
//   const cr = createCharRenderer(gl);
//   const model = await cr.load('assets/fighters/meridian/model.json');
//   const inst = cr.createInstance(model, slot);           // slot 0/1 picks the rim light
//   per frame: cr.posePuppet(inst, P, Q)  (render's puppet after solvePuppet + toWorld)  or  cr.setPose(inst, 'guard')
//              cr.setFace(inst, { effort, pain, contempt, triumph, blink })   (0..1 each, optional)
//              cr.drawShadow(inst, lightVP)  in the shadow pass,  cr.draw(inst, frameU)  in the main pass
// Frame UBO at binding 0 (render's), Bones UBO at binding 1, shadow map on TEXTURE0, our maps on units 1-2.
// No allocation in the per-frame calls. Format of model.bin/model.json: tools/charbuild/FORMAT.md.

import { CHAR_VS, CHAR_FS, MAX_BONES } from './charshaders.js';
import { createSkeleton, resetPose, setWorld, applyTable, addLocal, solve, mulInto, mulTN, ident } from './skeleton.js';

const SHADERS = ['skin', 'eye', 'mouth', 'haircap', 'strand', 'gear'];
const FINGERS = ['index', 'middle', 'ring', 'pinky'];
const FACES = ['effort', 'pain', 'contempt', 'triumph', 'blink'];

function compile(gl, vs, fs, label) {
  const sh = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      const lines = src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n');
      throw new Error(`chardraw ${label}: ${log}\n${lines}`);
    }
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`chardraw ${label} link: ${gl.getProgramInfoLog(p)}`);
  const fi = gl.getUniformBlockIndex(p, 'Frame'); if (fi !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, fi, 0);
  const bi = gl.getUniformBlockIndex(p, 'Bones'); if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, bi, 1);
  gl.useProgram(p);
  const u = (n) => gl.getUniformLocation(p, n);
  const prog = { p, uBoxLo: u('uBoxLo'), uBoxSize: u('uBoxSize'), uSlot: u('uSlot'), uLightVP: u('uLightVP'), uIris: u('uIris'), uRing: u('uRing'), uHair: u('uHair') };
  const sm = u('uShadowMap'); if (sm) gl.uniform1i(sm, 0);
  const a = u('uMapA'); if (a) gl.uniform1i(a, 1);
  const b = u('uMapB'); if (b) gl.uniform1i(b, 2);
  return prog;
}

function hexLin(h, out, o) {
  const s = (h || '#808080').replace('#', '');
  for (let i = 0; i < 3; i++) { const c = parseInt(s.slice(i * 2, i * 2 + 2), 16) / 255; out[o + i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
}

export function createCharRenderer(gl) {
  const progs = {}; let shadowProg = null;
  for (const s of SHADERS) progs[s] = compile(gl, CHAR_VS(false), CHAR_FS[s], s);
  shadowProg = compile(gl, CHAR_VS(true), CHAR_FS.shadow, 'shadow');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  async function loadTex(url, srgb) {
    const img = new Image(); img.src = url; await img.decode();
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return t;
  }

  async function load(url) {
    const base = url.slice(0, url.lastIndexOf('/') + 1);
    const json = await (await fetch(url)).json();
    const bin = await (await fetch(base + 'model.bin')).arrayBuffer();
    const tex = {};
    await Promise.all(Object.entries(json.textures).map(async ([k, t]) => { tex[k] = await loadTex(base + t.file, k.endsWith('_a')); }));
    const lo = json.box.lo, hi = json.box.hi;
    const lods = json.lods.map((L) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(bin, L.vertexOffset, L.vertexCount * json.stride), gl.STATIC_DRAW);
      const S = json.stride;
      const f = (loc, n, type, norm, off) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, type, norm, S, off); };
      const i = (loc, n, type, off) => { gl.enableVertexAttribArray(loc); gl.vertexAttribIPointer(loc, n, type, S, off); };
      f(0, 3, gl.UNSIGNED_SHORT, true, 0); i(1, 1, gl.UNSIGNED_BYTE, 6); f(8, 1, gl.BYTE, true, 7);
      f(2, 2, gl.SHORT, true, 8); f(3, 2, gl.SHORT, true, 12); f(4, 2, gl.UNSIGNED_SHORT, true, 16);
      i(5, 4, gl.UNSIGNED_BYTE, 20); f(6, 4, gl.UNSIGNED_BYTE, true, 24); f(7, 4, gl.UNSIGNED_BYTE, true, 28);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      const wide = L.indexType === 'uint32';
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wide ? new Uint32Array(bin, L.indexOffset, L.indexCount) : new Uint16Array(bin, L.indexOffset, L.indexCount), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, vb, ib, type: wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, isz: wide ? 4 : 2, subs: L.submeshes, triangles: L.triangles };
    });
    const mats = {}; for (const m of json.materials) mats[m.id] = m;
    const col = new Float32Array(9);
    const eye = json.materials.find((m) => m.shader === 'eye'), hair = json.materials.find((m) => m.shader === 'haircap');
    hexLin(eye && eye.iris, col, 0); hexLin(eye && eye.ring, col, 3); hexLin(hair && hair.color, col, 6);
    return { json, lods, tex, mats, lo: new Float32Array(lo), size: new Float32Array([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]), col };
  }

  function createInstance(model, slot = 0) {
    const sk = createSkeleton(model.json);
    const ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, MAX_BONES * 48, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    const ix = (n) => sk.index[n];
    const map = {
      pelvis: ix('pelvis'), spine1: ix('spine1'), spine2: ix('spine2'), spine3: ix('spine3'), neck: ix('neck'), neck2: ix('neck2'), head: ix('head'),
      arm: [[ix('upperarm_L'), ix('forearm_L'), ix('hand_L')], [ix('upperarm_R'), ix('forearm_R'), ix('hand_R')]],
      leg: [[ix('thigh_L'), ix('calf_L'), ix('foot_L'), ix('toe_L')], [ix('thigh_R'), ix('calf_R'), ix('foot_R'), ix('toe_R')]],
      fingers: ['L', 'R'].map((s) => FINGERS.map((f) => [1, 2, 3].map((k) => ix(`${f}${k}_${s}`)))),
      thumb: ['L', 'R'].map((s) => [1, 2, 3].map((k) => ix(`thumb${k}_${s}`))),
    };
    return { model, sk, ubo, slot, lod: 0, face: new Float32Array(FACES.length), map, flip: false, dirty: true, fist: new Float32Array(2), tmp: new Float32Array(64) };
  }

  // ------------------------------------------------------------ posing
  function setFace(inst, w) { for (let i = 0; i < FACES.length; i++) { const v = w[FACES[i]]; if (v !== undefined) inst.face[i] = v; } }

  function finishPose(inst) {
    const sk = inst.sk, E = inst.model.json.expressions;
    for (let i = 0; i < FACES.length; i++) if (inst.face[i] > 0) applyTable(sk, E[FACES[i]], inst.face[i]);
    for (let s = 0; s < 2; s++) {
      const k = inst.fist[s];
      const fs = inst.map.fingers[s];
      for (let j = 0; j < fs.length; j++) { const ch = fs[j]; FR[2] = 12 + 70 * k; addLocal(sk, ch[0], FR, null, 1); FR[2] = 16 + 82 * k; addLocal(sk, ch[1], FR, null, 1); FR[2] = 10 + 55 * k; addLocal(sk, ch[2], FR, null, 1); }
      const th = inst.map.thumb[s]; FR[2] = 6 + 22 * k; addLocal(sk, th[0], FR, null, 1); FR[2] = 8 + 38 * k; addLocal(sk, th[1], FR, null, 1); FR[2] = 6 + 42 * k; addLocal(sk, th[2], FR, null, 1);
    }
    FR[2] = 0;
    solve(sk); inst.dirty = true;
  }
  const FR = [0, 0, 0];

  /** Named pose from model.json (or a pose table), in the model's own space; world = model (viewer) unless set. */
  function setPose(inst, pose, fist = 0, world = null) {
    const sk = inst.sk; resetPose(sk);
    const T = typeof pose === 'string' ? inst.model.json.poses[pose] : pose;
    applyTable(sk, T, 1);
    inst.fist[0] = inst.fist[1] = fist;
    setWorld(sk, world); inst.flip = world ? det3(world) < 0 : false;
    finishPose(inst);
  }

  // render's puppet: body space +x toward the opponent, +y up, +z the fighter's right. Ours: +z forward, +x the fighter's left.
  // model = A * body with A = [[0,0,-1],[0,1,0],[1,0,0]]
  const Wt = new Float32Array(12), T = new Float32Array(9 * 6), D = new Float32Array(3 * 8);
  function bodyFrame(R, out, o) {         // out = A R A^T: column j is A applied to R's column (-z, y, x)[j]; A v = (-v.z, v.y, v.x)
    out[o] = R[8]; out[o + 1] = -R[7]; out[o + 2] = -R[6];
    out[o + 3] = -R[5]; out[o + 4] = R[4]; out[o + 5] = R[3];
    out[o + 6] = -R[2]; out[o + 7] = R[1]; out[o + 8] = R[0];
  }
  function jdir(J, a, b, out, o) {        // model-space unit direction from joint a to joint b
    const bx = J[b * 3] - J[a * 3], by = J[b * 3 + 1] - J[a * 3 + 1], bz = J[b * 3 + 2] - J[a * 3 + 2];
    const x = -bz, y = by, z = bx, l = Math.hypot(x, y, z) || 1; out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l;
  }
  function frameXZ(x, xo, zf, zo, out, o) { // x exact, z as close to zf as possible, y = z cross x
    const d = zf[zo] * x[xo] + zf[zo + 1] * x[xo + 1] + zf[zo + 2] * x[xo + 2];
    let zx = zf[zo] - x[xo] * d, zy = zf[zo + 1] - x[xo + 1] * d, zz = zf[zo + 2] - x[xo + 2] * d; const l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    out[o] = x[xo]; out[o + 1] = x[xo + 1]; out[o + 2] = x[xo + 2];
    out[o + 3] = zy * x[xo + 2] - zz * x[xo + 1]; out[o + 4] = zz * x[xo] - zx * x[xo + 2]; out[o + 5] = zx * x[xo + 1] - zy * x[xo];
    out[o + 6] = zx; out[o + 7] = zy; out[o + 8] = zz;
  }
  function bendAxis(D, a, b, fb, fo, out, o) {   // normalize(a x b) leaning on a fallback when the limb is straight
    let cx = D[a + 1] * D[b + 2] - D[a + 2] * D[b + 1], cy = D[a + 2] * D[b] - D[a] * D[b + 2], cz = D[a] * D[b + 1] - D[a + 1] * D[b];
    const s = Math.hypot(cx, cy, cz), w = Math.max(0, 0.25 - s) * 2;
    cx += fb[fo] * w; cy += fb[fo + 1] * w; cz += fb[fo + 2] * w; const l = Math.hypot(cx, cy, cz) || 1;
    out[o] = cx / l; out[o + 1] = cy / l; out[o + 2] = cz / l;
  }
  function posePuppet(inst, P, Q) {
    const sk = inst.sk, J = P.J, m = inst.map, H = inst.model.json.height, k = H / (P.H || H);
    resetPose(sk);
    // root: pelvis displacement from the puppet's neutral height
        sk.rootP[0] = 0; sk.rootP[1] = 0; sk.rootP[2] = 0;
    bodyFrame(P.Rp, T, 0); bodyFrame(P.Rw, T, 9); bodyFrame(P.Rc, T, 18); bodyFrame(P.Rh, T, 27);
    // pelvis is a child of root: offset root so the pelvis lands where the puppet's is
    const px = -J[5] * k, py = (J[4] - (P.pelvisY || 0.535 * P.H)) * k, pz = J[3] * k;
    sk.rootP[0] = px; sk.rootP[1] = py; sk.rootP[2] = pz;
    drive(sk, m.pelvis, T, 0); drive(sk, m.spine1, T, 9); drive(sk, m.spine2, T, 18); drive(sk, m.spine3, T, 18); drive(sk, m.neck, T, 18); drive(sk, m.neck2, T, 27); drive(sk, m.head, T, 27);
    // the pelvis rotation also turns its own offset from the root: keep the pelvis joint itself in place
    // (the root is identity, so the pelvis position = root + bind offset; the drive only rotates it)
    for (let s = 0; s < 2; s++) {
      const sh = s === 0 ? 6 : 10, hip = s === 0 ? 14 : 18;
      // arms
      jdir(J, sh, sh + 1, D, 0); jdir(J, sh + 1, sh + 2, D, 3);
      const ua = m.arm[s][0], fa = m.arm[s][1];
      mulInto(T, 18, sk.bindR, ua * 9, T, 36);               // fallback bend axis: the bind one turned with the chest
      bendAxis(D, 0, 3, T, 36 + 6, D, 6);
      frameXZ(D, 0, D, 6, sk.driveR, ua * 9); sk.drive[ua] = 1;
      frameXZ(D, 3, D, 6, sk.driveR, fa * 9); sk.drive[fa] = 1;
      // legs
      jdir(J, hip, hip + 1, D, 9); jdir(J, hip + 1, hip + 2, D, 12);
      const th = m.leg[s][0], ca = m.leg[s][1], ft = m.leg[s][2];
      mulInto(T, 0, sk.bindR, th * 9, T, 36);
      bendAxis(D, 9, 12, T, 36 + 6, D, 15);
      frameXZ(D, 9, D, 15, sk.driveR, th * 9); sk.drive[th] = 1;
      frameXZ(D, 12, D, 15, sk.driveR, ca * 9); sk.drive[ca] = 1;
      // foot: turn the bind foot by the smallest rotation from its bind ankle->toe direction to the puppet's
      jdir(J, hip + 2, hip + 3, D, 18);
      const tb = inst.map.leg[s][3], fbp = ft * 3, tbp = tb * 3;
      let ax = sk.bindP[tbp] - sk.bindP[fbp], ay = sk.bindP[tbp + 1] - sk.bindP[fbp + 1], az = sk.bindP[tbp + 2] - sk.bindP[fbp + 2]; const al = Math.hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      minRot(ax, ay, az, D[18], D[19], D[20], T, 45);
      mulInto(T, 45, sk.bindR, ft * 9, sk.driveR, ft * 9); sk.drive[ft] = 1;
    }
    inst.fist[0] = Q ? Q[31] || 0 : 0; inst.fist[1] = Q ? Q[32] || 0 : 0;
    // world: O + Mf * A^T * model
    const f = P.facing < 0 ? -1 : 1;
    Wt[0] = 0; Wt[1] = 0; Wt[2] = -1; Wt[3] = 0; Wt[4] = 1; Wt[5] = 0; Wt[6] = f; Wt[7] = 0; Wt[8] = 0; Wt[9] = P.x || 0; Wt[10] = P.y || 0; Wt[11] = P.z || 0;
    setWorld(sk, Wt); inst.flip = f < 0;
    finishPose(inst);
  }
  function drive(sk, b, R, o) { mulInto(R, o, sk.bindR, b * 9, sk.driveR, b * 9); sk.drive[b] = 1; }
  function minRot(ax, ay, az, bx, by, bz, out, o) {
    const vx = ay * bz - az * by, vy = az * bx - ax * bz, vz = ax * by - ay * bx, c = ax * bx + ay * by + az * bz;
    const h = 1 / Math.max(1 + c, 1e-4);
    out[o] = 1 - (vy * vy + vz * vz) * h; out[o + 1] = vz + vx * vy * h; out[o + 2] = -vy + vx * vz * h;
    out[o + 3] = -vz + vx * vy * h; out[o + 4] = 1 - (vx * vx + vz * vz) * h; out[o + 5] = vx + vy * vz * h;
    out[o + 6] = vy + vx * vz * h; out[o + 7] = -vx + vy * vz * h; out[o + 8] = 1 - (vx * vx + vy * vy) * h;
  }
  function det3(w) { return w[0] * (w[4] * w[8] - w[5] * w[7]) - w[3] * (w[1] * w[8] - w[2] * w[7]) + w[6] * (w[1] * w[5] - w[2] * w[4]); }

  // ------------------------------------------------------------ drawing
  function upload(inst) {
    if (!inst.dirty) return;
    gl.bindBuffer(gl.UNIFORM_BUFFER, inst.ubo); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, inst.sk.skin); gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    inst.dirty = false;
  }
  function draw(inst, frameU) {
    const M = inst.model, L = M.lods[Math.min(inst.lod, M.lods.length - 1)];
    upload(inst);
    if (frameU) gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frameU);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, inst.ubo);
    gl.bindVertexArray(L.vao);
    gl.frontFace(inst.flip ? gl.CW : gl.CCW);
    let blended = false;
    for (let pass = 0; pass < 2; pass++) {
      for (const s of L.subs) {
        const mat = M.mats[s.material]; const shader = mat ? mat.shader : 'gear';
        if ((shader === 'strand') !== (pass === 1)) continue;
        const pr = progs[shader]; gl.useProgram(pr.p);
        gl.uniform3fv(pr.uBoxLo, M.lo); gl.uniform3fv(pr.uBoxSize, M.size); gl.uniform1i(pr.uSlot, inst.slot);
        if (pr.uIris) { gl.uniform3f(pr.uIris, M.col[0], M.col[1], M.col[2]); gl.uniform3f(pr.uRing, M.col[3], M.col[4], M.col[5]); }
        if (pr.uHair) gl.uniform3f(pr.uHair, M.col[6], M.col[7], M.col[8]);
        if (mat && mat.maps) {
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, M.tex[mat.maps[0]]);
          gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, M.tex[mat.maps[1]]);
        }
        const twoSided = shader === 'mouth' || shader === 'strand' || shader === 'gear';
        if (twoSided) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
        if (pass === 1 && !blended) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); blended = true; }
        gl.drawElements(gl.TRIANGLES, s.count, L.type, s.first * L.isz);
      }
    }
    // leave the state as render expects it
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }
  function drawShadow(inst, lightVP) {
    const M = inst.model, L = M.lods[Math.min(Math.max(inst.lod, 1), M.lods.length - 1)];
    upload(inst);
    gl.useProgram(shadowProg.p); gl.uniformMatrix4fv(shadowProg.uLightVP, false, lightVP);
    gl.uniform3fv(shadowProg.uBoxLo, M.lo); gl.uniform3fv(shadowProg.uBoxSize, M.size);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, inst.ubo);
    gl.bindVertexArray(L.vao); gl.disable(gl.CULL_FACE);
    for (const s of L.subs) {
      const mat = M.mats[s.material]; const sh = mat ? mat.shader : 'gear';
      if (sh === 'strand' || sh === 'mouth' || sh === 'eye') continue;
      gl.drawElements(gl.TRIANGLES, s.count, L.type, s.first * L.isz);
    }
    gl.enable(gl.CULL_FACE); gl.bindVertexArray(null);
  }
  /** World-space position of a bone (e.g. 'head' for camera framing, 'hand_R' for hit sparks). out: Float32Array(3). */
  function bonePos(inst, name, out) {
    const sk = inst.sk, i = sk.index[name], W = sk.world, P = sk.P;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    out[0] = W[0] * x + W[3] * y + W[6] * z + W[9]; out[1] = W[1] * x + W[4] * y + W[7] * z + W[10]; out[2] = W[2] * x + W[5] * y + W[8] * z + W[11];
    return out;
  }
  return { load, createInstance, setPose, posePuppet, setFace, draw, drawShadow, bonePos, programs: progs };
}
