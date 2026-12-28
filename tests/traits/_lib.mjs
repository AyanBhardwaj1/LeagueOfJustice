// Shared helpers for tests/traits (owner: traits). Not a test file itself.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import v8 from 'node:v8';
import { createMatch, step, save, restore, hash, resetPositions, setOption } from '../../src/sim/sim.js';
import { compileRules, compileFighter, compileStage } from '../../src/data/load.js';
import { pOff, P_TRAIT, P_X, P_Y, P_VX, P_VY, P_STATE, P_MOVE, P_MOVE_T, P_AIR, P_FACING, P_HEALTH, P_METER,
  P_BLOCKSTUN, G_HALFW, ST_ATTACK } from '../../src/sim/layout.js';
import { TRAIT, HIT, BLOCK } from '../../src/sim/events.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
export const RULES_JSON = read('data/rules.json');
export const R = compileRules(RULES_JSON);
const cache = {};
export function fighter(id) {
  if (!cache[id]) cache[id] = compileFighter(read(`data/fighters/${id}.json`), R);
  return cache[id];
}
export const hasFighter = (id) => existsSync(join(ROOT, `data/fighters/${id}.json`));
export const STAGE = compileStage(read('data/stages/greybox.json'), R);

export const L = 1, M = 2, H = 4, T = 8, X = 16, G = 32, I = 64, UP = 128, DOWN = 256, LEFT = 512, RIGHT = 1024;
export { createMatch, step, save, restore, hash, resetPositions, setOption, pOff, P_TRAIT, P_X, P_Y, P_VX, P_VY,
  P_STATE, P_MOVE, P_MOVE_T, P_AIR, P_FACING, P_HEALTH, P_METER, P_BLOCKSTUN, G_HALFW, ST_ATTACK, TRAIT, HIT, BLOCK };

/** A training match a vs b on the grey box (p0 = a). */
export function match(a, b = 'meridian', opts = {}) {
  return createMatch({ fighters: [fighter(a), fighter(b)], rules: R, stage: opts.stage === undefined ? STAGE : opts.stage,
    seed: opts.seed || 1, mode: opts.mode || 'training' });
}
export const tvar = (m, p, i) => m.S[pOff(p) + P_TRAIT + i];
export const setVar = (m, p, i, v) => { m.S[pOff(p) + P_TRAIT + i] = v; };
export const pv = (m, p, f) => m.S[pOff(p) + f];
export const moveIdOf = (m, p) => { const i = m.S[pOff(p) + P_MOVE]; return m.S[pOff(p) + P_STATE] === ST_ATTACK && i >= 0 ? m.T[p].ids[i] : ''; };

/** Step n frames with constant bits. Collects events into log (arrays) if given. */
export function run(m, n, b1 = 0, b2 = 0, log = null) {
  for (let i = 0; i < n; i++) {
    step(m, b1, b2);
    if (log) for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8)));
  }
}
/** Press bits for `hold` frames, then release, then run `after` frames. */
export function press(m, bits, hold = 1, after = 0, log = null, b2 = 0) { run(m, hold, bits, b2, log); run(m, after, 0, b2, log); }
export const traitEvents = (log, p, code) => log.filter((e) => e[0] === TRAIT && e[2] === p && (code === undefined || e[3] === code));
export const eventsOf = (log, type, p) => log.filter((e) => e[0] === type && (p === undefined || e[2] === p));

export function makeChecker() {
  let passed = 0, failed = 0;
  return {
    check(cond, name, detail = '') {
      if (cond) { passed++; console.log(`ok ${name}`); } else { failed++; console.log(`FAIL ${name}${detail ? ' ' + detail : ''}`); }
    },
    skip(name, why) { console.log(`skip ${name} ${why}`); },
    done() { console.log(`${passed} passed, ${failed} failed`); if (failed) process.exitCode = 1; },
  };
}
export function xorshift(seed) {
  let s = seed | 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s >>> 0; };
}

/** Random play biased toward the trait buttons: held for a few frames at a time. */
export function randomInputs(n, seed) {
  const rnd = xorshift(seed);
  const a = new Int32Array(n), b = new Int32Array(n);
  let b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    if (i % 4 === 0) {
      b1 = rnd() & 2047; b2 = rnd() & 2047;
      if ((rnd() & 3) === 0) b1 |= T;            // lots of trait use
      if ((rnd() & 7) === 0) b1 = T | (rnd() & DOWN);
      if ((rnd() & 15) === 0) b1 = DOWN | T;
    }
    a[i] = b1; b[i] = b2;
  }
  return [a, b];
}

/** Hash after replaying inputs from a fresh match. */
export function replayHash(mk, ins) {
  const m = mk();
  for (let i = 0; i < ins[0].length; i++) step(m, ins[0][i], ins[1][i]);
  return hash(m);
}

/** Bytes allocated while fn runs (heap growth plus what GCs in between reclaimed). */
export function allocatedBy(fn) {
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
