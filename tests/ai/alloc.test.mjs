// think() allocation test (owner: ai). Its own file so it runs in a fresh process: the game has one view
// object, so V8's property loads in record() stay monomorphic; the many fake-view shapes of the other AI
// tests would make them megamorphic, and generic loads of double fields box numbers (a test artefact).
//   node --expose-gc tests/ai/alloc.test.mjs
//
// What is counted: the young generation (new space), where every JS object and boxed number starts. V8's
// own compiler output (code, deopt data, feedback) lives in old/code/trusted space and is not program
// garbage, so it is left out; counting the whole heap would blame think() for the JIT tiering it up.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import v8 from 'node:v8';
import { createCpu } from '../../src/ai/cpu.js';
import { makeView, placeIdle, createScript, lcg, setMove } from './fakeview.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
let passed = 0, failed = 0;
function check(cond, name) { if (cond) { passed++; console.log(`ok ${name}`); } else { failed++; console.log(`FAIL ${name}`); } }

const rules = read('data/rules.json');
const A = read('data/fighters/meridian.json');
const B = read('data/fighters/gravel_saint.json');

const youngUsed = (spaces) => {
  let u = 0;
  for (const s of spaces) {
    const name = s.space_name || s.spaceName;
    if (name === 'new_space' || name === 'new_large_object_space') u += (s.space_used_size ?? s.spaceUsedSize);
  }
  return u;
};
// Bytes fn allocated in the young generation, garbage included: growth plus whatever each GC reclaimed.
function allocatedBy(fn) {
  global.gc();
  const prof = new v8.GCProfiler();
  prof.start();
  const h0 = youngUsed(v8.getHeapSpaceStatistics());
  fn();
  const h1 = youngUsed(v8.getHeapSpaceStatistics());
  const res = prof.stop();
  let total = 0, last = h0;
  for (const s of res.statistics) { total += youngUsed(s.beforeGC.heapSpaceStatistics) - last; last = youngUsed(s.afterGC.heapSpaceStatistics); }
  return total + h1 - last;
}

if (typeof global.gc !== 'function') {
  console.log('skip think allocates nothing: run with --expose-gc');
} else {
  // 1. Fake view: a scripted opponent (the script's own cost measured alone and taken off) and a static threat.
  const n = 100000;
  for (const level of [1, 3, 6]) {
    try {
      const cpu = createCpu({ level, player: 0, seed: 3, fighter: A, opponent: B, rules });
      const v = makeView(); placeIdle(v);
      const script = createScript(B, lcg(4));
      for (let t = 0; t < 30000; t++) { script(v); cpu.think(v, null); }   // warm up (JIT)
      const v2 = makeView(); placeIdle(v2);
      const s2 = createScript(B, lcg(4));
      for (let t = 0; t < 30000; t++) s2(v2);
      const scriptOnly = allocatedBy(() => { for (let t = 0; t < n; t++) s2(v2); });
      const moving = allocatedBy(() => { for (let t = 0; t < n; t++) { script(v); cpu.think(v, null); } });
      setMove(v, 1, B, 'f5M', 3);
      const still = allocatedBy(() => { for (let t = 0; t < n; t++) cpu.think(v, null); });
      const perMoving = Math.max(0, moving - scriptOnly) / n, perStill = still / n;
      check(perMoving < 1 && perStill < 1,
        `think allocates nothing, level ${level} (${perMoving.toFixed(2)} bytes per call vs a scripted opponent, ${perStill.toFixed(2)} on a static threat, limit 1)`);
    } catch (e) { failed++; console.log(`FAIL think allocates nothing, level ${level}: ${String(e && e.stack || e).split('\n')[0]}`); }
  }

  // 2. Real sim, two CPUs. Inputs are recorded, then the same match is replayed without the CPUs: the
  //    difference is what the two think() calls allocate (the sim's own allocation cancels out).
  if (existsSync(join(ROOT, 'src/sim/sim.js')) && existsSync(join(ROOT, 'src/sim/view.js'))) {
    try {
      const { createMatch, step, setOption } = await import('../../src/sim/sim.js');
      const { createView, fillView } = await import('../../src/sim/view.js');
      const stage = read('data/stages/greybox.json');
      const N = 12000;
      const rec = new Int32Array(N * 2);
      const v = createView();
      const mk = (seed) => {
        const m = createMatch({ fighters: [A, B], rules, stage, seed, mode: 'training' });
        setOption(m, 'infiniteHealth', 1); fillView(m, v); return m;
      };
      const withCpus = (m, c) => {
        for (let f = 0; f < N; f++) {
          const b0 = c[0].think(v, m.events), b1 = c[1].think(v, m.events);
          rec[2 * f] = b0; rec[2 * f + 1] = b1; step(m, b0, b1); fillView(m, v);
        }
      };
      const replay = (m) => { for (let f = 0; f < N; f++) { step(m, rec[2 * f], rec[2 * f + 1]); fillView(m, v); } };
      for (const lv of [[6, 6], [1, 3]]) {
        const cpus = (s) => [createCpu({ level: lv[0], player: 0, seed: s, fighter: A, opponent: B, rules }),
          createCpu({ level: lv[1], player: 1, seed: s + 1, fighter: B, opponent: A, rules })];
        for (let w = 0; w < 3; w++) { withCpus(mk(w + 1), cpus(w + 1)); replay(mk(w + 1)); }   // warm up (JIT)
        let best = Infinity;
        for (let t = 0; t < 2; t++) {   // best of two windows: a stray JIT event lands in one, not both
          const c = cpus(100 + t), m1 = mk(100 + t), m2 = mk(100 + t);
          const a = allocatedBy(() => withCpus(m1, c));
          const b = allocatedBy(() => replay(m2));
          best = Math.min(best, Math.max(0, a - b) / N);
        }
        check(best < 2, `two CPUs in a real match allocate nothing, levels ${lv[0]} and ${lv[1]} (${best.toFixed(2)} bytes per frame for both think() calls, limit 2)`);
      }
    } catch (e) { failed++; console.log(`FAIL real-sim allocation: ${String(e && e.stack || e).split('\n')[0]}`); }
  } else console.log('skip real-sim allocation: sim not built');
}
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
