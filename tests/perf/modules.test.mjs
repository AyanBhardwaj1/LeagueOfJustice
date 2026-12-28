// Per-module script time and garbage per frame, in Node (owner: perf).
//   node --expose-gc tests/perf/modules.test.mjs            judged run (about 30 s)
//   node --expose-gc tests/perf/modules.test.mjs --report   also print the hottest functions and every allocation site
//   options: --warm 6000 --frames 3000 --p1 meridian --p2 meridian --stage tidal_lock
//
// The bench fight (src/modes/bench.js) runs with the REAL renderer on a do-nothing WebGL2 context (mockgl.mjs),
// the real audio module on a mock AudioContext, the real sim, view and computer players. Not in Node: the HUD (DOM;
// measured in Chromium by the bench page) and the cost of the GL calls inside a browser (counted here instead).
// Three measurements over the same frames:
//   1. time per part from the bench's own clock (sim, computer players, audio, renderer CPU side)
//   2. V8's CPU sampling profiler: self time per source file, grouped by owner (sim, ai, anim, chartech, render, audio)
//   3. V8's sampling heap profiler (collected objects included): bytes a frame per owner and the top sites
// Budgets are per frame on this shared, GPU-less machine (slower than an M1 for script, never for judging fps).
import { Session } from 'node:inspector/promises';
import { ROOT, createReport, args, loadParts, fighterEntry, stageEntry, readJson, imp } from './lib.mjs';
import { createMockGL, createMockCanvas, installNodeShims } from './mockgl.mjs';

const A = args({ warm: 15000, frames: 3000, p1: 'meridian', p2: 'meridian', stage: 'tidal_lock', report: false });
const R = createReport();

// Budgets (ms a frame, average over the window) and garbage (bytes a frame, steady state)
export const BUDGET = {
  ms: { sim: 0.6, ai: 0.6, render: 2.5, audio: 0.4, total: 4.0 },
  bytes: { sim: 1, ai: 1, anim: 1, chartech: 1, render: 1, audio: 1, modes: 1 },
  glCalls: 500, drawCalls: 90,
};

const OWNERS = [
  ['src/sim/traits/', 'traits'], ['src/sim/', 'sim'], ['src/data/', 'sim'], ['src/ai/', 'ai'],
  ['src/render/animator.js', 'anim'], ['src/render/poses.js', 'anim'], ['src/render/puppet.js', 'anim'],
  ['src/render/char/', 'chartech'], ['src/render/', 'render'], ['src/audio/', 'audio'], ['src/modes/', 'modes'], ['src/core/', 'core'],
  ['tests/perf/', 'mock'],
];
const ownerOf = (rel) => { for (const [p, o] of OWNERS) if (rel.startsWith(p)) return o; return 'other'; };
const relOf = (url) => (url || '').replace(/^file:\/\//, '').replace(ROOT + '/', '');

if (!global.gc) { R.fail('modules test needs --expose-gc', 'run through node tests/run.mjs or node --expose-gc'); R.done(); process.exit(); }

installNodeShims();
let env;
try { env = await setup(); } catch (e) { R.fail('setup: renderer on mock GL, audio on mock context, bench fight', e.stack || e); R.done(); process.exit(); }
try { await run(env); } catch (e) { R.fail('module profile run', e.stack || e); }
R.done();
process.exit(process.exitCode || 0);   // the audio module's music timers would keep Node alive

async function setup() {
  const { createRenderer } = await imp('src/render/renderer.js');
  const { createAudio } = await imp('src/audio/audio.js');
  const { createMockContext } = await imp('tests/audio/mock-ctx.mjs');
  const B = await imp('src/modes/bench.js');
  const parts = await loadParts();
  const rules = readJson('data/rules.json');
  const fa = fighterEntry(parts, rules, A.p1), fb = fighterEntry(parts, rules, A.p2), st = stageEntry(parts, rules, A.stage);
  const mock = createMockGL({ width: 1440, height: 900 });
  const canvas = createMockCanvas(mock, 1440, 900);
  const renderer = createRenderer(canvas, { quality: 'auto' });
  if (renderer.stats.error) throw new Error('renderer: ' + renderer.stats.error);
  await renderer.load({ fighters: [fa.json, fb.json], stage: st.json });
  if (renderer.loadDone) await renderer.loadDone();
  const ctx = createMockContext({ record: false });
  const audio = createAudio({ context: ctx, sync: true, noFetch: true, seed: 5 });
  audio.resume();
  if (audio.setFighters) audio.setFighters([fa.json.id, fb.json.id], [fa.json.name, fb.json.name]);
  if (audio.setStage) audio.setStage(st.json);
  audio.music(st.json.music || st.id);
  const total = A.warm + 2 * A.frames + 600;
  // clock: real time (the boxed numbers it makes are counted under 'modes' and reported, not judged)
  const run = B.createBenchRun({ parts, rules, fighters: [fa, fb], stage: st, level: 6, seed: 1, frames: total, pre: 0, now: () => performance.now(), renderer, audio });
  return { B, run, renderer, audio, mock, ctx, models: renderer.stats.models };
}

async function run({ B, run, renderer, audio, mock, models }) {
  R.note(`renderer on mock GL: ${models} skinned model(s) loaded${renderer.stats.error ? ', ' + renderer.stats.error : ''}; fighters ${A.p1} vs ${A.p2} on ${A.stage}`);
  let t = 0;
  const frames = (n) => { for (let i = 0; i < n; i++) { run.frame(t); t += 17; } };
  frames(A.warm);
  // ---- GL calls per frame (the renderer's CPU work inside a browser grows with these)
  mock.reset();
  const g0 = run.rendered;
  frames(600);
  const nf = run.rendered - g0;
  const snap = mock.snapshot();
  let calls = 0; for (const k in snap) calls += snap[k];
  const draws = (mock.count('drawElements') + mock.count('drawArrays') + mock.count('drawElementsInstanced') + mock.count('drawArraysInstanced')) / nf;
  const top = Object.entries(snap).slice(0, 8).map(([k, v]) => `${k} ${(v / nf).toFixed(1)}`).join(', ');
  R.check(calls / nf <= BUDGET.glCalls, `GL calls a frame ${(calls / nf).toFixed(0)} (budget ${BUDGET.glCalls}): ${top}`, 'each call costs roughly 0.2-1 us inside a browser');
  R.check(draws <= BUDGET.drawCalls, `draw calls a frame ${draws.toFixed(1)} (budget ${BUDGET.drawCalls})`);

  // ---- 1 + 2: time, from the bench clock and from the CPU profiler over the same window
  const session = new Session();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.setSamplingInterval', { interval: 200 });
  const i0 = run.rendered;
  await session.post('Profiler.start');
  frames(A.frames);
  const { profile } = await session.post('Profiler.stop');
  const i1 = run.rendered;
  const TM = run.timings;
  const avgSlot = (k) => { let s = 0; for (let i = i0; i < i1; i++) s += TM[k][i]; return s / (i1 - i0); };
  const pctSlot = (k, p) => { const a = Array.from(TM[k].subarray(i0, i1)).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
  const ms = { sim: avgSlot(B.T_SIM), ai: avgSlot(B.T_AI), audio: avgSlot(B.T_AUDIO), render: avgSlot(B.T_RENDER), total: avgSlot(B.T_SCRIPT) };
  for (const k of ['sim', 'ai', 'audio', 'render']) {
    const slot = { sim: B.T_SIM, ai: B.T_AI, audio: B.T_AUDIO, render: B.T_RENDER }[k];
    R.check(ms[k] <= BUDGET.ms[k], `${k} script time ${ms[k].toFixed(3)} ms a frame (median ${pctSlot(slot, 0.5).toFixed(3)}, 99th ${pctSlot(slot, 0.99).toFixed(3)}; budget ${BUDGET.ms[k]})`);
  }
  R.check(ms.total <= BUDGET.ms.total, `all parts together ${ms.total.toFixed(3)} ms a frame (budget ${BUDGET.ms.total}, HUD not included: measured in the browser)`);
  // self time per owner from the CPU profile
  const dt = profile.timeDeltas || [];
  const nodeById = new Map(profile.nodes.map((n) => [n.id, n]));
  const selfUs = new Map();
  for (let i = 0; i < profile.samples.length; i++) { const id = profile.samples[i]; selfUs.set(id, (selfUs.get(id) || 0) + (dt[i] || 0)); }
  const byOwner = {}, byFn = new Map();
  let totalUs = 0;
  for (const [id, us] of selfUs) {
    const n = nodeById.get(id), cf = n.callFrame;
    const rel = relOf(cf.url);
    const o = rel ? ownerOf(rel) : cf.functionName === '(garbage collector)' ? 'gc' : cf.functionName === '(program)' || cf.functionName === '(idle)' ? 'idle' : 'native';
    if (o === 'idle') continue;
    byOwner[o] = (byOwner[o] || 0) + us;
    totalUs += us;
    if (rel) { const k = `${rel}:${cf.lineNumber + 1} ${cf.functionName || '(anon)'}`; byFn.set(k, (byFn.get(k) || 0) + us); }
  }
  const nfr = i1 - i0;
  R.note('CPU profile, self time a frame by owner: ' + Object.entries(byOwner).sort((a, b) => b[1] - a[1]).map(([o, us]) => `${o} ${(us / nfr / 1000).toFixed(3)} ms`).join(', '));
  const hot = [...byFn].sort((a, b) => b[1] - a[1]).slice(0, A.report ? 25 : 8);
  R.note('hottest functions (ms a frame): ' + hot.map(([k, us]) => `${k} ${(us / nfr / 1000).toFixed(3)}`).join('; '));
  if (A.report) for (const [k, us] of hot) console.log(`    ${(us / nfr / 1000).toFixed(4)} ms  ${k}`);

  // ---- 3: garbage per owner, two windows, the lower one judged (one-time deopts land in one window)
  await session.post('HeapProfiler.enable');
  const windows = [];
  for (let w = 0; w < 2; w++) {
    global.gc();
    await session.post('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    const h0 = run.rendered;
    frames(Math.floor(A.frames / 2));
    const n = run.rendered - h0;
    const { profile: hp } = await session.post('HeapProfiler.stopSampling');
    const own = {}, sites = new Map();
    (function walk(node) {
      const rel = relOf(node.callFrame.url);
      if (node.selfSize > 0 && rel && (rel.startsWith('src/') || rel.startsWith('tests/perf/'))) {
        const o = ownerOf(rel);
        own[o] = (own[o] || 0) + node.selfSize;
        const k = `${rel}:${node.callFrame.lineNumber + 1} ${node.callFrame.functionName || '(anon)'}`;
        sites.set(k, (sites.get(k) || 0) + node.selfSize);
      }
      for (const c of node.children || []) walk(c);
    })(hp.head);
    for (const k in own) own[k] /= n;
    windows.push({ own, sites: [...sites].sort((a, b) => b[1] - a[1]), n });
  }
  session.disconnect();
  const owners = new Set([...Object.keys(windows[0].own), ...Object.keys(windows[1].own), ...Object.keys(BUDGET.bytes)]);
  for (const o of owners) {
    if (o === 'mock') continue;
    const b = Math.min(windows[0].own[o] || 0, windows[1].own[o] || 0);
    const lim = BUDGET.bytes[o] != null ? BUDGET.bytes[o] : 1;
    const w = (windows[0].own[o] || 0) <= (windows[1].own[o] || 0) ? windows[0] : windows[1];
    const mine = w.sites.filter(([k]) => ownerOf(k) === o).slice(0, 4).map(([k, v]) => `${k} ${(v / w.n).toFixed(1)} B/frame`).join('; ');
    const note = o === 'modes' ? ' (the bench clock: performance.now() results are boxed numbers)' : '';
    if (o === 'modes') { R.note(`garbage from modes ${b.toFixed(1)} bytes a frame${note}: ${mine}`); continue; }
    R.check(b <= lim, `${o}: garbage ${b.toFixed(2)} bytes a frame in steady play (budget ${lim})`, mine);
  }
  if (A.report) for (const w of windows) { console.log('    window:'); for (const [k, v] of w.sites.slice(0, 20)) console.log(`      ${(v / w.n).toFixed(1)} B/frame  ${k}`); }
  const s = B.benchSummary(run);
  R.note('fight so far: ' + JSON.stringify(s.seen));
}
