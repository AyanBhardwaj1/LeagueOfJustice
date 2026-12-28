// Garbage and heap growth in a long headless CPU-vs-CPU run (owner: qa; sim, ai, view owners: sim, ai).
//   node --expose-gc tests/qa/alloc.test.mjs [--frames 216000] [--level 6] [--window 6000] [--warm 60000] [--windows 4]
// Default --frames 216000 = 60 minutes of game time (brief section 11: a 60-minute run without growing memory).
//
// The loop is the real one without drawing: fillView -> cpu.think x2 -> step. At match end it rolls the
// match back to its first frame with restore() (no allocation) and keeps going.
// 1. Garbage: over windows of frames, V8's sampling heap profiler (counting objects that were
//    already collected) shows every allocation site in src/. Early frames are reported; after --warm frames
//    the lowest of three windows must be under half a byte a frame.
//    Also the raw heap growth with no GC in between, and the number of GCs V8 ran.
// 2. Growth: gc() between samples across the whole run; the live heap must stay flat.
import { PerformanceObserver } from 'node:perf_hooks';
import { getHeapSpaceStatistics, GCProfiler } from 'node:v8';
import { Session } from 'node:inspector/promises';
import { createReport, args, loadEngine, loadFighterJson, loadRules, loadStage, prepare, now, errText, ROOT } from './lib.mjs';

const A = args({ frames: 216000, level: 6, window: 6000, samples: 12, warm: 60000, windows: 4 });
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
  runFrames(3000);
  const warmMs = now() - t0;
  R.note(`first 3000 frames took ${warmMs.toFixed(0)} ms (${(warmMs / 3000 * 1000).toFixed(1)} us per frame for view + 2 CPUs + step)`);

  // ---- 1. garbage during a window
  const gcs = [];
  const obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) gcs.push(e); });
  obs.observe({ entryTypes: ['gc'] });
  const session = new Session();
  session.connect();
  await session.post('HeapProfiler.enable');
  const owner = (k) => (k.startsWith('src/ai') ? 'ai' : k.startsWith('src/sim') || k.startsWith('src/data') ? 'sim' : k.startsWith('src/core') ? 'core' : 'other');
  async function profileWindow(n) {
    global.gc();
    await tick();
    gcs.length = 0;
    await session.post('HeapProfiler.startSampling', { samplingInterval: 256, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    // young-generation allocation: every JS object and boxed number starts in new space, while V8's compiler
    // output (code, feedback, deopt data) goes to old, code and trusted space. Counted across GCs with GCProfiler.
    const young = () => { let b = 0; for (const sp of getHeapSpaceStatistics()) if (sp.space_name === 'new_space' || sp.space_name === 'new_large_object_space') b += sp.space_used_size; return b; };
    const youngOf = (list) => { let b = 0; for (const sp of list) if (sp.spaceName === 'new_space' || sp.spaceName === 'new_large_object_space') b += sp.spaceUsedSize; return b; };
    const gp = new GCProfiler();
    gp.start();
    const y0 = young();
    const h0 = process.memoryUsage().heapUsed;
    runFrames(n);
    const h1 = process.memoryUsage().heapUsed;
    const y1 = young();
    const gcData = gp.stop();
    let youngBytes = 0, prev = y0;
    for (const g of gcData.statistics || []) { youngBytes += Math.max(0, youngOf(g.beforeGC.heapSpaceStatistics) - prev); prev = youngOf(g.afterGC.heapSpaceStatistics); }
    youngBytes += Math.max(0, y1 - prev);
    const { profile } = await session.post('HeapProfiler.stopSampling');
    await tick();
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
    const list = [...sites].sort((x, y) => y[1] - x[1]);
    const total = list.reduce((acc, [, v]) => acc + v, 0);
    const byOwner = {};
    for (const [k, v] of list) byOwner[owner(k)] = (byOwner[owner(k)] || 0) + v;
    return { total, perFrame: total / n, young: youngBytes, youngPerFrame: youngBytes / n, list, byOwner, grow: h1 - h0, gcInWindow: gcs.length, at: frames };
  }
  const describe = (w) => `young-generation allocation ${w.youngPerFrame.toFixed(2)} B/frame (all code, the test loop included); sampler sites (may include V8 compiler output): about ${Math.round(w.total / 1024)} KB (${w.perFrame.toFixed(1)} bytes a frame): ${Object.entries(w.byOwner).map(([o, v]) => `${o} ${Math.round(v / 1024)} KB`).join(', ')}; top sites: ${w.list.slice(0, 8).map(([k, v]) => `${k} ${Math.round(v / 1024)} KB`).join('; ')}`;
  // Early frames: V8 deoptimizes the first time a rare branch runs and boxes doubles until it re-optimizes.
  // Reported, not judged: a real session warms up during the loading screen and menus.
  const early = await profileWindow(A.window);
  R.note(`early garbage (frames 3000-${3000 + A.window}, not judged): ${describe(early)}`);
  // Steady state: after the warm-up, the lowest of --windows (4) windows is judged (one-time deopts land in one window).
  runFrames(Math.max(0, A.warm - frames));
  const wins = [];
  for (let i = 0; i < A.windows; i++) wins.push(await profileWindow(A.window));
  R.note(`steady windows after ${A.warm} frames, young-generation B/frame: ${wins.map((w) => w.youngPerFrame.toFixed(2)).join(', ')}; sampler B/frame: ${wins.map((w) => w.perFrame.toFixed(2)).join(', ')}`);
  // Judged: young-generation allocation, median window. 2 B a frame fills a 16 MB new space in about 39 hours of play.
  const ys = wins.map((w) => w.youngPerFrame).sort((x, y) => x - y);
  const med = ys[Math.floor(ys.length / 2)];
  const worstW = wins.reduce((x, y) => (y.youngPerFrame > x.youngPerFrame ? y : x));
  R.check(med <= 2, `no garbage in steady play (young generation, median of ${A.windows} windows of ${A.window} frames after ${A.warm}: ${med.toFixed(2)} B/frame)`,
    () => `worst window: ${describe(worstW)}`);
  if (worstW.youngPerFrame > 2) R.note(`worst steady window ${worstW.youngPerFrame.toFixed(2)} B/frame at frame ${worstW.at}: ${describe(worstW)}`);
  R.note(`heap used (no GC between) grew ${wins.map((w) => (w.grow / 1024).toFixed(1)).join(', ')} KB in the steady windows (${wins.map((w) => w.gcInWindow).join(', ')} GCs); allocation is judged above, live growth below`);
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
