// Benchmark mode tests (owner: perf).
//   node --expose-gc tests/perf/bench.test.mjs              Node part: the bench fight runs, is deterministic, allocates nothing
//   QA_BROWSER=1 node tests/perf/bench.test.mjs             also opens headless Chromium on index.html?mode=bench (short run)
// Times measured on this machine are software rendering and a shared CPU: never real; only errors, counts and
// determinism are judged here.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Session } from 'node:inspector/promises';
import { ROOT, createReport, loadParts, fighterEntry, stageEntry, readJson, imp } from './lib.mjs';

const R = createReport();
const B = await imp('src/modes/bench.js');
const parts = await loadParts();
const rules = readJson('data/rules.json');
const P1 = 'meridian', P2 = 'meridian', STAGE = 'tidal_lock';
const fa = fighterEntry(parts, rules, P1), fb = fighterEntry(parts, rules, P2), st = stageEntry(parts, rules, STAGE);
const SHORT = { frames: 240, pre: 30 };

function runCore(frames, pre, extra) {
  const run = B.createBenchRun({ parts, rules, fighters: [fa, fb], stage: st, level: 6, seed: 1, frames, pre, now: () => performance.now(), ...(extra || {}) });
  let t = 0;
  while (run.frame(t)) t += 16.667;
  return run;
}

// ---- 1. parsing the super input
{
  const s = B.superInput(fa.json);
  R.check(s && s.digits.length >= 3 && s.buttons > 0, 'super input parsed from fighter data', () => JSON.stringify(s));
}

// ---- 2. full-length fight in Node: completes, deterministic, has supers and a KO
let fullHash = 0;
try {
  const a = runCore(3600, 120), b = runCore(3600, 120);
  const s = B.benchSummary(a);
  fullHash = a.hash;
  R.check(a.done && s.frames === 3600, 'bench fight runs 3600 measured frames headless', () => JSON.stringify({ done: a.done, frames: s.frames }));
  R.check(a.hash === b.hash && a.hash !== 0, 'bench fight is deterministic (same hash twice)', () => a.hash + ' vs ' + b.hash);
  R.check(s.seen.supers >= 2, 'bench fight contains at least two supers (camera close-ups)', () => JSON.stringify(s.seen));
  R.check(s.seen.hits >= 10, 'bench fight contains hits', () => JSON.stringify(s.seen));
  R.note('fight: ' + JSON.stringify(s.seen) + ' hash ' + a.hash.toString(16));
  const text = B.benchReport(a, s, { gpuName: 'SwiftShader', p1: P1, p2: P2, stage: STAGE });
  R.check(/Fight hash: [0-9a-f]{8}/.test(text) && /SOFTWARE RENDERER/.test(text) && /Budgets:/.test(text), 'report text has hash, software warning and budget line');
} catch (e) { R.fail('bench fight in Node', e.stack || e); }

// ---- 3. the measured loop allocates nothing (stub renderer, HUD and audio that only read the view)
if (global.gc) {
  try {
    const stubR = { stats: { gpuMs: -1, drawCalls: 10, triangles: 1000, pixels: 900000, scale: 0.8 }, frame(vp, vn, a, ev) { this.stats.drawCalls = (vn.frame & 7) + 10; } };
    const stubU = { hud(v, ev) { if (v.p[0].health < 0) throw new Error('x'); } };
    const stubA = { events(r) { if (r.count < 0) throw new Error('x'); }, update(v) {} };
    // the clock is a counter (small integers): a real clock returns a boxed number per read, which is
    // the measuring's own cost (documented in bench.js), not the loop's. Timestamps are integers for the same reason.
    const CLOCK = new Int32Array(1);
    const run = B.createBenchRun({ parts, rules, fighters: [fa, fb], stage: st, level: 6, seed: 1, frames: 20000, pre: 200, now: () => ++CLOCK[0], renderer: stubR, ui: stubU, audio: stubA, countDraws: new Int32Array(2) });
    let t = 0;
    for (let i = 0; i < 12000; i++) { run.frame(t); t += 17; }   // warm-up (JIT tiers)
    const session = new Session(); session.connect();
    await session.post('HeapProfiler.enable');
    global.gc();
    await session.post('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    const N = 2400;
    for (let i = 0; i < N; i++) { run.frame(t); t += 17; }
    const { profile } = await session.post('HeapProfiler.stopSampling');
    session.disconnect();
    const sites = new Map();
    (function walk(n) {
      const u = n.callFrame.url || '';
      if (n.selfSize > 0 && u.includes('/src/')) { const k = u.replace(/^file:\/\//, '').replace(ROOT + '/', '') + ':' + (n.callFrame.lineNumber + 1) + ' ' + (n.callFrame.functionName || '(anon)'); sites.set(k, (sites.get(k) || 0) + n.selfSize); }
      for (const c of n.children || []) walk(c);
    })(profile.head);
    let bench = 0, other = 0;
    for (const [k, v] of sites) { if (k.startsWith('src/modes/bench.js')) bench += v; else other += v; }
    const top = [...sites].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => k + ' ' + v + ' B').join('; ');
    R.check(bench / N <= 0.5, 'bench loop allocates nothing (' + (bench / N).toFixed(2) + ' bytes a frame from src/modes/bench.js)', top);
    R.note('garbage from other src/ code during the same frames (sim, ai, view): ' + (other / N).toFixed(2) + ' bytes a frame' + (other ? '; ' + top : ''));
  } catch (e) { R.fail('bench allocation check', e.stack || e); }
} else R.skip('bench allocation check', 'run with node --expose-gc');

// ---- 4. the real page, headless Chromium (only with QA_BROWSER=1)
if (process.env.QA_BROWSER === '1') {
  await browserRun();
} else R.skip('bench page in headless Chromium', 'set QA_BROWSER=1 (opens a browser)');

R.done();

async function browserRun() {
  const require = createRequire(import.meta.url);
  const { loadPlaywright, serve, ENV_NOISE } = require(join(ROOT, 'tests/smoke/lib.cjs'));
  const pw = loadPlaywright();
  if (!pw) { R.skip('bench page in headless Chromium', 'playwright not installed'); return; }
  // Until cse adds the hook to main.js, serve main.js with it added in memory (the file on disk is not touched).
  const mainSrc = readFileSync(join(ROOT, 'src/main.js'), 'utf8');
  const hooked = mainSrc.includes('modes/bench.js');
  const server = await serveWith(serve, hooked ? null : patchMain(mainSrc));
  const port = server.address().port;
  const browser = await pw.chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
  const errs = [];
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !ENV_NOISE.some((re) => re.test(m.text()))) errs.push('console: ' + m.text()); });
    const url = `http://127.0.0.1:${port}/index.html?mode=bench&auto=1&frames=${SHORT.frames}&pre=${SHORT.pre}&probe=1`;
    const t0 = Date.now();
    await page.goto(url);
    await page.waitForFunction(() => window.__loj && window.__loj.bench && (window.__loj.bench.done || window.__loj.bench.error), null, { timeout: 240000, polling: 1000 });
    const res = await page.evaluate(() => ({ text: window.__loj.bench.text, error: window.__loj.bench.error, s: window.__loj.bench.summary, hash: window.__loj.bench.summary && window.__loj.bench.summary.hash }));
    R.note('headless run took ' + ((Date.now() - t0) / 1000).toFixed(0) + ' s' + (hooked ? '' : ' (main.js hook served in memory: not in the file yet)'));
    R.check(!res.error, 'bench page finishes without an error', res.error);
    R.check(errs.length === 0, 'no page or console errors during the bench', errs.slice(0, 5).join(' | '));
    R.check(res.s && res.s.draws.max > 0 && res.s.tris.max > 0, 'draw calls and triangles counted at the WebGL context', () => JSON.stringify(res.s && res.s.draws));
    R.check(res.text && /Copy|Fight hash/.test(res.text) && /SOFTWARE RENDERER/.test(res.text), 'results text written, and it says the renderer is software here');
    // same fight in the browser as in Node: determinism across engines
    const node = runCore(SHORT.frames, SHORT.pre);
    R.check(res.hash === node.hash, 'browser fight hash equals the Node fight hash', () => res.hash + ' vs ' + node.hash);
    const clicked = await page.evaluate(() => [...document.querySelectorAll('button')].some((b) => b.textContent === 'Copy results'));
    R.check(clicked, 'results card shows a Copy results button');
    console.log(res.text.split('\n').map((l) => '  | ' + l).join('\n'));
    if (hooked && /speedTest/.test(mainSrc)) await inPlace(browser, port, errs);
    else R.skip('bench started in place (Settings -> Speed test)', 'main.js has no ctx.speedTest yet');
  } catch (e) {
    R.fail('bench page in headless Chromium', (e && e.message) + (errs.length ? ' | ' + errs.slice(0, 3).join(' | ') : ''));
  } finally {
    await browser.close();
    server.close();
  }
}

// Settings -> Speed test path: the game is up, ctx.speedTest(options) starts the bench in place; Copy, then Back.
async function inPlace(browser, port, errs) {
  const ctxB = await browser.newContext({ viewport: { width: 960, height: 540 } });
  try { await ctxB.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://127.0.0.1:${port}` }); } catch (e) { /* older playwright */ }
  const page = await ctxB.newPage();
  const before = errs.length;
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  try {
    await page.goto(`http://127.0.0.1:${port}/index.html?warm=0`);
    await page.waitForFunction(() => window.__loj && window.__loj.ready && window.__loj.ctx && window.__loj.ctx.speedTest, null, { timeout: 60000 });
    await page.evaluate(() => { window.__benchDone = window.__loj.ctx.speedTest({ frames: 90, pre: 10, auto: true, warm: false, probe: false }); });
    await page.waitForFunction(() => window.__loj.bench && (window.__loj.bench.done || window.__loj.bench.error), null, { timeout: 180000, polling: 1000 });
    const r = await page.evaluate(() => ({ error: window.__loj.bench.error, frames: window.__loj.bench.summary && window.__loj.bench.summary.frames }));
    R.check(!r.error && r.frames === 90, 'bench started in place (Settings -> Speed test) finishes', JSON.stringify(r));
    await page.getByText('Copy results').click();
    await page.waitForTimeout(400);
    const label = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Cop|selected/.test(x.textContent)); return b ? b.textContent : ''; });
    let clip = '';
    try { clip = await page.evaluate(() => navigator.clipboard.readText()); } catch (e) { clip = ''; }
    R.check(label === 'Copied' || /selected/.test(label), 'Copy results works from a click (' + label + ')', label);
    if (clip) R.check(/Fight hash/.test(clip), 'clipboard holds the report');
    await page.getByText('Back to the game').click();
    await page.waitForTimeout(500);
    const after = await page.evaluate(() => ({ card: [...document.querySelectorAll('button')].some((b) => b.textContent === 'Copy results'), screen: window.__loj.phase(), bench: window.__loj.state && window.__loj.state.bench }));
    R.check(!after.card && !after.bench, 'Back to the game removes the card and hands the loop back (screen: ' + after.screen + ')', JSON.stringify(after));
    R.check(errs.length === before, 'no page errors in the in-place run', errs.slice(before).join(' | '));
  } catch (e) {
    R.fail('bench started in place', e.message);
  } finally { await ctxB.close(); }
}

function patchMain(src) {
  const hook = "if (Q.get('mode') === 'bench') { const b = await import('./modes/bench.js'); return b.startBench(game, { getFighter, getStage, hideBoot, progress, report, Q, canvas, build: BUILD, stages: DATA.stages }); }\n  ";
  const at = src.indexOf('requestAnimationFrame(loop);');
  if (at < 0) throw new Error('main.js: no requestAnimationFrame(loop) to hook before');
  return src.slice(0, at) + hook + src.slice(at);
}

// the shared static server, with src/main.js replaced when a patched copy is given
async function serveWith(serve, mainOverride) {
  if (!mainOverride) return serve(ROOT);
  const http = await import('node:http');
  const inner = await serve(ROOT);
  const innerPort = inner.address().port;
  const server = http.createServer((req, res) => {
    if (req.url.split('?')[0] === '/src/main.js') { res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' }); res.end(mainOverride); return; }
    const fwd = http.request({ host: '127.0.0.1', port: innerPort, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    fwd.on('error', () => { res.writeHead(502); res.end(); });
    req.pipe(fwd);
  });
  server.on('close', () => inner.close());
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return server;
}
