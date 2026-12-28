// think() allocation test (owner: ai). Its own file so it runs in a fresh process: the game has one view
// object, so V8's property loads in record() stay monomorphic; the many fake-view shapes of the other AI
// tests would make them megamorphic, and generic loads of double fields box numbers (a test artefact).
//   node --expose-gc tests/ai/alloc.test.mjs
import { readFileSync } from 'node:fs';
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

// Bytes allocated by fn, garbage included: heap growth plus everything each GC (if any) reclaimed.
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
  return total + h1 - last;
}

if (typeof global.gc !== 'function') {
  console.log('skip think allocates nothing: run with --expose-gc');
} else {
  // think() has no allocating code (no new, literals, closures, strings) and integer-only arithmetic, so
  // V8 boxes no numbers either. Measured on a scripted opponent (the script's own cost measured alone and
  // taken off) and on a static threat.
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
      check(perMoving < 2 && perStill < 2,
        `think allocates nothing, level ${level} (${perMoving.toFixed(2)} bytes per call vs a scripted opponent, ${perStill.toFixed(2)} on a static threat, limit 2)`);
    } catch (e) { failed++; console.log(`FAIL think allocates nothing, level ${level}: ${String(e && e.stack || e).split('\n')[0]}`); }
  }
}
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
