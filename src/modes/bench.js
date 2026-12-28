// Benchmark mode (owner: perf).   index.html?mode=bench
//
// A fixed, deterministic CPU vs CPU fight on the heaviest stage, drawn by the real renderer, HUD and sound,
// then a results card with a Copy button. Every machine draws the same frames: the loop runs exactly one sim
// step per rendered frame (not wall-clock steps), so the content does not depend on the frame rate, and the
// fight's final state hash is printed: same build + same hash = the same fight was measured.
//
// What the fight contains: two level-6 computer fighters (default Meridian mirror: two full skinned models),
// counter hits on every hit (more flashes and sparks), and two "meter windows" where both sides have full
// meter. If a side has not started its super by the end of its window, the bench enters the super's motion for
// it (a scripted director, deterministic because it reads only the view). Supers bring the close-up camera
// cuts; KOs and round changes come from the fight itself. A finished match rolls back to its first frame.
//
// URL options: p1, p2 (fighter ids), stage, level (1-6), seed, frames (measured frames, default 3600 = 60 s at
// 60 Hz), pre (unmeasured frames first, default 120), auto=1 (start without the Start button), warm=0 (skip the
// JIT warm-up), probe=0 (skip the GPU sync probe), count=0 (do not wrap the WebGL draw calls to count them).
//
// Nothing in the measured loop allocates: per-frame numbers go into typed arrays made before the run; the
// results card, percentiles and text are built after the run.
//
// Node-safe core: createBenchRun() and benchReport() touch no DOM (tests/perf/ runs the fight headless).
// startBench() is the browser part; main.js calls it for ?mode=bench (it owns the loop for the whole run).

import { SIM_MASK, UP, DOWN, LEFT, RIGHT, L as B_L, M as B_M, H as B_H, T as B_T, X as B_X } from '../core/input-bits.js';
import { createVersus } from './versus.js';
import { createWarmup } from './warm.js';
import { createEventBuffer } from '../core/pool.js';
import { isSoftwareRenderer, parseBrowser } from '../core/perf.js';

export const BENCH_VERSION = 1;
export const BENCH_DEFAULTS = Object.freeze({ p1: 'meridian', p2: 'meridian', stage: 'tidal_lock', level: 6, seed: 1, frames: 3600, pre: 120 });

// Per-frame timing slots (milliseconds, Float32Array per slot)
export const T_FRAME = 0;    // rAF interval
export const T_SCRIPT = 1;   // whole rAF callback (our script time for the frame)
export const T_AI = 2;       // versus mode's input path: both computer players' think()
export const T_SIM = 3;      // director + sim step + fillView + afterStep
export const T_AUDIO = 4;    // audio.events() + audio.update()
export const T_RENDER = 5;   // renderer.frame() (CPU side)
export const T_HUD = 6;      // ui.hud()
export const T_GPU = 7;      // renderer.stats.gpuMs (timer query; -1 = none)
export const T_OTHER = 8;    // reserved (bench bookkeeping is not timed separately)
export const T_SLOTS = 9;
export const SLOT_NAMES = ['frame', 'script', 'computer', 'sim', 'audio', 'render', 'hud', 'gpu', 'other'];
// Per-frame counts (Int32Array per slot)
export const C_DRAWS = 0;    // draw calls counted at the WebGL context (wrapped), or the renderer's own count
export const C_TRIS = 1;
export const C_PIXELS = 2;   // internal render pixels (dynamic resolution)
export const C_PHASE = 3;    // 0 fight-ish, 1 super, 2 ko/round end, 3 intro
export const C_SLOTS = 4;

const SUPER_FLASH = 20, HIT = 1, KO = 9, WALL_SPLAT = 14, WALL_BREAK = 15, FLOOR_BREAK = 16, STAGE_TRANSITION = 31, ROUND_START = 10;

// numpad digit -> absolute direction bits for a fighter facing right (f = 1) or left (f = -1)
function dirBits(d, f) {
  const fwd = f < 0 ? LEFT : RIGHT, back = f < 0 ? RIGHT : LEFT;
  switch (d) {
    case 1: return DOWN | back; case 2: return DOWN; case 3: return DOWN | fwd;
    case 4: return back; case 6: return fwd;
    case 7: return UP | back; case 8: return UP; case 9: return UP | fwd;
    default: return 0;
  }
}
const BTN = { L: B_L, M: B_M, H: B_H, T: B_T, X: B_X };

// The super's input from a fighter's data ("236236H") -> [digits..., buttons]
export function superInput(json) {
  const moves = (json && json.moves) || [];
  for (const mv of moves) {
    if (mv.kind !== 'super' || typeof mv.input !== 'string') continue;
    const from = mv.from || ['stand'];
    if (from.indexOf('stand') < 0 && from.indexOf('any') < 0) continue;
    const m = /^(\d+)([LMHTX]+)$/.exec(mv.input);
    if (!m) continue;
    let buttons = 0;
    for (const ch of m[2]) buttons |= BTN[ch] || 0;
    return { digits: m[1].split('').map(Number), buttons, id: mv.id };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// The run. env: { parts, rules, fighters: [entryA, entryB] ({id, json, compiled}), stage: {id, json, compiled},
//   level, seed, frames, pre, now(), renderer?, ui?, audio?, countDraws? (Int32Array(2) the GL wrapper adds to) }
export function createBenchRun(env) {
  const P = env.parts, now = env.now;
  const level = Math.max(1, Math.min(6, env.level | 0 || BENCH_DEFAULTS.level));
  const seed = env.seed | 0 || BENCH_DEFAULTS.seed;
  const frames = Math.max(30, env.frames | 0 || BENCH_DEFAULTS.frames);
  const pre = Math.max(0, env.pre == null ? BENCH_DEFAULTS.pre : env.pre | 0);
  const total = pre + frames;
  const R = env.renderer || null, U = env.ui || null, A = env.audio || null;

  const fakeGame = { parts: P, rules: env.rules, ui: { hud() {}, training() {}, show() {} }, onMatchOver() {} };
  const mode = createVersus(fakeGame);
  const fa = env.fighters[0], fb = env.fighters[1];
  const m = mode.begin({ mode: 'versus', fighters: [fa, fb], stage: env.stage, cpu: [level, level], seed, ids: [fa.id, fb.id], stageId: env.stage.id });
  P.sim.setOption(m, 'counterHitAll', 1);
  const start = new Int32Array(P.sim.snapshotSize(m));
  P.sim.save(m, start);

  const realCpu = [mode.cpus[0], mode.cpus[1]];

  const vA = P.sim.createView(), vB = P.sim.createView();
  P.sim.fillView(m, vA); P.sim.fillView(m, vB);
  const V = { prev: vA, now: vB };
  const IN = new Int32Array(2);
  const NONE = new Int32Array(2);
  const ev = createEventBuffer(64 * 2);

  // director: meter windows and the super fallback
  const sup = [superInput(fa.json), superInput(fb.json)];
  const seqLen = [0, 0];
  const SEQ = [new Int32Array(32), new Int32Array(32)];   // digit per frame (0 = none), button frames marked by the high bit
  for (let p = 0; p < 2; p++) {
    const s = sup[p];
    if (!s) continue;
    let k = 0;
    for (let i = 0; i < s.digits.length && k < 30; i++) {
      const last = i === s.digits.length - 1;
      SEQ[p][k++] = s.digits[i] | (last ? 256 : 0);
      SEQ[p][k++] = s.digits[i] | (last ? 256 : 0);
    }
    seqLen[p] = k;
  }
  const W = new Int32Array(4);   // window starts/ends in sim frames: [p0 start, p0 end, p1 start, p1 end]
  W[0] = Math.round(total * 0.24); W[1] = Math.round(total * 0.35);
  W[2] = Math.round(total * 0.64); W[3] = Math.round(total * 0.75);
  const DIR = new Int32Array(8);  // 0,1 seq pos (-1 idle); 2,3 super done in window; 4,5 retry cooldown; 6 meter on; 7 rollbacks
  DIR[0] = -1; DIR[1] = -1;

  // counters
  const SEEN = new Int32Array(8);   // 0 supers, 1 hits, 2 KOs, 3 wall splats, 4 wall/floor breaks, 5 stage changes, 6 injected supers, 7 rounds started
  const TM = [];
  for (let i = 0; i < T_SLOTS; i++) TM.push(new Float32Array(frames));
  const CN = [];
  for (let i = 0; i < C_SLOTS; i++) CN.push(new Int32Array(frames));
  const SC = new Float32Array(frames);   // resolution scale per frame
  const CLK = new Float64Array(4);       // 0 last rAF time (-1 none), 1 start of measurement, 2 end
  CLK[0] = -1;
  const ST = new Int32Array(4);          // 0 frame index (rendered), 1 matchEnd frames, 2 done, 3 sim frame at end
  const countDraws = env.countDraws || null;
  let endHash = 0;

  function inWindow(p, f) { return f >= W[p * 2] && f < W[p * 2 + 1]; }

  function direct(f, view) {
    // meter windows: full meter for both while either window is open
    const on = inWindow(0, f) || inWindow(1, f) ? 1 : 0;
    if (on !== DIR[6]) { DIR[6] = on; P.sim.setOption(m, 'infiniteMeter', on); }
    for (let p = 0; p < 2; p++) {
      if (f === W[p * 2]) { DIR[2 + p] = 0; DIR[p] = -1; DIR[4 + p] = 0; }
      if (!inWindow(p, f) || DIR[2 + p] || seqLen[p] === 0) continue;
      const pos = DIR[p];
      if (pos >= 0) {
        // entering the motion: this player's bits are ours for seqLen frames
        const code = SEQ[p][pos];
        IN[p] = dirBits(code & 255, view.p[p].facing) | ((code & 256) ? sup[p].buttons : 0);
        DIR[p] = pos + 1 >= seqLen[p] ? -1 : pos + 1;
        if (DIR[p] < 0) { DIR[4 + p] = 24; SEEN[6]++; }
        continue;
      }
      if (DIR[4 + p] > 0) { DIR[4 + p]--; continue; }
      // the computer had its chance: in the last 150 frames of the window, enter the super when free
      if (f < W[p * 2 + 1] - 150) continue;
      const q = view.p[p];
      if (view.phase === 'fight' && view.hitstop === 0 && q.move === '' && q.hitstun === 0 && q.blockstun === 0 && !q.airborne && !q.knockdown) {
        DIR[p] = 0;
        const code = SEQ[p][0];
        IN[p] = dirBits(code & 255, q.facing);
        DIR[p] = 1;
      }
    }
  }

  function scanEvents(e, f) {
    const n = e.count, d = e.data;
    for (let k = 0; k < n; k++) {
      const t = d[k * 8];
      if (t === SUPER_FLASH) {
        SEEN[0]++;
        const p = d[k * 8 + 2];
        if ((p === 0 || p === 1) && inWindow(p, f)) { DIR[2 + p] = 1; DIR[p] = -1; }
      } else if (t === HIT) SEEN[1]++;
      else if (t === KO) SEEN[2]++;
      else if (t === WALL_SPLAT) SEEN[3]++;
      else if (t === WALL_BREAK || t === FLOOR_BREAK) SEEN[4]++;
      else if (t === STAGE_TRANSITION) SEEN[5]++;
      else if (t === ROUND_START) SEEN[7]++;
    }
  }

  // One rendered frame: exactly one sim step, then audio, render, HUD (the order of main.js's loop).
  // tRaf: the rAF timestamp (ms). Returns false once the run is over.
  function frame(tRaf) {
    if (ST[2]) return false;
    // 7 clock reads a frame: in Chrome each performance.now() result is a 16-byte number object, so the
    // bench itself makes about 110 bytes a frame of garbage (a young-generation sweep every few minutes)
    const t0 = now();
    const fi = ST[0];
    const f = fi;   // director time = rendered frames (a rollback restarts the sim, not the director)
    ev.clear();
    // ---- computer players (versus mode's input path: both think())
    mode.inputs(NONE, V.now, m.events, IN);
    const tI = now();
    // ---- sim
    direct(f, V.now);
    P.sim.step(m, IN[0] & SIM_MASK, IN[1] & SIM_MASK);
    const tmp = V.prev; V.prev = V.now; V.now = tmp;
    P.sim.fillView(m, V.now);
    ev.append(m.events);
    mode.afterStep(V.now, m.events);
    scanEvents(m.events, f);
    if (V.now.phase === 'matchEnd') {
      if (++ST[1] > 150) {
        P.sim.restore(m, start);
        for (let i = 0; i < 2; i++) if (realCpu[i]) realCpu[i].reset();
        mode.matchEndAt = -1; ST[1] = 0; DIR[7]++;
        DIR[6] = -1;   // re-apply the meter option on the next frame
        P.sim.fillView(m, V.prev); P.sim.fillView(m, V.now);
      }
    } else ST[1] = 0;
    const tS1 = now();
    // ---- audio events
    if (A) A.events(m.events);
    const tA1 = now();
    // ---- render
    if (countDraws) { countDraws[0] = 0; countDraws[1] = 0; }
    if (R) R.frame(V.prev, V.now, 1, ev);
    const tR1 = now();
    // ---- HUD
    if (U) U.hud(V.now, ev);
    const tH1 = now();
    if (A && A.update) A.update(V.now);
    const tA2 = now();
    // ---- record
    if (fi >= pre) {
      const i = fi - pre;
      if (i === 0) CLK[1] = tRaf;
      TM[T_FRAME][i] = CLK[0] < 0 ? 16.667 : tRaf - CLK[0];
      TM[T_AI][i] = tI - t0;
      TM[T_SIM][i] = tS1 - tI;
      TM[T_AUDIO][i] = (tA1 - tS1) + (tA2 - tH1);
      TM[T_RENDER][i] = tR1 - tA1;
      TM[T_HUD][i] = tH1 - tR1;
      const st = R && R.stats;
      TM[T_GPU][i] = st && st.gpuMs >= 0 ? st.gpuMs : -1;
      if (countDraws) { CN[C_DRAWS][i] = countDraws[0]; CN[C_TRIS][i] = countDraws[1]; }
      else if (st) { CN[C_DRAWS][i] = st.drawCalls | 0; CN[C_TRIS][i] = st.triangles | 0; }
      CN[C_PIXELS][i] = st ? st.pixels | 0 : 0;
      SC[i] = st ? st.scale : 1;
      const ph = V.now.phase;
      CN[C_PHASE][i] = ph === 'super' ? 1 : (ph === 'ko' || ph === 'roundEnd' || ph === 'matchEnd') ? 2 : ph === 'intro' ? 3 : 0;
      TM[T_SCRIPT][i] = tA2 - t0;
      TM[T_OTHER][i] = 0;   // bench bookkeeping is the few lines between the clock reads above (not timed separately)
    }
    CLK[0] = tRaf;
    ST[0] = fi + 1;
    if (ST[0] >= total) {
      ST[2] = 1; CLK[2] = tRaf;
      endHash = P.sim.hash(m);
      return false;
    }
    return true;
  }

  return {
    m, mode, frame, frames, pre, total, level, seed, windows: W, seen: SEEN, timings: TM, counts: CN, scale: SC, clock: CLK,
    get done() { return ST[2] === 1; },
    get rendered() { return ST[0]; },
    get hash() { return endHash; },
    get rollbacks() { return DIR[7]; },
    get views() { return V; },
    superMoves: sup,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Summary (after the run; allocates freely).
function sorted(a, n) { const s = Array.from(a.subarray(0, n)); s.sort((x, y) => x - y); return s; }
function pct(s, p) { if (!s.length) return -1; return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]; }
function avg(a, n) { let t = 0; for (let i = 0; i < n; i++) t += a[i]; return n ? t / n : 0; }

export function benchSummary(run) {
  const n = run.done ? run.frames : Math.max(0, run.rendered - run.pre);
  const TM = run.timings, CN = run.counts;
  const slot = (k) => { const s = sorted(TM[k], n); return { avg: avg(TM[k], n), p50: pct(s, 0.5), p99: pct(s, 0.99), max: s.length ? s[s.length - 1] : 0 }; };
  const fr = sorted(TM[T_FRAME], n);
  const worstN = Math.max(1, Math.floor(n / 100));
  let worstSum = 0; for (let i = 0; i < worstN; i++) worstSum += fr[fr.length - 1 - i] || 0;
  const wall = run.clock[2] > 0 ? run.clock[2] - run.clock[1] : 0;
  let gpuN = 0; const gpu = [];
  for (let i = 0; i < n; i++) if (TM[T_GPU][i] >= 0) { gpu.push(TM[T_GPU][i]); gpuN++; }
  gpu.sort((x, y) => x - y);
  let superN = 0, superWorst = 0, over20 = 0, over33 = 0, over25 = 0;
  for (let i = 0; i < n; i++) {
    const t = TM[T_FRAME][i];
    if (t > 20) over20++; if (t > 25) over25++; if (t > 33.4) over33++;
    if (CN[C_PHASE][i] === 1) { superN++; if (t > superWorst) superWorst = t; }
  }
  const dr = sorted(CN[C_DRAWS], n), tr = sorted(CN[C_TRIS], n), px = sorted(CN[C_PIXELS], n), sc = sorted(run.scale, n);
  return {
    frames: n, wallMs: wall,
    fpsAvg: wall > 0 ? (1000 * (n - 1)) / wall : (fr.length ? 1000 / avg(TM[T_FRAME], n) : 0),
    fps1Low: worstSum > 0 ? 1000 / (worstSum / worstN) : 0,
    frameP50: pct(fr, 0.5), frameP99: pct(fr, 0.99), frameWorst: fr.length ? fr[fr.length - 1] : 0,
    over20, over25, over33, superFrames: superN, superWorst,
    script: slot(T_SCRIPT), ai: slot(T_AI), sim: slot(T_SIM), audio: slot(T_AUDIO), render: slot(T_RENDER), hud: slot(T_HUD), other: slot(T_OTHER),
    gpu: gpuN ? { n: gpuN, avg: gpu.reduce((a, b) => a + b, 0) / gpuN, p50: pct(gpu, 0.5), p99: pct(gpu, 0.99), max: gpu[gpu.length - 1] } : null,
    draws: { avg: avg(CN[C_DRAWS], n), max: dr.length ? dr[dr.length - 1] : 0 },
    tris: { avg: avg(CN[C_TRIS], n), max: tr.length ? tr[tr.length - 1] : 0 },
    pixels: { avg: avg(CN[C_PIXELS], n), min: px[0] || 0, max: px[px.length - 1] || 0, end: n ? CN[C_PIXELS][n - 1] : 0 },
    scale: { min: sc[0] || 0, avg: avg(run.scale, n), max: sc[sc.length - 1] || 0, end: n ? run.scale[n - 1] : 0 },
    seen: { supers: run.seen[0], hits: run.seen[1], kos: run.seen[2], wallSplats: run.seen[3], breaks: run.seen[4], stageChanges: run.seen[5], injected: run.seen[6], rounds: run.seen[7], rollbacks: run.rollbacks },
    hash: run.hash,
  };
}

const f1 = (v) => (v >= 0 ? v.toFixed(1) : 'n/a');
const f2 = (v) => (v >= 0 ? v.toFixed(2) : 'n/a');
const k1 = (v) => (v / 1000).toFixed(1) + 'k';
const pf = (ok) => (ok ? 'PASS' : 'OVER');

// The text the founder pastes back. meta: { build, when, userAgent, platform, gpuName, dpr, cssW, cssH, canvasW,
//   canvasH, internalW, internalH, p1, p2, stage, timerQuery, probe:{...}|null, heap:{...}|null, longFrames:{...}|null,
//   gpuMem:{...}|null, dyn:{drops, climbs}|null, cores, deviceMemory, warmFrames, errors:[] }
export function benchReport(run, s, meta) {
  const M = meta || {};
  const sw = isSoftwareRenderer(M.gpuName);
  const L = [];
  L.push('League of Justice benchmark v' + BENCH_VERSION + (M.build ? ' (build ' + M.build + ')' : ''));
  if (M.when) L.push('When: ' + M.when);
  L.push('Browser: ' + parseBrowser(M.userAgent) + (M.platform ? ' on ' + M.platform : '') + (M.cores ? ', ' + M.cores + ' cores' : '') + (M.deviceMemory ? ', ' + M.deviceMemory + ' GB' : ''));
  L.push('GPU: ' + (M.gpuName || 'hidden by the browser'));
  if (sw === true) L.push('SOFTWARE RENDERER: this machine has no graphics chip in use. These frame rates are NOT real.');
  L.push('Screen: device pixel ratio ' + (M.dpr || '?') + ', window ' + (M.cssW || '?') + 'x' + (M.cssH || '?') + ', canvas ' + (M.canvasW || '?') + 'x' + (M.canvasH || '?') +
    (M.internalW ? ', drawn at ' + M.internalW + 'x' + M.internalH + ' (' + ((M.internalW * M.internalH) / 1e6).toFixed(2) + ' MP)' : ''));
  L.push('Fight: ' + (M.p1 || '?') + ' vs ' + (M.p2 || '?') + ' on ' + (M.stage || '?') + ', computer level ' + run.level + ' vs ' + run.level + ', seed ' + run.seed +
    ', ' + s.frames + ' frames measured after ' + run.pre + (M.warmFrames ? ', warm-up ' + M.warmFrames + ' frames' : ''));
  if (M.models != null) L.push('Skinned fighter models drawn: ' + M.models + ' of 2' + (M.models < 2 ? ' (the rest are stand-in puppets: lighter than the real game)' : ''));
  L.push('Fight hash: ' + (s.hash >>> 0).toString(16).padStart(8, '0') + ' (same build and same hash = the same fight was drawn)');
  const se = s.seen;
  L.push('In the fight: ' + se.supers + ' supers (' + se.injected + ' entered by the bench), ' + se.hits + ' hits, ' + se.kos + ' KOs, ' + se.rounds + ' round starts, ' +
    se.wallSplats + ' wall splats, ' + se.breaks + ' wall or floor breaks, ' + se.stageChanges + ' stage changes' + (se.rollbacks ? ', ' + se.rollbacks + ' match restarts' : ''));
  L.push('FPS: average ' + f1(s.fpsAvg) + ', 1% low ' + f1(s.fps1Low) + ' (average of the slowest 1% of frames), worst frame ' + f1(s.frameWorst) + ' ms, median frame ' + f2(s.frameP50) + ' ms');
  L.push('Long frames: ' + s.over20 + ' over 20 ms, ' + s.over25 + ' over 25 ms, ' + s.over33 + ' over 33 ms; in supers: ' + s.superFrames + ' frames, worst ' + f1(s.superWorst) + ' ms');
  L.push('Script ms per frame: average ' + f2(s.script.avg) + ', median ' + f2(s.script.p50) + ', 99th ' + f2(s.script.p99) + ', worst ' + f2(s.script.max) + '  (budget 4)');
  const row = (name, x) => '  ' + name + ' ' + f2(x.avg) + ' / ' + f2(x.p99) + ' / ' + f2(x.max);
  L.push('By part (average / 99th / worst ms):');
  L.push(row('render (CPU side)', s.render) + '   ' + row('computer players', s.ai).trim());
  L.push(row('sim', s.sim) + '   ' + row('hud', s.hud).trim() + '   ' + row('audio', s.audio).trim());
  if (s.gpu) L.push('GPU ms (timer query): average ' + f2(s.gpu.avg) + ', median ' + f2(s.gpu.p50) + ', 99th ' + f2(s.gpu.p99) + ', worst ' + f2(s.gpu.max) + ' over ' + s.gpu.n + ' frames  (budget 10)');
  else L.push('GPU ms (timer query): not available (' + (M.timerQuery ? 'no results came back' : 'this browser has no GPU timer') + ')');
  if (M.probe) L.push('GPU sync probe (' + M.probe.frames + ' frames drawn then read back; a rough upper bound of GPU time): frame + wait median ' + f2(M.probe.totalP50) +
    ' ms, render CPU ' + f2(M.probe.cpuP50) + ' ms, readback alone ' + f2(M.probe.idleP50) + ' ms -> GPU about ' + f2(M.probe.gpuEst) + ' ms');
  L.push('Draw calls: average ' + s.draws.avg.toFixed(0) + ', worst ' + s.draws.max + '  (budget 90)' + (M.counted ? ' [counted at the WebGL context]' : ' [renderer count]'));
  L.push('Triangles per frame (shadow pass included): average ' + k1(s.tris.avg) + ', worst ' + k1(s.tris.max));
  L.push('Resolution scale (dynamic): start of run ' + f2(run.scale[0]) + ', lowest ' + f2(s.scale.min) + ', average ' + f2(s.scale.avg) + ', highest ' + f2(s.scale.max) + ', end ' + f2(s.scale.end) +
    '; pixels average ' + (s.pixels.avg / 1e6).toFixed(2) + ' MP, end ' + (s.pixels.end / 1e6).toFixed(2) + ' MP' + (M.dyn ? '; drops ' + M.dyn.drops + ', climbs ' + M.dyn.climbs : ''));
  if (M.heap) L.push('JS heap: ' + M.heap.startMB.toFixed(1) + ' MB at start, ' + M.heap.endMB.toFixed(1) + ' MB at end, ' + M.heap.drops + ' drops seen (a drop = a garbage collection)' + (M.heap.precise ? '' : ' [coarse numbers: Chrome updates them rarely]'));
  else L.push('JS heap: not visible in this browser');
  if (M.longFrames) L.push('Browser long-frame reports: ' + M.longFrames.n + (M.longFrames.n ? ', longest ' + f1(M.longFrames.max) + ' ms' : '') + ' (' + M.longFrames.kind + ')');
  if (M.gpuMem) L.push('GPU memory estimate: ' + M.gpuMem.totalMB.toFixed(0) + ' MB (render targets ' + M.gpuMem.targetsMB.toFixed(0) + ', textures ' + M.gpuMem.texMB.toFixed(0) + ', buffers ' + M.gpuMem.bufMB.toFixed(0) + ')  (budget 250)' +
    (M.gpuMem.duringRun ? '; ' + M.gpuMem.duringRun + ' buffer or texture uploads during the run (should be 0)' : ''));
  const gpuOk = s.gpu ? s.gpu.avg <= 10 : null;
  L.push('Budgets: fps ' + (s.fps1Low >= 55 && s.fpsAvg >= 59 ? 'PASS' : 'UNDER') + ', script ' + pf(s.script.avg <= 4 && s.script.p99 <= 6) + ', GPU ' + (gpuOk === null ? 'unknown' : pf(gpuOk)) +
    ', draw calls ' + pf(s.draws.max <= 90) + (M.gpuMem ? ', GPU memory ' + pf(M.gpuMem.totalMB <= 250) : ''));
  if (M.errors && M.errors.length) L.push('Errors: ' + M.errors.slice(0, 4).join(' | '));
  return L.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Browser. Two ways in:
//   1. index.html?mode=bench: main.js calls startBench before its own loop starts (URL options apply).
//   2. In place (Settings -> Speed test, main.js ctx.speedTest(), e.g. inside a hosted page where the query string may
//      not reach the page): startBench(game, { ...host, inPlace: true, onAgain, onExit }) from a click handler.
// host: { getFighter, getStage, canvas, build, stages (Set of loadable stage ids), hideBoot?, progress?, report?, Q?,
//   inPlace?    true when started from the game (no page reloads: Run again -> onAgain(), Back -> onExit(out)),
//   options?    overrides the URL: { p1, p2, stage, level, seed, frames, pre, auto, warm, probe, count },
//   takeLoop()? called before the bench draws (the caller may instead stop its loop itself before calling, as main.js does),
//   onAgain()?  "Run again" when in place (default: startBench again with the same host),
//   onExit(out)? "Back to the game" when in place (default without inPlace: reload the page without the query) }
// Returns a promise of { done, text, summary, meta, error }; out.text is the report (also window.__loj.bench).
// Copy works from the player's click on the card (clipboard API, else select + copy, else selected for Cmd+C).
export function benchOptions(Q, stages, over) {
  const get = (k) => (over && over[k] != null ? String(over[k]) : Q ? Q.get(k) : null);
  const num = (k, d) => { const v = get(k); return v != null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : d; };
  const flag = (k, d) => { const v = get(k); return v == null ? d : v === '1' || v === 'true'; };
  const st = stages || new Set([BENCH_DEFAULTS.stage]);
  return {
    p1: get('p1') || BENCH_DEFAULTS.p1, p2: get('p2') || BENCH_DEFAULTS.p2,
    stage: get('stage') || (st.has(BENCH_DEFAULTS.stage) ? BENCH_DEFAULTS.stage : [...st][0]),
    level: num('level', BENCH_DEFAULTS.level) | 0, seed: num('seed', BENCH_DEFAULTS.seed) | 0,
    frames: num('frames', BENCH_DEFAULTS.frames) | 0, pre: num('pre', BENCH_DEFAULTS.pre) | 0,
    auto: flag('auto', false), warm: flag('warm', true), probe: flag('probe', true), count: flag('count', true),
  };
}

export async function startBench(game, host) {
  const inPlace = !!(host.inPlace || host.options || host.takeLoop);
  const Q = host.Q || (inPlace ? null : new URLSearchParams(location.search));
  const stages = host.stages || new Set(['tidal_lock']);
  const opt = benchOptions(Q, stages, host.options);
  if (typeof host.takeLoop === 'function') host.takeLoop();
  const R = game.renderer, canvas = host.canvas || document.getElementById('gl');
  const errors = [];
  const out = { done: false, text: '', summary: null, error: null, phase: 'loading', opt };
  if (window.__loj) window.__loj.bench = out;
  window.addEventListener('error', (e) => errors.push(String((e.error && e.error.message) || e.message)));
  const card = makeCard();
  const say = (t) => { card.line.textContent = t; if (host.progress) host.progress(t, null); };

  try {
    say('Loading the benchmark fight');
    const gl = canvas.getContext('webgl2');
    const mem = gl ? (gl.__benchWrap || (gl.__benchWrap = wrapGL(gl))) : null;   // before R.load: counts textures and buffers (once per context)
    const [fa, fb, st] = await Promise.all([host.getFighter(opt.p1), host.getFighter(opt.p2), host.getStage(opt.stage)]);
    opt.stage = st.id;
    if (R.load) await R.load({ fighters: [fa.json, fb.json], stage: st.json });
    if (R.loadDone) { say('Loading the fighters'); await R.loadDone(); }   // models stream after the stage: measure with them in
    if (game.audio.setFighters) game.audio.setFighters([fa.json.id, fb.json.id]);
    if (game.audio.setStage) game.audio.setStage(st.json);
    if (host.hideBoot) host.hideBoot();
    game.ui.show('fight', { mode: 'versus', names: [fa.json.name, fb.json.name], ids: [fa.id, fb.id], cpu: [opt.level, opt.level], stage: st.id });

    if (!opt.auto) {
      out.phase = 'waiting';
      await card.ask('A fixed ' + Math.round(opt.frames / 60) + '-second computer fight (' + fa.json.name + ' vs ' + fb.json.name + '), drawn by the real game. ' +
        'Keep this tab in front, plug in power if you can, and do not touch anything until the results show.', 'Start');
    }
    game.audio.resume();
    game.audio.music((st.json && st.json.music) || st.id);

    let warmFrames = 0;
    if (opt.warm) {
      out.phase = 'warming';
      say('Warming up the engine');
      const w = createWarmup(game, () => performance.now(), (e) => errors.push('warm-up: ' + e.message));
      w.start([fa, fb], st);
      await new Promise((res) => { const poll = () => { if (w.done || !w.running) res(); else { say('Warming up the engine (' + w.frames + ' frames)'); setTimeout(poll, 100); } }; setTimeout(poll, 50); });
      warmFrames = w.frames;
    }
    card.hide();

    const run = createBenchRun({
      parts: game.parts, rules: game.rules, fighters: [fa, fb], stage: st, level: opt.level, seed: opt.seed, frames: opt.frames, pre: opt.pre,
      now: () => performance.now(), renderer: R, ui: game.ui, audio: game.audio, countDraws: opt.count && mem ? mem.draws : null,
    });
    out.run = run;
    if (mem) mem.live[0] = 1;

    // browser long-frame reports (Chrome: long-animation-frame or longtask); the callback runs only when one happens
    const LF = new Float64Array(2);
    let lfKind = '';
    try {
      const types = (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes) || [];
      lfKind = types.indexOf('long-animation-frame') >= 0 ? 'long-animation-frame' : types.indexOf('longtask') >= 0 ? 'longtask' : '';
      if (lfKind) {
        const po = new PerformanceObserver((list) => { if (!run.done && run.rendered > run.pre) for (const e of list.getEntries()) { LF[0]++; if (e.duration > LF[1]) LF[1] = e.duration; } });
        po.observe({ type: lfKind });
        out.po = po;
      }
    } catch (e) { lfKind = ''; }
    const heap0 = heapNow();
    const HEAP = new Float64Array(3);   // last sample, drops, precise-looking (changed at all)
    HEAP[0] = heap0;

    out.phase = 'running';
    await new Promise((resolve) => {
      function tick(t) {
        let more = true;
        try { more = run.frame(t); } catch (e) { errors.push('frame ' + run.rendered + ': ' + e.message); console.error('[bench]', e); more = false; }
        const r = run.rendered;
        if (heap0 > 0 && (r % 300) === 0) { const h = heapNow(); if (h < HEAP[0]) HEAP[1]++; if (h !== HEAP[0]) HEAP[2] = 1; HEAP[0] = h; }
        if (more) requestAnimationFrame(tick); else resolve();
      }
      requestAnimationFrame(tick);
    });
    if (mem) mem.live[0] = 0;
    const heap1 = heapNow();

    // GPU sync probe: draw the last picture again and read one pixel back, so the wait includes the GPU work
    let probe = null;
    if (opt.probe && gl && !errors.length) {
      out.phase = 'probing';
      probe = await gpuProbe(gl, R, run, 60);
    }

    const s = benchSummary(run);
    const D = R.debug && R.debug.D;
    const st2 = R.stats || {};
    const meta = {
      build: host.build, when: new Date().toISOString(), userAgent: navigator.userAgent,
      platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform,
      gpuName: st2.gpuName, dpr: window.devicePixelRatio, cssW: window.innerWidth, cssH: window.innerHeight,
      canvasW: canvas.width, canvasH: canvas.height, internalW: st2.internalW, internalH: st2.internalH,
      p1: fa.id, p2: fb.id, stage: st.id, models: st2.models | 0, timerQuery: !!st2.timerQuery, probe, counted: !!(opt.count && mem),
      heap: heap0 > 0 ? { startMB: heap0 / 1048576, endMB: heap1 / 1048576, drops: HEAP[1] + (heap1 < HEAP[0] ? 1 : 0), precise: HEAP[2] === 1 } : null,
      longFrames: lfKind ? { n: LF[0], max: LF[1], kind: lfKind } : null,
      gpuMem: mem ? mem.summary(st2.targetMB || 0) : null,
      dyn: D ? { drops: D.drops | 0, climbs: D.climbs | 0 } : null,
      cores: navigator.hardwareConcurrency, deviceMemory: navigator.deviceMemory, warmFrames, errors,
    };
    const text = benchReport(run, s, meta);
    out.summary = s; out.meta = meta; out.text = text; out.done = true; out.phase = 'done';
    if (out.po) out.po.disconnect();
    game.audio.music(null);
    card.results(text, s, meta, host, game);
    console.log('[bench]\n' + text);
  } catch (e) {
    console.error('[bench]', e);
    out.error = String((e && e.message) || e); out.phase = 'error';
    if (host.report) host.report(e, 'benchmark');
    card.results('The benchmark could not run: ' + out.error, null, null, host, game);
  }
  return out;
}

function heapNow() { const m = typeof performance !== 'undefined' && performance.memory; return m ? m.usedJSHeapSize : 0; }

// Draws the final view again N times with a 1-pixel readback after each, one per rAF.
async function gpuProbe(gl, R, run, n) {
  const px = new Uint8Array(4);
  const total = [], cpu = [], idle = [];
  const V = run.views;
  const empty = { count: 0, data: new Int32Array(8) };
  for (let i = 0; i < n; i++) {
    await new Promise((r) => requestAnimationFrame(r));
    const t0 = performance.now();
    R.frame(V.prev, V.now, 1, empty);
    const t1 = performance.now();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t2 = performance.now();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const t3 = performance.now();
    if (i >= 5) { total.push(t2 - t0); cpu.push(t1 - t0); idle.push(t3 - t2); }
  }
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : -1; };
  const totalP50 = med(total), cpuP50 = med(cpu), idleP50 = med(idle);
  return { frames: total.length, totalP50, cpuP50, idleP50, gpuEst: Math.max(0, totalP50 - cpuP50 - idleP50) };
}

// Wraps the context's draw calls (count + triangles) and resource uploads (bytes) on this context only.
function wrapGL(gl) {
  const draws = new Int32Array(2);
  const live = new Int32Array(2);   // 0 run in progress, 1 uploads during the run
  const B = new Float64Array(3);    // 0 texture bytes, 1 buffer bytes, 2 last texture level-0 bytes
  const TRI = gl.TRIANGLES, STRIP = gl.TRIANGLE_STRIP;
  const tris = (mode, count) => (mode === TRI ? (count / 3) | 0 : mode === STRIP ? (count > 2 ? count - 2 : 0) : 0);
  const de = gl.drawElements, da = gl.drawArrays, dei = gl.drawElementsInstanced, dai = gl.drawArraysInstanced, dre = gl.drawRangeElements;
  gl.drawElements = function (mo, c, t, o) { draws[0]++; draws[1] += tris(mo, c); return de.call(gl, mo, c, t, o); };
  gl.drawArrays = function (mo, f, c) { draws[0]++; draws[1] += tris(mo, c); return da.call(gl, mo, f, c); };
  gl.drawElementsInstanced = function (mo, c, t, o, n) { draws[0]++; draws[1] += tris(mo, c) * n; return dei.call(gl, mo, c, t, o, n); };
  gl.drawArraysInstanced = function (mo, f, c, n) { draws[0]++; draws[1] += tris(mo, c) * n; return dai.call(gl, mo, f, c, n); };
  if (dre) gl.drawRangeElements = function (mo, s, e, c, t, o) { draws[0]++; draws[1] += tris(mo, c); return dre.call(gl, mo, s, e, c, t, o); };
  const bpp = (fmt) => (fmt === gl.RGBA16F ? 8 : fmt === gl.RGBA32F ? 16 : fmt === gl.R8 ? 1 : fmt === gl.RG8 ? 2 : fmt === gl.DEPTH_COMPONENT16 ? 2 : 4);
  const ti = gl.texImage2D, ts = gl.texStorage2D, gm = gl.generateMipmap, bd = gl.bufferData;
  gl.texImage2D = function (...a) {
    let bytes = 0;
    if (a.length >= 9) bytes = (a[3] * a[4]) * bpp(a[2]);
    else { const src = a[5]; if (src && src.width) bytes = (src.width * src.height) * 4; }
    if (a[1] === 0) B[2] = bytes;
    B[0] += bytes; if (live[0]) live[1]++;
    return ti.apply(gl, a);
  };
  if (ts) gl.texStorage2D = function (t, levels, fmt, w, h) { const b = w * h * bpp(fmt) * (levels > 1 ? 4 / 3 : 1); B[0] += b; if (live[0]) live[1]++; return ts.call(gl, t, levels, fmt, w, h); };
  gl.generateMipmap = function (t) { B[0] += B[2] / 3; return gm.call(gl, t); };
  gl.bufferData = function (t, d, u, ...r) { B[1] += typeof d === 'number' ? d : (d && d.byteLength) || 0; if (live[0]) live[1]++; return bd.call(gl, t, d, u, ...r); };
  return {
    draws, live,
    summary(targetsMB) {
      const texMB = B[0] / 1048576, bufMB = B[1] / 1048576;
      return { texMB, bufMB, targetsMB, totalMB: texMB + bufMB + targetsMB, duringRun: live[1] };
    },
  };
}

// The bench's own little card (its own DOM, styled inline: it does not depend on the UI desk's screens).
function makeCard() {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:9999;pointer-events:none;font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#eef';
  const box = document.createElement('div');
  box.style.cssText = 'pointer-events:auto;max-width:min(920px,94vw);max-height:90vh;overflow:auto;background:rgba(10,12,20,0.94);border:1px solid #3a4060;border-radius:12px;padding:20px 24px;box-shadow:0 10px 40px rgba(0,0,0,.5)';
  const title = document.createElement('div');
  title.textContent = 'Benchmark';
  title.style.cssText = 'font-size:20px;font-weight:700;margin-bottom:8px';
  const line = document.createElement('div');
  const verdict = document.createElement('div');
  verdict.style.cssText = 'margin:10px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px';
  const pre = document.createElement('pre');
  pre.style.cssText = 'display:none;white-space:pre-wrap;font:12px/1.4 ui-monospace,Menlo,Consolas,monospace;background:#05060a;border:1px solid #23283a;border-radius:8px;padding:10px;margin:10px 0;user-select:text';
  const buttons = document.createElement('div');
  buttons.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;margin-top:8px';
  box.append(title, line, verdict, pre, buttons);
  wrap.appendChild(box);
  document.body.appendChild(wrap);
  const button = (label, onClick) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'font:600 14px system-ui,sans-serif;padding:8px 16px;border-radius:8px;border:1px solid #5a6390;background:#1d2340;color:#fff;cursor:pointer';
    b.addEventListener('click', onClick);
    buttons.appendChild(b);
    return b;
  };
  const tile = (label, value, ok) => {
    const t = document.createElement('div');
    t.style.cssText = 'background:#121626;border-radius:8px;padding:8px 10px;border-left:4px solid ' + (ok === true ? '#3fbf6f' : ok === false ? '#e0564f' : '#7a7f99');
    const a = document.createElement('div'); a.textContent = label; a.style.cssText = 'font-size:12px;opacity:.75';
    const b = document.createElement('div'); b.textContent = value; b.style.cssText = 'font-size:18px;font-weight:700';
    t.append(a, b);
    verdict.appendChild(t);
  };
  return {
    line,
    ask(text, label) {
      line.textContent = text;
      return new Promise((res) => { const b = button(label, () => { b.remove(); res(); }); b.focus(); });
    },
    hide() { wrap.style.display = 'none'; },
    results(text, s, meta, host, game) {
      wrap.style.display = 'flex';
      buttons.textContent = '';
      verdict.textContent = '';
      title.textContent = 'Benchmark results';
      const soft = meta && isSoftwareRenderer(meta.gpuName) === true;
      line.textContent = soft
        ? 'This machine draws without a graphics chip (software renderer): these frame rates are not real.'
        : 'Press Copy and paste the text back to the studio.';
      line.style.color = soft ? '#ff9a8a' : '';
      if (s) {
        tile('Average fps', s.fpsAvg.toFixed(1), s.fpsAvg >= 59);
        tile('1% low fps', s.fps1Low.toFixed(1), s.fps1Low >= 55);
        tile('Script ms (avg / 99th)', s.script.avg.toFixed(2) + ' / ' + s.script.p99.toFixed(2), s.script.avg <= 4);
        tile('GPU ms', s.gpu ? s.gpu.avg.toFixed(2) : (meta && meta.probe ? '~' + meta.probe.gpuEst.toFixed(1) : 'n/a'), s.gpu ? s.gpu.avg <= 10 : null);
        tile('Draw calls (worst)', String(s.draws.max), s.draws.max <= 90);
        tile('Resolution scale', s.scale.end.toFixed(2), null);
      }
      pre.textContent = text;
      pre.style.display = 'block';
      const copy = button('Copy results', () => {
        const done = () => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy results'; }, 1600); };
        const fallback = () => {
          const r = document.createRange(); r.selectNodeContents(pre);
          const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
          let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          if (ok) done(); else copy.textContent = 'Text selected: press Cmd+C';
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
        else fallback();
      });
      const inPlace = !!(host && (host.inPlace || host.options || host.takeLoop || host.onExit));
      button('Run again', () => {
        wrap.remove();
        if (!inPlace) location.reload();
        else if (typeof host.onAgain === 'function') host.onAgain();
        else startBench(game, host);
      });
      button('Back to the game', () => {
        wrap.remove();
        const res = window.__loj && window.__loj.bench;
        if (inPlace && typeof host.onExit === 'function') host.onExit(res);
        else if (inPlace && typeof host.giveBack === 'function') host.giveBack(res);
        else { const u = new URL(location.href); u.search = ''; location.href = u.href; }
      });
    },
  };
}
