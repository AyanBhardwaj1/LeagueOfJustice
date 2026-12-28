// Shared helpers for tests/sim (owner: sim). Not a test file itself.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMatch, step } from '../../src/sim/sim.js';
import { compileRules, compileFighter, compileStage } from '../../src/data/load.js';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

export const RULES_JSON = read('data/rules.json');
export const R = compileRules(RULES_JSON);
export const FIGHTERS = { meridian: compileFighter(read('data/fighters/meridian.json'), R), gravel_saint: compileFighter(read('data/fighters/gravel_saint.json'), R) };
export const STAGES = { greybox: compileStage(read('data/stages/greybox.json'), R) };
try { STAGES.tidal_lock = compileStage(read('data/stages/tidal_lock.json'), R); } catch { /* optional */ }

export const L = 1, M = 2, H = 4, T = 8, X = 16, G = 32, I = 64, UP = 128, DOWN = 256, LEFT = 512, RIGHT = 1024;

/** bits for a numpad direction (1..9) for a fighter with this facing */
export function dirBits(d, facing) {
  const x = ((d - 1) % 3) - 1, y = d >= 7 ? 1 : (d <= 3 ? -1 : 0);
  let b = 0;
  const fx = facing > 0 ? x : 0 - x;
  if (fx > 0) b |= RIGHT; else if (fx < 0) b |= LEFT;
  if (y > 0) b |= UP; else if (y < 0) b |= DOWN;
  return b;
}

export function match(opts = {}) {
  return createMatch({
    fighters: [FIGHTERS[opts.a || 'meridian'], FIGHTERS[opts.b || 'gravel_saint']],
    rules: opts.rules || R, stage: opts.stage === undefined ? null : opts.stage,
    seed: opts.seed || 1, mode: opts.mode || 'training',
  });
}

/** step n frames with constant bits; returns events seen as [type, frame, player, a, b, c, d, e] arrays */
export function run(m, n, b1 = 0, b2 = 0, log = null) {
  for (let i = 0; i < n; i++) {
    step(m, b1, b2);
    if (log) for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8)));
  }
}

export function makeChecker() {
  let passed = 0, failed = 0;
  return {
    check(cond, name, detail = '') {
      if (cond) { passed++; console.log(`ok ${name}`); } else { failed++; console.log(`FAIL ${name}${detail ? ' ' + detail : ''}`); }
    },
    done() { console.log(`${passed} passed, ${failed} failed`); if (failed) process.exitCode = 1; },
  };
}

export function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : def;
}

export function xorshift(seed) {
  let s = seed | 0 || 1;
  // 30-bit results stay small integers (no heap numbers, so the allocation tests measure only the sim)
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s & 0x3fffffff; };
}
