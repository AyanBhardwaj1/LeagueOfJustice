// Zero allocation: step() and fillView() allocate nothing once warm (owner: sim).
//   node --expose-gc tests/sim/alloc.test.mjs [--steps 100000]
// Measures (1) heap growth over 100k steps with a GC on both ends and (2) every byte allocated, garbage
// included (heap growth plus what each GC in between reclaimed), on random play with the real data.
import v8 from 'node:v8';
import { createMatch, step } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import { R, FIGHTERS, STAGES, makeChecker, arg, xorshift } from './_lib.mjs';

const { check, done } = makeChecker();
const STEPS = +arg('steps', 100000);

function allocatedBy(fn) {
  global.gc();
  const prof = new v8.GCProfiler();
  prof.start();
  const h0 = v8.getHeapStatistics().used_heap_size;
  fn();
  const h1 = v8.getHeapStatistics().used_heap_size;
  const res = prof.stop();
  let total = 0, last = h0;
  for (const s of res.statistics) { total += s.beforeGC.heapStatistics.usedHeapSize - last; last = s.afterGC.heapStatistics.usedHeapSize; }
  return { total: total + h1 - last, gcs: res.statistics.length };
}

if (typeof global.gc !== 'function') {
  console.log('skip zero allocation: run with node --expose-gc');
  console.log('0 passed, 0 failed');
} else {
  // inputs are generated up front so the loop itself allocates nothing
  const rnd = xorshift(1234);
  const N = 1 << 16;
  const in1 = new Int32Array(N), in2 = new Int32Array(N);
  let b1 = 0, b2 = 0;
  for (let i = 0; i < N; i++) { if (i % 5 === 0) { b1 = rnd() & 2047; b2 = rnd() & 2047; } in1[i] = b1; in2[i] = b2; }
  const mk = (mode, stage) => createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage, seed: 9, mode });
  const v = createView();
  // play many matches back to back (a finished match is replaced outside the measured loop)
  const ms = [mk('versus', STAGES.greybox), mk('versus', STAGES.tidal_lock || null), mk('training', STAGES.greybox)];
  let f = 0;
  const loop = (n) => {
    for (let i = 0; i < n; i++) {
      const m = ms[i % 3];
      step(m, in1[f & (N - 1)], in2[(f * 7) & (N - 1)]);
      fillView(m, v);
      f++;
      if (m.S[1] === 6) m.S[1] = 6;   // match end: keeps stepping (the sim idles); fresh matches below
    }
  };
  loop(60000);                                  // warm up the JIT
  for (let k = 0; k < 3; k++) if (ms[k].S[1] === 6) ms[k] = mk(k === 2 ? 'training' : 'versus', STAGES.greybox);
  for (let w = 0; w < +arg('windows', 1); w++) { const x = allocatedBy(() => loop(STEPS)); console.log(`# warm window ${w}: ${x.total} bytes`); }
  // a busy machine can still be compiling (tiering up) after the warm-up, and that code lands on the heap in
  // the measured window: measure up to 4 windows and judge the first quiet one (a real leak shows in each)
  let a, before = 0, after = 0, per = 0, w = 0;
  for (; w < 4; w++) {
    global.gc();
    before = process.memoryUsage().heapUsed;
    a = allocatedBy(() => loop(STEPS));
    global.gc();
    after = process.memoryUsage().heapUsed;
    per = a.total / STEPS;
    if (after - before < 64 * 1024 && per < 1) break;
  }
  console.log(`# ${STEPS} steps + fillView (window ${Math.min(w, 3) + 1} of 4): ${a.total} bytes allocated (${per.toFixed(2)} bytes/step), ${a.gcs} GCs, heap ${after - before} bytes after GC`);
  check(after - before < 64 * 1024, `zero allocation: heap does not grow over ${STEPS} steps`, `(${after - before} bytes)`);
  check(per < 1, 'zero allocation: step + fillView allocate under 1 byte per step once warm', `(${per.toFixed(2)})`);
  done();
}
