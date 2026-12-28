// Garbage and heap growth in a long headless CPU-vs-CPU run (owner: qa; sim, ai, view owners: sim, ai).
//   node --expose-gc tests/qa/alloc.test.mjs [--frames 216000] [--level 6] [--window 6000]
// Default --frames 216000 = 60 minutes of game time (brief section 11: a 60-minute run without growing memory).
//
// The loop is the real one without drawing: fillView -> cpu.think x2 -> step. At match end it rolls the
// match back to its first frame with restore() (no allocation) and keeps going.
// 1. Garbage: over a window of frames, V8's sampling heap profiler (counting objects that were
//    already collected) shows every allocation site in src/; any site in src/ fails the test.
//    Also the raw heap growth with no GC in between, and the number of GCs V8 ran.
// 2. Growth: gc() between samples across the whole run; the live heap must stay flat.
import { PerformanceObserver } from 'node:perf_hooks';
import { getHeapSpaceStatistics } from 'node:v8';
import { Session } from 'node:inspector/promises';
import { createReport, args, loadEngine, loadFighterJson, loadRules, loadStage, prepare, now, errText, ROOT } from './lib.mjs';

const A = args({ frames: 216000, level: 6, window: 6000, samples: 12 });
const R = createReport();

if (!global.gc) {
  R.fail('alloc test needs --expose-gc', 'run it through node tests/run.mjs or node --expose-gc');
  R.done();
} else {
  const engine = await loadEngine({ needAi: true });
  const fightersJson = loadFighterJson();
  if (!engine.ok || !fightersJson.length) {
    if (engine.errors.length) for (const e of engine.errors) R.fail('engine modules import', e);
    else R.skip('alloc', `not built yet: ${[...engine.missing, ...(fightersJson.length ? [] : ['data/fighters/*.json'])].join(', ')}`);
  } else {
    try { await run(engine, fightersJson); } catch (e) { R.fail('alloc run', errText(e)); }
  }
  R.done();
}

async function run(engine, fightersJson) {
  const { createMatch, step, save, restore, snapshotSize } = engine.sim;
  const { createView, fillView } = engine.view;
  const createCpu = engine.ai.createCpu || (engine.ai.default && engine.ai.default.createCpu);
  if (typeof createCpu !== 'function') { R.fail('src/ai exports createCpu', 'not found'); return; }
  if (typeof createView !== 'function' || typeof fillView !== 'function') { R.fail('src/sim/view.js exports createView, fillView', 'not found'); return; }
  const P = prepare(engine, fightersJson.map((f) => f.json), loadRules(), loadStage());
  const a = 0, b = Math.min(1, P.fighters.length - 1);
  const m = createMatch({ fighters: [P.fighters[a], P.fighters[b]], rules: P.rules, stage: P.stage, seed: 3, mode: 'versus' });
  const view = createView();
  const fj = [P.fightersJson[a], P.fightersJson[b]];
  const cpu1 = createCpu({ level: A.level, player: 0, seed: 11, fighter: fj[0], opponent: fj[1], fighters: fj, rules: P.rulesJson });
  const cpu2 = createCpu({ level: A.level, player: 1, seed: 22, fighter: fj[1], opponent: fj[0], fighters: fj, rules: P.rulesJson });
  const start = new Int32Array(snapshotSize(m));
  save(m, start);

  let matches = 0, endFrames = 0, hits = 0, frames = 0;
  const HIT = engine.events.HIT;
  // the loop body: must itself allocate nothing
  function frameOnce() {
    fillView(m, view);
    const b1 = cpu1.think(view, m.events);
    const b2 = cpu2.think(view, m.events);
    step(m, b1, b2);
    const ev = m.events;
    for (let i = 0; i < ev.count; i++) if (ev.data[i * 8] === HIT) hits++;
    frames++;
    if (view.phase === 'matchEnd') {
      if (++endFrames > 240) { restore(m, start); endFrames = 0; matches++; }
    }
  }
  function runFrames(n) { for (let i = 0; i < n; i++) frameOnce(); }

  const t0 = now();
  runFrames(3000); // warm up the JIT
  const warmMs = now() - t0;
  R.note(`warm-up 3000 frames took ${warmMs.toFixed(0)} ms (${(warmMs / 3000 * 1000).toFixed(1)} us per frame for view + 2 CPUs + step)`);

  // ---- 1. garbage during a window
  const gcs = [];
  const obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) gcs.push(e); });
  obs.observe({ entryTypes: ['gc'] });
  const session = new Session();
  session.connect();
  await session.post('HeapProfiler.enable');
  global.gc();
  await tick();
  gcs.length = 0;
  await session.post('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const h0 = process.memoryUsage().heapUsed;
  runFrames(A.window);
  const h1 = process.memoryUsage().heapUsed;
  const { profile } = await session.post('HeapProfiler.stopSampling');
  await tick();
  const gcInWindow = gcs.length;
  const sites = new Map();
  (function walk(node) {
    const cf = node.callFrame;
    if (node.selfSize > 0 && cf.url && cf.url.includes('/src/')) {
      const rel = cf.url.replace(/^file:\/\//, '').replace(ROOT + '/', '');
      const key = `${rel}:${cf.lineNumber + 1} ${cf.functionName || '(anonymous)'}`;
      sites.set(key, (sites.get(key) || 0) + node.selfSize);
    }
    for (const c of node.children || []) walk(c);
  })(profile.head);
  const list = [...sites].sort((a, b) => b[1] - a[1]);
  const total = list.reduce((s, [, v]) => s + v, 0);
  const perFrame = total / A.window;
  const owner = (k) => (k.startsWith('src/ai') ? 'ai' : k.startsWith('src/sim') || k.startsWith('src/data') ? 'sim' : k.startsWith('src/core') ? 'core' : 'other');
  const byOwner = {};
  for (const [k, v] of list) byOwner[owner(k)] = (byOwner[owner(k)] || 0) + v;
  // V8 boxes a few doubles while code tiers up; under half a byte a frame (one minor GC every few hours) is noise.
  if (total > 0 && perFrame <= 0.5) R.note(`small allocations (JIT noise?): ${list.slice(0, 5).map(([k, v]) => `${k} ${v} B`).join('; ')}`);
  R.check(perFrame <= 0.5, `no garbage from src/ in ${A.window} frames of view + CPU + step (sampled by V8: ${perFrame.toFixed(2)} bytes a frame)`,
    () => `about ${Math.round(total / 1024)} KB (${perFrame.toFixed(1)} bytes a frame): ${Object.entries(byOwner).map(([o, v]) => `${o} ${Math.round(v / 1024)} KB`).join(', ')}; top sites: ${list.slice(0, 8).map(([k, v]) => `${k} ${Math.round(v / 1024)} KB`).join('; ')}`);
  const grow = h1 - h0;
  R.check(grow < 64 * 1024 && gcInWindow === 0, `heap does not grow between GCs (${(grow / 1024).toFixed(1)} KB over ${A.window} frames, ${gcInWindow} GCs)`,
    `${(grow / 1024).toFixed(1)} KB over ${A.window} frames with ${gcInWindow} GCs during the window`);
  await session.post('HeapProfiler.disable');
  session.disconnect();

  // ---- 2. live heap over the whole run, gc() between samples.
  // Data spaces (new, old, large objects) hold game data: they must stay flat.
  // Code spaces (code, trusted) hold V8's compiled code and grow while it re-optimizes: reported, judged loosely.
  const spaces = () => {
    let data = 0, code = 0;
    for (const sp of getHeapSpaceStatistics()) {
      if (/^(code|trusted|code_large_object|trusted_large_object|read_only)/.test(sp.space_name)) code += sp.space_used_size;
      else data += sp.space_used_size;
    }
    return { data, code };
  };
  const samples = [];
  const per = Math.max(1, Math.floor(A.frames / A.samples));
  global.gc();
  samples.push(spaces());
  const t1 = now();
  for (let s = 0; s < A.samples; s++) {
    runFrames(per);
    global.gc();
    samples.push(spaces());
  }
  obs.disconnect();
  const secs = (now() - t1) / 1000;
  const kb = (x) => (x / 1024).toFixed(0);
  const minutes = (per * A.samples) / 3600;
  // the first sixth of the run is settling time (JIT, caches); judge from there to the end
  const from = Math.max(1, Math.round(A.samples / 6));
  const trend = (key) => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0;
    for (let i = from; i < samples.length; i++) { const y = samples[i][key]; sx += i; sy += y; sxx += i * i; sxy += i * y; n++; }
    return ((n * sxy - sx * sy) / Math.max(1, n * sxx - sx * sx)) * (samples.length - from); // bytes over the judged part
  };
  const dGrow = samples[samples.length - 1].data - samples[from].data, cGrow = samples[samples.length - 1].code - samples[from].code;
  const dTrend = trend('data'), cTrend = trend('code');
  R.note(`data heap after gc (KB): ${samples.map((x) => kb(x.data)).join(' ')}`);
  R.note(`code heap after gc (KB): ${samples.map((x) => kb(x.code)).join(' ')}`);
  R.note(`${minutes.toFixed(1)} min of game time, ${matches} matches, ${hits} hits, ${secs.toFixed(1)} s wall; judged from sample ${from}`);
  R.check(dGrow < 256 * 1024 && dTrend < 256 * 1024, `game data on the heap stays flat over ${minutes.toFixed(0)} minutes of CPU vs CPU (grew ${kb(dGrow)} KB)`,
    `grew ${kb(dGrow)} KB (trend ${kb(dTrend)} KB) after settling`);
  R.check(cGrow < 1024 * 1024 && cTrend < 1024 * 1024, `V8 code space settles (grew ${kb(cGrow)} KB after settling)`,
    `grew ${kb(cGrow)} KB (trend ${kb(cTrend)} KB): V8 keeps re-optimizing something (deopt loop)`);
  R.check(hits > 0, 'the CPUs actually fight (hits landed during the run)', `${hits} hits in ${frames} frames`);
  R.check(matches > 0 || minutes < 5, 'matches reach their end', `${matches} matches finished in ${minutes.toFixed(1)} minutes`);
}

function tick() { return new Promise((r) => setImmediate(r)); }
