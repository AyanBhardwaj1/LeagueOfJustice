// Unit tests for src/core/perf.js, pool.js, fixed.js (owner: cse). Node, no DOM.
import { createPerf, createSummary, SUM, speedReport, isSoftwareRenderer, parseBrowser, intText, decText } from '../../src/core/perf.js';
import { createPool, createRing, createEventBuffer } from '../../src/core/pool.js';
import { isqrt, xorshift32, rngRange, fnv1a32, mulDiv, cmToUnits, isin, icos, TRIG_ONE } from '../../src/core/fixed.js';

let passed = 0, failed = 0;
function t(name, fn) {
  try { const r = fn(); if (r === false) throw new Error('returned false'); passed++; console.log('ok ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + '  ' + (e && e.message)); }
}
function eq(a, b, msg) { if (a !== b) throw new Error((msg || '') + ' expected ' + b + ', got ' + a); }

t('perf percentiles and fps', () => {
  const p = createPerf(100);
  for (let i = 0; i < 99; i++) p.push(16, 1, 2);
  p.push(50, 9, -1);
  const s = p.summary(createSummary());
  eq(s[SUM.N], 100);
  eq(s[SUM.FRAME_WORST], 50);
  eq(s[SUM.FRAME_P50], 16);
  eq(s[SUM.SCRIPT_MAX], 9);
  eq(s[SUM.GPU_N], 99);
  eq(s[SUM.GPU_P99], 2);
  if (Math.abs(s[SUM.FPS_AVG] - 1000 / 16.34) > 0.01) throw new Error('fpsAvg ' + s[SUM.FPS_AVG]);
  eq(Math.round(s[SUM.FPS_1LOW]), 20);   // the 99th-percentile frame is the 50 ms one
  eq(p.longFrames, 1);
});

t('perf ring wraps and keeps the newest', () => {
  const p = createPerf(10);
  for (let i = 0; i < 25; i++) p.push(i, 0, -1);
  const s = p.summary(createSummary());
  eq(s[SUM.N], 10); eq(s[SUM.FRAME_WORST], 24); eq(p.totalFrames, 25); eq(p.worstEverMs, 24);
  const last3 = p.summary(createSummary(), 3);
  eq(last3[SUM.N], 3); eq(last3[SUM.FRAME_P50], 23);
});

// Garbage check with V8's sampling heap profiler: count only allocations made inside src/core/perf.js
// (compiler work, the test's own loop and GC timing do not count, so it is not flaky).
async function allocInside(file, fn) {
  const { Session } = await import('node:inspector/promises');
  const session = new Session();
  session.connect();
  await session.post('HeapProfiler.enable');
  await session.post('HeapProfiler.startSampling', { samplingInterval: 32, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  fn();
  const { profile } = await session.post('HeapProfiler.stopSampling');
  await session.post('HeapProfiler.disable');
  session.disconnect();
  let bytes = 0;
  const walk = (n) => { if (n.callFrame && n.callFrame.url && n.callFrame.url.includes(file)) bytes += n.selfSize; (n.children || []).forEach(walk); };
  walk(profile.head);
  return bytes;
}
{
  const p = createPerf();
  const out = createSummary();
  const pin = new Float64Array(3);
  const run = (k) => {
    for (let j = 0; j < k; j++) {
      for (let i = 0; i < 60; i++) { pin[0] = 16 + (i & 7) * 0.13; pin[1] = 1 + (i & 3) * 0.07; pin[2] = 2.5; p.pushFrom(pin); }
      p.summary(out, 120);
    }
  };
  run(12000);   // past V8's tier-up (~5000 calls); before that every double is boxed, see src/modes/warm.js
  const bytes = await allocInside('src/core/perf.js', () => run(5000));
  if (bytes <= 4096) { passed++; console.log('ok perf pushFrom and summary allocate nothing once optimized  (' + bytes + ' bytes sampled over 300000 frames)'); }
  else { failed++; console.log('FAIL perf pushFrom and summary allocate nothing once optimized  ' + bytes + ' bytes sampled inside src/core/perf.js'); }
}

t('speed report says when the renderer is software', () => {
  const p = createPerf(); for (let i = 0; i < 60; i++) p.push(16.7, 1, -1);
  const r = speedReport(p, { gpuRenderer: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', dpr: 2, internalW: 1280, internalH: 703, drawCalls: 40, triangles: 90000 });
  if (!/Software renderer: YES/.test(r)) throw new Error(r);
  if (!/NOT real/.test(r)) throw new Error('missing not-real line');
  if (!/Internal resolution: 1280 x 703/.test(r)) throw new Error('missing internal res');
  const hw = speedReport(p, { gpuRenderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)' });
  if (!/Software renderer: no/.test(hw)) throw new Error(hw);
  eq(isSoftwareRenderer(''), null);
  eq(isSoftwareRenderer('llvmpipe (LLVM 15.0.7, 256 bits)'), true);
  eq(isSoftwareRenderer('Apple GPU'), false);
});

t('browser names', () => {
  eq(parseBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15'), 'Safari 17.4');
  eq(parseBrowser('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.0.0 Safari/537.36'), 'Headless Chrome 159.0.0.0');
  eq(parseBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'), 'Chrome 131.0.0.0');
});

t('overlay text is pre-built', () => {
  eq(intText(60), '60'); eq(intText(60.4), '60'); eq(intText(5000), '999+'); eq(intText(-1), '–');
  eq(decText(1.25) === '1.3' || decText(1.25) === '1.2', true); eq(decText(16.66), '16.7');
  if (intText(42) !== intText(42)) throw new Error('not the same string');
});

t('pool acquire/release without growth', () => {
  const pool = createPool(() => ({ v: 0 }), 4);
  const a = pool.acquire(), b = pool.acquire(), c = pool.acquire(), d = pool.acquire();
  eq(pool.acquire(), null, 'full pool');
  pool.release(b);
  eq(pool.count, 3);
  const e = pool.acquire();
  eq(e, b, 'reuses the released object');
  pool.release(a); pool.release(a);
  eq(pool.count, 3, 'double release is harmless');
  pool.clear(); eq(pool.count, 0);
  void c; void d;
});

t('ring keeps newest first', () => {
  const r = createRing(3);
  r.push(1); r.push(2); r.push(3); r.push(4);
  eq(r.count, 3); eq(r.get(0), 4); eq(r.get(2), 2);
});

t('event buffer appends every step and drops past capacity', () => {
  const buf = createEventBuffer(3);
  const src = { count: 2, data: new Int32Array(8 * 64) };
  src.data[0] = 1; src.data[8] = 2;
  buf.append(src); buf.append(src);
  eq(buf.count, 3); eq(buf.dropped, 1);
  eq(buf.data[0], 1); eq(buf.data[8], 2); eq(buf.data[16], 1);
  buf.clear(); eq(buf.count, 0);
});

t('isqrt', () => {
  for (const n of [0, 1, 2, 3, 4, 15, 16, 17, 99, 100, 1e6, 2147395600, 2147483647]) {
    const r = isqrt(n);
    if (!(r * r <= n && (r + 1) * (r + 1) > n)) throw new Error('isqrt(' + n + ') = ' + r);
  }
});

t('xorshift32 is the classic sequence and never sticks at 0', () => {
  eq(xorshift32(1), 270369);
  eq(xorshift32(0) !== 0, true);
  let s = 12345, seen = new Set();
  for (let i = 0; i < 1000; i++) { s = xorshift32(s); seen.add(s); }
  eq(seen.size, 1000);
  for (let i = 0; i < 100; i++) { s = xorshift32(s); const r = rngRange(s, 7); if (r < 0 || r > 6) throw new Error('range ' + r); }
});

t('fixed helpers', () => {
  eq(cmToUnits(4.2), 420); eq(cmToUnits(-0.005), 0); eq(mulDiv(30000, 70, 100), 21000); eq(mulDiv(-7, 1, 2), -3);
  eq(isin(0), 0); eq(isin(256), TRIG_ONE); eq(icos(0), TRIG_ONE); eq(isin(768), -TRIG_ONE);
  eq(fnv1a32(new Int32Array([1, 2, 3])), fnv1a32(new Int32Array([1, 2, 3])));
  eq(fnv1a32(new Int32Array([1, 2, 3])) !== fnv1a32(new Int32Array([1, 2, 4])), true);
});

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
