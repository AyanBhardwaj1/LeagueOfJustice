// League of Justice: thin WebGL2 layer. Owner: render.
// State cache (skips redundant GL calls), program/VAO/buffer helpers, draw counting.
// Everything is created once in create*/load; per-frame calls allocate nothing.

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', {
    antialias: false, alpha: false, depth: false, stencil: false,
    premultipliedAlpha: false, preserveDrawingBuffer: false,
    // (no `desynchronized`: it buys nothing on macOS, can tear, and where the compositor is not on the GPU
    // Chrome reads the drawing buffer back every frame)
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const S = {
    gl,
    program: null, vao: null, fbo: null,
    blend: -1, depthTest: -1, depthWrite: -1, cull: -1, depthFunc: -1,
    vx: -1, vy: -1, vw: -1, vh: -1,
    drawCalls: 0, triangles: 0,
    ext: {
      timer: gl.getExtension('EXT_disjoint_timer_query_webgl2'),
      dbg: gl.getExtension('WEBGL_debug_renderer_info'),
      aniso: gl.getExtension('EXT_texture_filter_anisotropic'),
      // lets the driver compile shaders on worker threads: createProgram sends all, finishPrograms checks them
      parallel: gl.getExtension('KHR_parallel_shader_compile'),
    },
    pending: [],
  };
  return S;
}

// Blend modes
export const BLEND_OFF = 0, BLEND_ALPHA = 1, BLEND_ADD = 2, BLEND_PREMUL = 3;

export function useProgram(S, p) { if (S.program !== p) { S.gl.useProgram(p ? p.prog : null); S.program = p; } }
export function bindVAO(S, v) { if (S.vao !== v) { S.gl.bindVertexArray(v); S.vao = v; } }
export function bindFBO(S, f) { if (S.fbo !== f) { S.gl.bindFramebuffer(S.gl.FRAMEBUFFER, f); S.fbo = f; } }
export function viewport(S, x, y, w, h) {
  if (S.vx !== x || S.vy !== y || S.vw !== w || S.vh !== h) { S.gl.viewport(x, y, w, h); S.vx = x; S.vy = y; S.vw = w; S.vh = h; }
}
export function setBlend(S, m) {
  if (S.blend === m) return;
  const gl = S.gl;
  if (m === BLEND_OFF) gl.disable(gl.BLEND);
  else {
    if (S.blend <= 0) gl.enable(gl.BLEND);
    if (m === BLEND_ALPHA) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    else if (m === BLEND_ADD) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
    else gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  S.blend = m;
}
export function setDepth(S, test, write) {
  const gl = S.gl;
  const t = test ? 1 : 0, w = write ? 1 : 0;
  if (S.depthTest !== t) { if (t) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST); S.depthTest = t; }
  if (S.depthWrite !== w) { gl.depthMask(!!w); S.depthWrite = w; }
}
/** 0 none, 1 back, 2 front */
export function setCull(S, c) {
  if (S.cull === c) return;
  const gl = S.gl;
  if (c === 0) gl.disable(gl.CULL_FACE);
  else { if (S.cull <= 0) gl.enable(gl.CULL_FACE); gl.cullFace(c === 1 ? gl.BACK : gl.FRONT); }
  S.cull = c;
}
/** Forget cached state (call after foreign code, e.g. chartech's drawer, touched GL). */
export function resetState(S) {
  S.program = null; S.vao = null; S.fbo = undefined;
  S.blend = -1; S.depthTest = -1; S.depthWrite = -1; S.cull = -1;
  S.vx = -1; S.vy = -1; S.vw = -1; S.vh = -1;
}
/** Known state after foreign drawing that promised: blend off, cull back, depth test on, depthMask true. */
export function assumeState(S, program) {
  S.program = program; S.vao = null; S.blend = BLEND_OFF; S.cull = 1; S.depthTest = 1; S.depthWrite = 1;
}

export function drawElementsInstanced(S, mode, count, type, offset, instances, trisPerInstance) {
  if (instances <= 0 || count <= 0) return;
  S.gl.drawElementsInstanced(mode, count, type, offset, instances);
  S.drawCalls++; S.triangles += trisPerInstance * instances;
}
export function drawElements(S, mode, count, type, offset) {
  if (count <= 0) return;
  S.gl.drawElements(mode, count, type, offset);
  S.drawCalls++; S.triangles += (count / 3) | 0;
}
export function drawArrays(S, mode, first, count) {
  if (count <= 0) return;
  S.gl.drawArrays(mode, first, count);
  S.drawCalls++; S.triangles += mode === S.gl.TRIANGLES ? (count / 3) | 0 : 0;
}
export function drawArraysInstanced(S, mode, first, count, instances) {
  if (instances <= 0) return;
  S.gl.drawArraysInstanced(mode, first, count, instances);
  S.drawCalls++; S.triangles += (mode === S.gl.TRIANGLE_STRIP ? count - 2 : (count / 3) | 0) * instances;
}

// ---- programs ----

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  return sh;
}
function shaderFail(gl, sh, src, name) {
  if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return;
  const log = gl.getShaderInfoLog(sh);
  const lines = src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
  throw new Error('[render] shader ' + name + ' failed:\n' + log + '\n' + lines);
}

/**
 * Build a program. `attribs` maps attribute name -> location (bound before link so VAOs are shared).
 * Returns { prog, u: {name: location}, name }. Uniform blocks named "Frame" are bound to point 0.
 */
export function createProgram(S, name, vs, fs, attribs, defer) {
  const gl = S.gl;
  const prog = gl.createProgram();
  const vsh = compile(gl, gl.VERTEX_SHADER, vs), fsh = compile(gl, gl.FRAGMENT_SHADER, fs);
  gl.attachShader(prog, vsh);
  gl.attachShader(prog, fsh);
  if (attribs) for (const k in attribs) gl.bindAttribLocation(prog, attribs[k], k);
  gl.linkProgram(prog);
  // no status query here: each one is a round trip that waits for that compile. With defer, the caller
  // sends every program first and finishPrograms() checks them, so the compiles overlap.
  const P = { prog, u: {}, name, vsh, fsh, vs, fs };
  if (defer) { S.pending.push(P); return P; }
  return finishProgram(gl, P);
}

/** Check and finish the programs createProgram(..., defer) sent (status, uniforms, the Frame block). */
export function finishPrograms(S) {
  const gl = S.gl;
  for (let i = 0; i < S.pending.length; i++) finishProgram(gl, S.pending[i]);
  S.pending.length = 0;
}

function finishProgram(gl, P) {
  const prog = P.prog, name = P.name;
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    shaderFail(gl, P.vsh, P.vs, name + '.vs');
    shaderFail(gl, P.fsh, P.fs, name + '.fs');
    throw new Error('[render] program ' + name + ' link failed: ' + gl.getProgramInfoLog(prog));
  }
  gl.deleteShader(P.vsh); gl.deleteShader(P.fsh);
  P.vsh = P.fsh = null; P.vs = P.fs = null;
  const u = P.u;
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(prog, i);
    const nm = info.name.replace(/\[0\]$/, '');
    const loc = gl.getUniformLocation(prog, info.name);
    if (loc) u[nm] = loc;
  }
  const bi = gl.getUniformBlockIndex(prog, 'Frame');
  if (bi !== gl.INVALID_INDEX) gl.uniformBlockBinding(prog, bi, 0);
  return P;
}

// ---- buffers / VAOs ----

export function createBuffer(S, target, dataOrSize, usage) {
  const gl = S.gl;
  const b = gl.createBuffer();
  gl.bindBuffer(target, b);
  gl.bufferData(target, dataOrSize, usage || gl.STATIC_DRAW);
  return b;
}

/**
 * Define attributes on the currently bound VAO from one interleaved buffer.
 * layout: [[location, size, type, normalized, offsetBytes], ...], stride bytes, divisor (0 per vertex, 1 per instance).
 */
export function attribs(S, buffer, stride, layout, divisor) {
  const gl = S.gl;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < layout.length; i++) {
    const L = layout[i];
    gl.enableVertexAttribArray(L[0]);
    if (L[2] === gl.FLOAT || L[3]) gl.vertexAttribPointer(L[0], L[1], L[2], !!L[3], stride, L[4]);
    else gl.vertexAttribIPointer(L[0], L[1], L[2], stride, L[4]);
    gl.vertexAttribDivisor(L[0], divisor || 0);
  }
}

// ---- render targets ----

/**
 * Scene target allocated ONCE at max size: multisampled colour + depth renderbuffers,
 * and a single-sample colour texture the MSAA buffer resolves into. Dynamic resolution only changes the viewport.
 */
export function createSceneTarget(S, w, h, samples) {
  const gl = S.gl;
  const T = { w, h, samples, msFbo: null, msColor: null, msDepth: null, resolveFbo: null, tex: null, bytes: 0 };
  const maxS = gl.getParameter(gl.MAX_SAMPLES) | 0;
  samples = Math.max(0, Math.min(samples, maxS));
  T.samples = samples;
  T.tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, T.tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  T.resolveFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.resolveFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.tex, 0);
  T.bytes += w * h * 4;
  if (samples > 0) {
    T.msFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.msFbo);
    T.msColor = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, T.msColor);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, T.msColor);
    T.msDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, T.msDepth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, T.msDepth);
    T.bytes += w * h * 8 * samples;
  } else {
    // No MSAA: render straight into the resolve FBO with a depth renderbuffer.
    T.msFbo = T.resolveFbo;
    T.msDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, T.msDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, T.msDepth);
    T.bytes += w * h * 4;
  }
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  S.fbo = null;
  if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('[render] scene target incomplete: 0x' + st.toString(16));
  return T;
}

export function createShadowTarget(S, size) {
  const gl = S.gl;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  S.fbo = null;
  if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('[render] shadow target incomplete: 0x' + st.toString(16));
  return { tex, fbo, size, bytes: size * size * 4 };
}

/** Small RGBA8 texture from a Uint8Array (used for noise / gradients). */
export function createDataTexture(S, w, h, data, repeat) {
  const gl = S.gl;
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}
