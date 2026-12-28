// A do-nothing WebGL2 context for running the renderer's CPU side in Node (owner: perf). Not a test file.
// Every WebGL2 method exists (names read once from Chromium: webgl2-names.json) and counts its calls, so a
// frame's GL call mix can be read back. Methods are plain functions on a plain object: no Proxy, so the
// renderer's own JS time is measured, not the mock's. What this cannot show: the real cost of each call in a
// browser (validation and command encoding, roughly 0.2-1 microseconds a call in Chrome) and the GPU itself.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const NAMES = JSON.parse(readFileSync(join(HERE, 'webgl2-names.json'), 'utf8'));

export function createMockGL(opts = {}) {
  const C = NAMES.constants;
  const methods = NAMES.methods;
  const counts = new Int32Array(methods.length);
  const index = new Map(methods.map((m, i) => [m, i]));
  const gl = {};
  for (const k in C) gl[k] = C[k];
  const obj = () => ({ __mock: true });
  const ret = {
    getParameter(p) {
      if (p === C.MAX_SAMPLES) return 4;
      if (p === C.MAX_TEXTURE_SIZE || p === C.MAX_RENDERBUFFER_SIZE) return 8192;
      if (p === C.RENDERER || p === C.VENDOR || p === 37446 || p === 37445) return 'mock GL (Node)';
      if (p === C.VERSION) return 'WebGL 2.0 (mock)';
      if (p === C.SHADING_LANGUAGE_VERSION) return 'WebGL GLSL ES 3.00 (mock)';
      if (p === C.MAX_VERTEX_ATTRIBS || p === C.MAX_TEXTURE_IMAGE_UNITS || p === C.MAX_COMBINED_TEXTURE_IMAGE_UNITS) return 16;
      if (p === C.MAX_UNIFORM_BLOCK_SIZE) return 65536;
      if (p === C.MAX_VIEWPORT_DIMS) return new Int32Array([8192, 8192]);
      return 0;
    },
    getExtension(name) {
      if (name === 'WEBGL_debug_renderer_info') return { UNMASKED_VENDOR_WEBGL: 37445, UNMASKED_RENDERER_WEBGL: 37446 };
      if (name === 'EXT_texture_filter_anisotropic') return { TEXTURE_MAX_ANISOTROPY_EXT: 34046, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 34047 };
      if (name === 'EXT_color_buffer_float' || name === 'EXT_color_buffer_half_float' || name === 'OES_texture_float_linear') return {};
      if (name === 'EXT_disjoint_timer_query_webgl2' && opts.timer) return { TIME_ELAPSED_EXT: 35007, GPU_DISJOINT_EXT: 36795, QUERY_COUNTER_BITS_EXT: 34916 };
      return null;
    },
    getSupportedExtensions() { return ['WEBGL_debug_renderer_info', 'EXT_texture_filter_anisotropic', 'EXT_color_buffer_float']; },
    getShaderParameter() { return true; },
    getProgramParameter(p, k) { return k === C.ACTIVE_UNIFORMS || k === C.ACTIVE_ATTRIBUTES || k === C.ACTIVE_UNIFORM_BLOCKS ? 0 : true; },
    getShaderInfoLog() { return ''; },
    getProgramInfoLog() { return ''; },
    getUniformLocation() { return obj(); },
    getAttribLocation() { return 0; },
    getUniformBlockIndex() { return 0; },
    getActiveUniform() { return null; },
    getActiveAttrib() { return null; },
    checkFramebufferStatus() { return C.FRAMEBUFFER_COMPLETE; },
    getError() { return 0; },
    isContextLost() { return false; },
    getQueryParameter(q, k) { return k === C.QUERY_RESULT_AVAILABLE ? true : 1000000; },
    getInternalformatParameter() { return new Int32Array([4, 2, 1]); },
    getContextAttributes() { return { antialias: false, alpha: false, depth: false, stencil: false }; },
    getShaderPrecisionFormat() { return { rangeMin: 127, rangeMax: 127, precision: 23 }; },
    clientWaitSync() { return C.ALREADY_SIGNALED; },
  };
  for (let i = 0; i < methods.length; i++) {
    const name = methods[i];
    const r = ret[name];
    if (r) gl[name] = function (a, b, c, d) { counts[i]++; return r(a, b, c, d); };
    else if (name.startsWith('create') || name === 'fenceSync') gl[name] = function () { counts[i]++; return obj(); };
    else if (name.startsWith('is')) gl[name] = function () { counts[i]++; return false; };
    else gl[name] = function () { counts[i]++; };
  }
  gl.drawingBufferWidth = opts.width || 1280;
  gl.drawingBufferHeight = opts.height || 720;
  return {
    gl, counts, methods,
    reset() { counts.fill(0); },
    // { name: calls } for every method called, sorted by count
    snapshot() { const o = {}; for (let i = 0; i < methods.length; i++) if (counts[i]) o[methods[i]] = counts[i]; return Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1])); },
    count(name) { const i = index.get(name); return i === undefined ? 0 : counts[i]; },
  };
}

export function createMockCanvas(mock, w = 1280, h = 720) {
  gl_size(mock.gl, w, h);
  return {
    width: w, height: h, clientWidth: w, clientHeight: h, style: {},
    getContext(kind) { return kind === 'webgl2' ? mock.gl : null; },
    addEventListener() {}, removeEventListener() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: w, height: h }; },
  };
}
function gl_size(gl, w, h) { gl.drawingBufferWidth = w; gl.drawingBufferHeight = h; }

// Node shims the renderer's load() needs: fetch of file: URLs (stage scenes, fighter models) and Image (textures).
export function installNodeShims() {
  if (globalThis.__perfShims) return;
  globalThis.__perfShims = true;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const u = String(url && url.href ? url.href : url);
    if (!u.startsWith('file:')) return realFetch(url, init);
    let buf;
    try { buf = readFileSync(fileURLToPath(u)); } catch (e) { return { ok: false, status: 404, json: async () => null, arrayBuffer: async () => new ArrayBuffer(0), text: async () => '' }; }
    return {
      ok: true, status: 200,
      json: async () => JSON.parse(buf.toString('utf8')),
      text: async () => buf.toString('utf8'),
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    };
  };
  if (typeof globalThis.Image === 'undefined') {
    globalThis.Image = class { constructor() { this.width = 4; this.height = 4; this.src = ''; } decode() { return Promise.resolve(); } };
  }
}
