#!/usr/bin/env node
// Static GPU cost of the game's shaders (owner: perf).
//   node tools/gpucost.mjs            table + frame estimate for an M1-class GPU (text)
//   node tools/gpucost.mjs --json     the same as JSON
//   node tools/gpucost.mjs --md       markdown tables (pasted into docs/perf.md)
//
// It imports the real shader sources (src/render/shaders.js, src/render/char/charshaders.js), runs a small GLSL
// preprocessor (#define / #ifdef / #else), splits the code into functions and statements and counts, per shader:
//   tex   texture fetches (texture, textureLod, texelFetch, textureProj, textureGrad)
//   alu   vector operations: arithmetic and comparison operators plus weighted built-ins (pow 3, normalize 3, ...)
//   mat   matrix-times-vector or matrix-times-matrix products (a mat4 * vec4 is about 16 scalar MADs)
//   if    branch points; discard is flagged (on Apple GPUs a discard in an opaque pass turns off hidden-surface removal)
// Loops with a constant bound are multiplied out. User functions are inlined into their callers. For if/else the
// dearer side counts; an if-block ending in return is a separate path, and "worst path" is the dearest path.
// Scalar instructions are estimated as alu * 2.5 (mixed vec2/vec3/vec4 work on a scalar GPU) + mat * 16.
//
// Then a frame model: pixels each pass shades at the 0.9 MP start resolution (coverage and overdraw assumptions
// written below, edit them when the look changes), times the cost per pixel, against an M1 Air GPU (7 cores) with a
// derating for running through the browser. It is an estimate to find the expensive parts, not a measurement.
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (rel) => import(pathToFileURL(join(ROOT, rel)).href);

// ---------------------------------------------------------------------------------------------- GPU model
// Apple M1, 7-core GPU (the base MacBook Air): 7 x 128 FP32 lanes at 1.278 GHz = 1.14 T scalar instr/s,
// 56 texture units = 71.6 G bilinear texels/s, 28 pixels/clock = 35.8 G pixels/s, LPDDR4X 68 GB/s shared with the CPU.
// Browser derating: ANGLE's Metal translation, occupancy, divergence: count on 45% of ALU and 55% of texture rate.
export const GPU = {
  name: 'Apple M1 (7-core GPU, MacBook Air)',
  aluPerS: 7 * 128 * 1.278e9, texPerS: 56 * 1.278e9, pixPerS: 28 * 1.278e9, bytesPerS: 68e9,
  aluEff: 0.45, texEff: 0.55, bwEff: 0.6,
};
export const BUDGET_MS = 10;
const SCALAR_PER_OP = 2.5, SCALAR_PER_MAT = 16;

// ---------------------------------------------------------------------------------------------- GLSL analysis
const WEIGHT = {
  abs: 0.5, sign: 1, floor: 1, ceil: 1, round: 1, trunc: 1, fract: 1, mod: 2, min: 1, max: 1, clamp: 1, mix: 2, step: 1,
  smoothstep: 4, length: 3, distance: 4, dot: 1, cross: 2, normalize: 3, reflect: 3, refract: 6, faceforward: 2,
  pow: 3, exp: 2, exp2: 1, log: 2, log2: 1, sqrt: 1, inversesqrt: 1, sin: 2, cos: 2, tan: 4, asin: 6, acos: 6, atan: 6,
  sinh: 6, cosh: 6, tanh: 6, radians: 1, degrees: 1, transpose: 0, inverse: 30, determinant: 8, outerProduct: 4,
  dFdx: 1, dFdy: 1, fwidth: 2, intBitsToFloat: 0, floatBitsToInt: 0, floatBitsToUint: 0, uintBitsToFloat: 0,
  packHalf2x16: 2, unpackHalf2x16: 2, lessThan: 1, greaterThan: 1, equal: 1, any: 1, all: 1, not: 1, isnan: 1, isinf: 1,
};
const TEX = new Set(['texture', 'textureLod', 'texelFetch', 'textureProj', 'textureGrad', 'textureOffset', 'texelFetchOffset', 'textureLodOffset']);
const TYPES = new Set(['void', 'bool', 'int', 'uint', 'float', 'vec2', 'vec3', 'vec4', 'ivec2', 'ivec3', 'ivec4', 'uvec2', 'uvec3', 'uvec4', 'bvec2', 'bvec3', 'bvec4',
  'mat2', 'mat3', 'mat4', 'mat2x2', 'mat2x3', 'mat2x4', 'mat3x2', 'mat3x3', 'mat3x4', 'mat4x2', 'mat4x3', 'mat4x4', 'sampler2D', 'sampler2DShadow', 'sampler3D', 'samplerCube']);
const MAT_TYPES = /^mat[234](x[234])?$/;
const KEYWORDS = new Set(['if', 'else', 'for', 'while', 'do', 'return', 'discard', 'break', 'continue', 'const', 'in', 'out', 'inout', 'uniform', 'flat', 'smooth', 'highp', 'mediump', 'lowp', 'precision', 'layout', 'struct', 'true', 'false']);

export function preprocess(src) {
  const defs = new Map();
  const out = [];
  const stack = [];   // each: { on, taken }
  const live = () => stack.every((s) => s.on);
  for (const raw of src.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('#')) {
      const m = /^#\s*(\w+)\s*(.*)$/.exec(line);
      const d = m ? m[1] : '', rest = m ? m[2].trim() : '';
      if (d === 'ifdef' || d === 'ifndef') { const has = defs.has(rest); const on = d === 'ifdef' ? has : !has; stack.push({ on, taken: on }); }
      else if (d === 'if') { const mm = /defined\s*\(?\s*(\w+)/.exec(rest); const on = mm ? defs.has(mm[1]) : rest !== '0'; stack.push({ on, taken: on }); }
      else if (d === 'else') { const s = stack[stack.length - 1]; if (s) { s.on = !s.taken; s.taken = true; } }
      else if (d === 'endif') stack.pop();
      else if (d === 'define' && live()) { const mm = /^(\w+)\s*(.*)$/.exec(rest); if (mm) defs.set(mm[1], mm[2]); }
      continue;
    }
    if (live()) out.push(raw);
  }
  let s = out.join('\n').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '');
  for (const [k, v] of defs) if (v && /^[\w.+-]+$/.test(v)) s = s.replace(new RegExp('\\b' + k + '\\b', 'g'), v);
  return { code: s, defs };
}

function tokenize(code) {
  const re = /\s*(?:(\d+\.\d*(?:[eE][+-]?\d+)?[fu]?|\.\d+(?:[eE][+-]?\d+)?|\d+(?:[eE][+-]?\d+)?[fu]?)|([A-Za-z_]\w*)|(<<=|>>=|\+\+|--|\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||<<|>>|[-+*/%<>=!?:;,.(){}\[\]&|^~]))/y;
  const t = [];
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < code.length) {
    const at = re.lastIndex;
    m = re.exec(code);
    if (!m) { if (/^\s*$/.test(code.slice(at))) break; re.lastIndex = at + 1; continue; }
    if (m[1] !== undefined) t.push({ k: 'n', v: m[1] });
    else if (m[2] !== undefined) t.push({ k: 'id', v: m[2] });
    else if (m[3] !== undefined) t.push({ k: 'op', v: m[3] });
  }
  return t;
}

function match(t, i, open, close) {   // index of the matching close bracket for t[i] === open
  let d = 0;
  for (let k = i; k < t.length; k++) { if (t[k].v === open) d++; else if (t[k].v === close && --d === 0) return k; }
  return t.length - 1;
}

const zero = () => ({ alu: 0, tex: 0, mat: 0, br: 0, discard: 0 });
const add = (a, b, n = 1) => { a.alu += b.alu * n; a.tex += b.tex * n; a.mat += b.mat * n; a.br += b.br * n; a.discard += b.discard * n; return a; };
export const scalar = (c) => c.alu * SCALAR_PER_OP + c.mat * SCALAR_PER_MAT;
const weightOf = (c) => scalar(c) + c.tex * 8;

// Analyze one shader source. Returns { main: cost (worst path), funcs: {name: cost}, discard, loops: [...] }
export function analyze(src) {
  const { code } = preprocess(src);
  const t = tokenize(code);
  // pass 1: top-level functions, matrix-typed names, constants
  const funcs = new Map();   // name -> [bodyStart, bodyEnd]
  const matNames = new Set();
  const consts = new Map();
  for (let i = 0; i < t.length; i++) {
    if (t[i].k === 'id' && MAT_TYPES.test(t[i].v) && t[i + 1] && t[i + 1].k === 'id') matNames.add(t[i + 1].v);
    if (t[i].v === 'const' && t[i + 1] && (t[i + 1].v === 'int' || t[i + 1].v === 'float') && t[i + 3] && t[i + 3].v === '=' && t[i + 4] && t[i + 4].k === 'n') consts.set(t[i + 2].v, Number(t[i + 4].v));
  }
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    const v = t[i].v;
    if (v === '{') { depth++; continue; }
    if (v === '}') { depth--; continue; }
    if (depth === 0 && t[i].k === 'id' && (TYPES.has(v) || /^[A-Z]/.test(v) === false) && t[i + 1] && t[i + 1].k === 'id' && t[i + 2] && t[i + 2].v === '(') {
      const close = match(t, i + 2, '(', ')');
      if (t[close + 1] && t[close + 1].v === '{') {
        // parameters of matrix type
        for (let k = i + 3; k < close; k++) if (MAT_TYPES.test(t[k].v) && t[k + 1] && t[k + 1].k === 'id') matNames.add(t[k + 1].v);
        const end = match(t, close + 1, '{', '}');
        funcs.set(t[i + 1].v, [close + 2, end]);
        i = end;
      }
    }
  }
  const memo = new Map();
  const loops = [];
  function fnCost(name, stackDepth) {
    if (memo.has(name)) return memo.get(name);
    if (stackDepth > 20) return zero();
    const [a, b] = funcs.get(name);
    const c = block(a, b, stackDepth + 1).cost;
    memo.set(name, c);
    return c;
  }
  // expression cost over t[a..b)
  function expr(a, b, sd) {
    const c = zero();
    for (let i = a; i < b; i++) {
      const tk = t[i];
      if (tk.k === 'id' && t[i + 1] && t[i + 1].v === '(') {
        if (TEX.has(tk.v)) c.tex++;
        else if (WEIGHT[tk.v] !== undefined) c.alu += WEIGHT[tk.v];
        else if (funcs.has(tk.v)) add(c, fnCost(tk.v, sd));
        // type constructors and unknown calls: free
        continue;
      }
      if (tk.k === 'op') {
        const v = tk.v;
        if (v === '*' || v === '*=') {
          const l = t[i - 1], r = t[i + 1];
          if ((l && matNames.has(l.v)) || (r && matNames.has(r.v)) || (l && l.v === ')' && isMatCall(i - 1)) || (r && MAT_TYPES.test(r.v))) c.mat++;
          else c.alu++;
        } else if (v === '+' || v === '-' || v === '/' || v === '+=' || v === '-=' || v === '/=' || v === '%' || v === '++' || v === '--' ||
          v === '<' || v === '>' || v === '<=' || v === '>=' || v === '==' || v === '!=' || v === '&&' || v === '||' || v === '?' ||
          v === '<<' || v === '>>' || v === '&' || v === '|' || v === '^') c.alu++;
      }
    }
    return c;
  }
  function isMatCall(closeIdx) {   // ")" closing a call like mat3x4(...) or boneM(...)
    let d = 0;
    for (let k = closeIdx; k >= 0; k--) {
      if (t[k].v === ')') d++; else if (t[k].v === '(' && --d === 0) { const f = t[k - 1]; return !!f && (MAT_TYPES.test(f.v) || f.v === 'boneM'); }
    }
    return false;
  }
  // statement starting at i (< b). Returns { cost, end (index after), returns (bool) }
  function stmt(i, b, sd) {
    const v = t[i].v;
    if (v === '{') { const e = match(t, i, '{', '}'); const r = block(i + 1, e, sd); return { cost: r.cost, end: e + 1, returns: r.returns }; }
    if (v === 'for' || v === 'while') {
      const hc = match(t, i + 1, '(', ')');
      let n = 4;
      for (let k = i + 2; k < hc; k++) {
        if ((t[k].v === '<' || t[k].v === '<=') && t[k + 1]) {
          const x = t[k + 1].k === 'n' ? Number(t[k + 1].v) : consts.has(t[k + 1].v) ? consts.get(t[k + 1].v) : NaN;
          if (!Number.isNaN(x)) n = t[k].v === '<=' ? x + 1 : x;
        }
      }
      loops.push(n);
      const body = stmt(hc + 1, b, sd);
      const c = expr(i + 2, hc, sd);
      add(c, body.cost, n);
      return { cost: c, end: body.end, returns: false };
    }
    if (v === 'if') {
      const hc = match(t, i + 1, '(', ')');
      const c = expr(i + 2, hc, sd);
      c.br++;
      const th = stmt(hc + 1, b, sd);
      if (t[th.end] && t[th.end].v === 'else') {
        const el = stmt(th.end + 1, b, sd);
        add(c, weightOf(th.cost) >= weightOf(el.cost) ? th.cost : el.cost);
        return { cost: c, end: el.end, returns: th.returns && el.returns };
      }
      if (th.returns) return { cost: c, end: th.end, returns: false, split: th.cost };
      add(c, th.cost);
      return { cost: c, end: th.end, returns: false };
    }
    // plain statement up to ';'
    let e = i;
    let d = 0;
    for (; e < b; e++) { const x = t[e].v; if (x === '(' || x === '{' || x === '[') d++; else if (x === ')' || x === '}' || x === ']') d--; else if (x === ';' && d <= 0) break; }
    const c = expr(i, e, sd);
    if (v === 'discard') c.discard++;
    return { cost: c, end: e + 1, returns: v === 'return' || v === 'discard' };
  }
  // block: sequence of statements; if-with-return splits paths: worst = max(path through the if, the rest)
  function block(a, b, sd) {
    const c = zero();
    let i = a;
    while (i < b) {
      if (t[i].v === ';') { i++; continue; }
      const s = stmt(i, b, sd);
      add(c, s.cost);
      if (s.returns) return { cost: c, returns: true };
      if (s.split) {
        const rest = block(s.end, b, sd);
        add(c, weightOf(s.split) >= weightOf(rest.cost) ? s.split : rest.cost);
        return { cost: c, returns: rest.returns };
      }
      i = s.end;
    }
    return { cost: c, returns: false };
  }
  // paths through main: every top-level `if (...) { ...; return; }` is one path (prefix + that block), plus the
  // fall-through. The worst path is main's cost; the list lets a frame model weight paths by screen share.
  function mainPaths() {
    if (!funcs.has('main')) return [];
    const [a, b] = funcs.get('main');
    const paths = [];
    const pre = zero();
    let i = a;
    while (i < b) {
      if (t[i].v === ';') { i++; continue; }
      const s = stmt(i, b, 1);
      if (s.split) { const pc = add(add(zero(), pre), s.cost); add(pc, s.split); paths.push(pc); i = s.end; continue; }
      add(pre, s.cost);
      if (s.returns) break;
      i = s.end;
    }
    paths.push(pre);
    return paths;
  }
  const main = funcs.has('main') ? fnCost('main', 0) : zero();
  const out = {};
  for (const [k] of funcs) out[k] = fnCost(k, 0);
  return { main, funcs: out, loops, discard: /\bdiscard\b/.test(code), paths: mainPaths() };
}

// ---------------------------------------------------------------------------------------------- the programs
export async function shaderSet() {
  const S = await imp('src/render/shaders.js');
  const C = await imp('src/render/char/charshaders.js');
  const list = [
    // name, vs, fs, used for
    ['stage', S.STAGE_VS(false), S.STAGE_FS, 'stage, main pass (baked light, water, sky, glass)'],
    ['stageShadow', S.STAGE_VS(true), S.DEPTH_FS, 'stage casters, shadow pass'],
    ['blob', S.BLOB_VS(false), S.BODY_FS, 'puppet body parts and debris (fighters without a model)'],
    ['caps', S.CAPS_VS(false), S.BODY_FS, 'puppet limbs'],
    ['blobShadow', S.BLOB_VS(true), S.DEPTH_FS, 'puppet shadow'],
    ['fx', S.FX_VS, S.FX_FS, 'sparks, dust, bursts, rings (blended)'],
    ['post', S.POST_VS, S.POST_FS, 'grade, vignette, flash, grain, upscale to the canvas'],
  ];
  if (S.SEG_VS && S.SEG_FS) list.push(['seg', S.SEG_VS, S.SEG_FS, 'ribbons and trails (kit effects)']);
  for (const k of Object.keys(C.CHAR_FS)) {
    if (k === 'shadow') list.push(['char.shadow', C.CHAR_VS(true), C.CHAR_FS.shadow, 'skinned fighter, shadow pass']);
    else list.push(['char.' + k, C.CHAR_VS(false), C.CHAR_FS[k], 'skinned fighter: ' + k]);
  }
  return list.map(([name, vs, fs, use]) => ({ name, use, vs: analyze(vs), fs: analyze(fs), vsLen: vs.length, fsLen: fs.length }));
}

// ---------------------------------------------------------------------------------------------- the frame model
// Pixels shaded per pass at the start resolution. Coverage = fraction of the internal frame, overdraw included.
// TBDR note: opaque passes without discard get hidden-surface removal on Apple GPUs, so opaque overdraw is ~1.
export const SCENES = {
  fight: {
    label: 'two fighters mid-screen, a few sparks',
    internalPx: 900000, canvasPx: 2300000, displayPx: 2880 * 1800, msaa: 4, shadowSize: 2048,
    passes: [
      ['stage', 0.93], ['char.skin', 0.035], ['char.gear', 0.07], ['char.haircap', 0.008], ['char.eye', 0.0006], ['char.mouth', 0.0008], ['char.strand', 0.01],
      ['fx', 0.12],
    ],
    shadowCoverage: 0.45,
  },
  super: {
    label: 'super close-up: one fighter fills a third of the frame, bursts and flash',
    internalPx: 900000, canvasPx: 2300000, displayPx: 2880 * 1800, msaa: 4, shadowSize: 2048,
    passes: [
      ['stage', 0.7], ['char.skin', 0.12], ['char.gear', 0.2], ['char.haircap', 0.03], ['char.eye', 0.004], ['char.mouth', 0.004], ['char.strand', 0.05],
      ['fx', 0.9],
    ],
    shadowCoverage: 0.45,
  },
  tag4: {
    label: '2v2 tag: four fighters on screen for a few frames (entering partner + assist)',
    internalPx: 900000, canvasPx: 2300000, displayPx: 2880 * 1800, msaa: 4, shadowSize: 2048,
    passes: [
      ['stage', 0.88], ['char.skin', 0.07], ['char.gear', 0.14], ['char.haircap', 0.016], ['char.eye', 0.0012], ['char.mouth', 0.0016], ['char.strand', 0.02],
      ['fx', 0.25],
    ],
    shadowCoverage: 0.5,
  },
};

// Stage screen share by path of STAGE_FS main (in source order: sky, water, windows, glass, pulse strips, lamps,
// lit surfaces). Tidal Lock at night: a big sky, the lock water, the rest lit stone and metal.
export const STAGE_PATH_SHARE = [0.3, 0.15, 0.02, 0.02, 0.01, 0.01, 0.49];

export function frameEstimate(set, scene, gpu = GPU) {
  const by = new Map(set.map((s) => [s.name, s]));
  const st = by.get('stage');
  if (st && st.fs.paths && st.fs.paths.length === STAGE_PATH_SHARE.length) {
    // weighted average cost of the stage shader by path share (instead of the worst path everywhere)
    const w = zero();
    st.fs.paths.forEach((p, i) => add(w, p, STAGE_PATH_SHARE[i]));
    by.set('stage', { ...st, fs: { ...st.fs, main: w } });
  }
  const rows = [];
  const alu = gpu.aluPerS * gpu.aluEff, tex = gpu.texPerS * gpu.texEff;
  let total = 0;
  for (const [name, cov] of scene.passes) {
    const s = by.get(name);
    if (!s) continue;
    const px = scene.internalPx * cov * (1 + (scene.msaa > 1 ? 0.12 : 0));   // MSAA: edge pixels shade more than once
    const a = (scalar(s.fs.main) * px) / alu * 1000, x = (s.fs.main.tex * px) / tex * 1000;
    const ms = a + x;
    total += ms;
    rows.push({ pass: name, coverage: cov, mpx: px / 1e6, aluMs: a, texMs: x, ms });
  }
  // post at canvas size (one fetch, its own math)
  const post = by.get('post');
  if (post) {
    const px = scene.canvasPx;
    const a = (scalar(post.fs.main) * px) / alu * 1000, x = (post.fs.main.tex * px) / tex * 1000;
    total += a + x;
    rows.push({ pass: 'post (canvas)', coverage: 1, mpx: px / 1e6, aluMs: a, texMs: x, ms: a + x });
  }
  // shadow map: depth only, rasterization-bound
  const spx = scene.shadowSize * scene.shadowSize * scene.shadowCoverage;
  const sms = spx / (gpu.pixPerS * 0.5) * 1000;
  total += sms;
  rows.push({ pass: 'shadow map (depth only)', coverage: scene.shadowCoverage, mpx: spx / 1e6, aluMs: 0, texMs: 0, ms: sms });
  // MSAA resolve: the multisampled colour and depth are stored to memory before the blit (no memoryless MSAA in
  // WebGL), then read: samples x (4 colour + 4 depth) bytes written, colour samples read, 4 bytes written
  const bytes = scene.internalPx * (scene.msaa * 8 + scene.msaa * 4 + 4) + scene.canvasPx * 8;
  const bms = bytes / (gpu.bytesPerS * gpu.bwEff) * 1000;
  total += bms;
  rows.push({ pass: 'MSAA store + resolve + canvas write (bandwidth)', coverage: 1, mpx: scene.internalPx / 1e6, aluMs: 0, texMs: 0, ms: bms });
  // the browser's compositor scales the canvas to the display (13-inch Air at 2x: 2880 x 1800) on the same GPU
  if (scene.displayPx) {
    const cb = (scene.canvasPx * 4 + scene.displayPx * 4) / (gpu.bytesPerS * gpu.bwEff) * 1000;
    total += cb;
    rows.push({ pass: 'browser compositor (canvas to display)', coverage: 1, mpx: scene.displayPx / 1e6, aluMs: 0, texMs: 0, ms: cb });
  }
  return { rows, total, budget: BUDGET_MS };
}

export function vertexEstimate(set, verts, gpu = GPU) {
  const by = new Map(set.map((s) => [s.name, s]));
  const alu = gpu.aluPerS * gpu.aluEff;
  const rows = [];
  let total = 0;
  for (const [name, n] of verts) {
    const s = by.get(name);
    if (!s) continue;
    const ms = (scalar(s.vs.main) * n) / alu * 1000;
    total += ms;
    rows.push({ prog: name, verts: n, scalarPerVert: scalar(s.vs.main), ms });
  }
  return { rows, total };
}

// ---------------------------------------------------------------------------------------------- output
function flags(s) {
  const f = [];
  if (s.fs.discard && !/fx|strand|seg/.test(s.name)) f.push('discard in an opaque pass (turns off hidden-surface removal on Apple GPUs)');
  if (s.fs.main.tex >= 8) f.push(s.fs.main.tex + ' texture fetches a pixel');
  if (scalar(s.fs.main) > 400) f.push('heavy: ~' + Math.round(scalar(s.fs.main)) + ' scalar instructions a pixel');
  return f;
}

export async function report() {
  const set = await shaderSet();
  const scenes = {};
  for (const k in SCENES) scenes[k] = frameEstimate(set, SCENES[k]);
  // vertices: two skinned fighters near LOD (main) + far LOD (shadow), stage verts (both passes)
  const verts = [['char.skin', 2 * 36753], ['char.shadow', 2 * 13436], ['stage', 32040], ['stageShadow', 32040]];
  const vtx = vertexEstimate(set, verts);
  return { gpu: GPU, set, scenes, vtx, flags: set.map((s) => ({ name: s.name, flags: flags(s) })).filter((x) => x.flags.length) };
}

const r1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const r2 = (v) => v.toFixed(2);

function asText(r, md) {
  const L = [];
  const row = (cells) => (md ? '| ' + cells.join(' | ') + ' |' : cells.map((c, i) => String(c).padEnd(i === 0 ? 14 : 10)).join(' '));
  L.push((md ? '### ' : '') + 'Per shader (fragment = worst path, vertex = main)');
  L.push(row(['program', 'FS tex', 'FS alu', 'FS mat', 'FS ~scalar', 'FS if', 'VS alu', 'VS mat', 'VS ~scalar', 'used for']));
  if (md) L.push('|' + ' --- |'.repeat(10));
  for (const s of r.set) L.push(row([s.name, s.fs.main.tex, Math.round(s.fs.main.alu), s.fs.main.mat, Math.round(scalar(s.fs.main)), s.fs.main.br, Math.round(s.vs.main.alu), s.vs.main.mat, Math.round(scalar(s.vs.main)), s.use]));
  L.push('');
  for (const k in r.scenes) {
    const sc = r.scenes[k];
    L.push((md ? '### ' : '') + 'Frame estimate: ' + k + ' (' + SCENES[k].label + ')');
    L.push(row(['pass', 'coverage', 'Mpx', 'ALU ms', 'tex ms', 'ms']));
    if (md) L.push('|' + ' --- |'.repeat(6));
    for (const x of sc.rows) L.push(row([x.pass, r2(x.coverage), r2(x.mpx), r2(x.aluMs), r2(x.texMs), r2(x.ms)]));
    L.push(row(['total pixels', '', '', '', '', r2(sc.total)]));
    L.push(row(['+ vertices', '', '', '', '', r2(r.vtx.total)]));
    const t = sc.total + r.vtx.total;
    L.push((md ? '**' : '') + 'Estimated GPU ' + r1(t) + ' ms of the ' + BUDGET_MS + ' ms budget: ' + (t <= BUDGET_MS * 0.8 ? 'fits' : t <= BUDGET_MS ? 'tight' : 'DOES NOT FIT') + (md ? '**' : ''));
    L.push('');
  }
  const st = r.set.find((x) => x.name === 'stage');
  if (st && st.fs.paths) {
    L.push((md ? '### ' : '') + 'Stage shader paths (scalar instructions / texture fetches a pixel; screen share used in the frame model)');
    st.fs.paths.forEach((p, i) => L.push((md ? '- ' : '  ') + 'path ' + (i + 1) + ': ~' + Math.round(scalar(p)) + ' / ' + p.tex + (STAGE_PATH_SHARE[i] != null ? ', share ' + STAGE_PATH_SHARE[i] : '')));
    L.push('');
  }
  L.push((md ? '### ' : '') + 'Flags');
  if (!r.flags.length) L.push('none');
  for (const f of r.flags) L.push((md ? '- ' : '  ') + f.name + ': ' + f.flags.join('; '));
  L.push('');
  L.push('GPU model: ' + r.gpu.name + ', ' + r1(r.gpu.aluPerS / 1e12 * r.gpu.aluEff * 1000) + ' G scalar instr/s and ' + r1(r.gpu.texPerS / 1e9 * r.gpu.texEff) + ' G texels/s after browser derating. An estimate, not a measurement.');
  return L.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = await report();
  if (process.argv.includes('--json')) console.log(JSON.stringify({ gpu: r.gpu, shaders: r.set.map((s) => ({ name: s.name, use: s.use, fs: s.fs.main, vs: s.vs.main, fsScalar: scalar(s.fs.main), vsScalar: scalar(s.vs.main) })), scenes: r.scenes, vertices: r.vtx, flags: r.flags }, null, 2));
  else console.log(asText(r, process.argv.includes('--md')));
}
