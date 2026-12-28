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
import { createSkeleton, resetPose, setWorld, applyTable, compileTable, applyRows, bendZ, solve } from './skeleton.js';
import { retargetPuppet, boneMap } from './retarget.js';

const SHADERS = ['skin', 'eye', 'mouth', 'haircap', 'strand', 'gear'];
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
  const prog = { p, uBoxLo: u('uBoxLo'), uBoxSize: u('uBoxSize'), uSlot: u('uSlot'), uLightVP: u('uLightVP'), uIris: u('uIris'), uRing: u('uRing'), uHair: u('uHair'), uHair2: u('uHair2'), uHair3: u('uHair3'), uTint: u('uTint'), uVein: u('uVein') };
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
    // draw batches: neighbouring submeshes with the same shader and maps are one drawElements (all gear materials share
    // the gear program and atlas); the shadow pass merges neighbouring casters the same way
    for (const L of lods) {
      L.batches = []; L.shadowBatches = [];
      const subs = L.subs.slice().sort((a, b) => a.first - b.first);
      for (const sm of subs) {
        const mat = mats[sm.material]; const shader = mat ? mat.shader : 'gear'; const mapA = mat && mat.maps ? mat.maps[0] : null, mapB = mat && mat.maps ? mat.maps[1] : null;
        const last = L.batches[L.batches.length - 1];
        if (last && last.shader === shader && last.mapA === mapA && last.mapB === mapB && last.first + last.count === sm.first) last.count += sm.count;
        else L.batches.push({ shader, mapA, mapB, first: sm.first, count: sm.count, twoSided: shader === 'mouth' || shader === 'strand' || shader === 'gear', blend: shader === 'strand' });
        if (shader === 'strand' || shader === 'mouth' || shader === 'eye') continue;
        const ls = L.shadowBatches[L.shadowBatches.length - 1];
        if (ls && ls.first + ls.count === sm.first) ls.count += sm.count; else L.shadowBatches.push({ first: sm.first, count: sm.count });
      }
      L.batches.sort((a, b) => (a.blend ? 1 : 0) - (b.blend ? 1 : 0));   // blended strands last
    }
    const col = new Float32Array(15);
    const eye = json.materials.find((m) => m.shader === 'eye'), hair = json.materials.find((m) => m.shader === 'haircap'), strand = json.materials.find((m) => m.shader === 'strand');
    hexLin(eye && eye.iris, col, 0); hexLin(eye && eye.ring, col, 3); hexLin(hair && hair.color, col, 6);
    hexLin((strand && strand.color2) || (hair && hair.color), col, 9);   // facial hair, when it differs from the head's
    hexLin((strand && strand.color3) || (hair && hair.color), col, 12);  // brows and lashes
    return { json, lods, tex, mats, lo: new Float32Array(lo), size: new Float32Array([hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]), col };
  }

  function createInstance(model, slot = 0) {
    const sk = createSkeleton(model.json);
    const ubo = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, ubo); gl.bufferData(gl.UNIFORM_BUFFER, MAX_BONES * 48, gl.DYNAMIC_DRAW); gl.bindBuffer(gl.UNIFORM_BUFFER, null);
    const map = boneMap(sk, model.json);
    const E = model.json.expressions || {}; const exprRows = FACES.map((f) => compileTable(sk, E[f]));
    return { model, sk, ubo, slot, lod: 0, face: new Float32Array(FACES.length), map, exprRows, look: new Float32Array([1, 1, 1, 1, 0]), flip: false, dirty: true, fist: new Float32Array(2), tmp: new Float32Array(64) };
  }

  // ------------------------------------------------------------ posing
  function setFace(inst, w) { for (let i = 0; i < FACES.length; i++) { const v = w[FACES[i]]; if (v !== undefined) inst.face[i] = v; } }

  function finishPose(inst) {
    const sk = inst.sk, X = inst.exprRows;
    for (let i = 0; i < FACES.length; i++) if (inst.face[i] > 0) applyRows(sk, X[i], inst.face, i);
    for (let s = 0; s < 2; s++) {
      const k = inst.fist[s];
      const fs = inst.map.fingers[s];
      for (let j = 0; j < fs.length; j++) {           // an open hand rests in a cascade: index straightest, little finger most curled
        const ch = fs[j], c = (1 - k) * j;
        FR[0] = 10 + 6 * c + 72 * k; FR[1] = 14 + 6 * c + 84 * k; FR[2] = 8 + 2.5 * c + 57 * k; bendZ(sk, ch[0], FR, 0); bendZ(sk, ch[1], FR, 1); bendZ(sk, ch[2], FR, 2);
      }
      const th = inst.map.thumb[s]; FR[0] = 6 + 22 * k; FR[1] = 8 + 38 * k; FR[2] = 6 + 42 * k; bendZ(sk, th[0], FR, 0); bendZ(sk, th[1], FR, 1); bendZ(sk, th[2], FR, 2);
    }
    solve(sk); inst.dirty = true;
  }
  const FR = new Float64Array(3);

  /** Named pose from model.json (or a pose table), in the model's own space; world = model (viewer) unless set. */
  function setPose(inst, pose, fist = 0, world = null) {
    const sk = inst.sk; resetPose(sk);
    const T = typeof pose === 'string' ? inst.model.json.poses[pose] : pose;
    applyTable(sk, T, 1);
    inst.fist[0] = inst.fist[1] = fist;
    setWorld(sk, world); inst.flip = world ? det3(world) < 0 : false;
    finishPose(inst);
  }

  function posePuppet(inst, P, Q) { retargetPuppet(inst, P, Q); finishPose(inst); }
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
    let blended = false, prog = null, texA = null, texB = null, cull = -1;
    const B = L.batches;
    for (let i = 0; i < B.length; i++) {
      const s = B[i]; const pr = progs[s.shader];
      if (pr !== prog) {                                   // per-instance uniforms once per program switch
        prog = pr; gl.useProgram(pr.p);
        gl.uniform3fv(pr.uBoxLo, M.lo); gl.uniform3fv(pr.uBoxSize, M.size); gl.uniform1i(pr.uSlot, inst.slot);
        if (pr.uIris) { gl.uniform3f(pr.uIris, M.col[0], M.col[1], M.col[2]); gl.uniform3f(pr.uRing, M.col[3], M.col[4], M.col[5]); }
        if (pr.uHair) gl.uniform3f(pr.uHair, M.col[6], M.col[7], M.col[8]);
        if (pr.uHair2) gl.uniform3f(pr.uHair2, M.col[9], M.col[10], M.col[11]);
        if (pr.uHair3) gl.uniform3f(pr.uHair3, M.col[12], M.col[13], M.col[14]);
        if (pr.uTint) { const t = inst.look; gl.uniform3f(pr.uTint, t[1], t[2], t[3]); gl.uniform1f(pr.uVein, t[4]); }
      }
      if (s.mapA) {
        const a = M.tex[s.mapA], b = M.tex[s.mapB];
        if (a !== texA) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, a); texA = a; }
        if (b !== texB) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, b); texB = b; }
      }
      const c = s.twoSided ? 0 : 1;
      if (c !== cull) { if (c) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); cull = c; }
      if (s.blend && !blended) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); blended = true; }
      gl.drawElements(gl.TRIANGLES, s.count, L.type, s.first * L.isz);
    }
    // leave the state as render expects it
    if (blended) { gl.disable(gl.BLEND); gl.depthMask(true); }
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
    if (texB) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); }
    if (texA) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(null);
  }
  function drawShadow(inst, lightVP) {
    const M = inst.model, L = M.lods[Math.min(Math.max(inst.lod, 1), M.lods.length - 1)];
    upload(inst);
    gl.useProgram(shadowProg.p); gl.uniformMatrix4fv(shadowProg.uLightVP, false, lightVP);
    gl.uniform3fv(shadowProg.uBoxLo, M.lo); gl.uniform3fv(shadowProg.uBoxSize, M.size);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 1, inst.ubo);
    gl.bindVertexArray(L.vao); gl.disable(gl.CULL_FACE);
    const SB = L.shadowBatches;
    for (let i = 0; i < SB.length; i++) gl.drawElements(gl.TRIANGLES, SB[i].count, L.type, SB[i].first * L.isz);
    gl.enable(gl.CULL_FACE); gl.bindVertexArray(null);
  }
  /** World-space position of a bone (e.g. 'head' for camera framing, 'hand_R' for hit sparks). out: Float32Array(3). */
  function bonePos(inst, name, out) {
    const sk = inst.sk, i = sk.index[name], W = sk.world, P = sk.P;
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    out[0] = W[0] * x + W[3] * y + W[6] * z + W[9]; out[1] = W[1] * x + W[4] * y + W[7] * z + W[10]; out[2] = W[2] * x + W[5] * y + W[8] * z + W[11];
    return out;
  }
  /** Frees what an instance owns on the GPU (its bone UBO). The model stays loaded. */
  function destroyInstance(inst) {
    if (inst && inst.ubo) { gl.deleteBuffer(inst.ubo); inst.ubo = null; }
  }
  /** Frees a loaded model's buffers, vertex arrays and textures. Destroy its instances first. */
  function destroyModel(model) {
    if (!model || model.destroyed) return;
    for (const L of model.lods) { gl.deleteVertexArray(L.vao); gl.deleteBuffer(L.vb); gl.deleteBuffer(L.ib); }
    for (const k in model.tex) gl.deleteTexture(model.tex[k]);
    model.destroyed = true;
  }
  return { load, createInstance, destroyInstance, destroyModel, setPose, posePuppet, setFace, draw, drawShadow, bonePos, programs: progs };
}
