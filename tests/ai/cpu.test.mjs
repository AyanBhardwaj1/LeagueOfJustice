// AI unit tests that need no sim (owner: ai). Prints ok/FAIL lines and "N passed, M failed".
//   node tests/ai/cpu.test.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCpu } from '../../src/ai/cpu.js';
import { minDelay, LEVELS } from '../../src/ai/levels.js';
import { L, M, H, X, G, UP, DOWN, LEFT, RIGHT } from '../../src/core/input-bits.js';
import { makeView, placeIdle, createScript, lcg, setMove } from './fakeview.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
let passed = 0, failed = 0;
function check(cond, name, detail) {
  if (cond) { passed++; console.log(`ok ${name}`); } else { failed++; console.log(`FAIL ${name}${detail ? ': ' + detail : ''}`); }
}
function guard(name, fn) { try { fn(); } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')}`); } }

const rules = read('data/rules.json');
const A = read('data/fighters/meridian.json');
const B = read('data/fighters/gravel_saint.json');

// Run a CPU (player 0) against a scripted opponent stream; optional hook mutates the view each frame.
function runStream({ level, seed, frames, scriptSeed = 9, hook, view }) {
  const cpu = createCpu({ level, player: 0, seed, fighter: A, opponent: B, rules });
  const v = view || makeView(); placeIdle(v, -0.9, 0.9);
  const script = createScript(B, lcg(scriptSeed));
  const out = new Int32Array(frames);
  for (let t = 0; t < frames; t++) {
    script(v);
    if (hook) hook(v, t);
    v.frame = t;
    out[t] = cpu.think(v, null);
  }
  return out;
}
const same = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i; return -1; };

guard('determinism with a seed', () => {
  for (const level of [1, 3, 6]) {
    const a = runStream({ level, seed: 1234, frames: 3000 });
    const b = runStream({ level, seed: 1234, frames: 3000 });
    const c = runStream({ level, seed: 99, frames: 3000 });
    check(same(a, b) < 0, `determinism with a seed (level ${level}, 3000 frames identical)`, `differs at frame ${same(a, b)}`);
    check(same(a, c) >= 0, `different seeds play differently (level ${level})`);
  }
});

guard('never reads opponent input bits', () => {
  // 1) a trap: count reads of the opponent's inputs field
  let reads = 0;
  const v = makeView();
  let hidden = 0;
  Object.defineProperty(v.p[1], 'inputs', { get() { reads++; return hidden; }, set(x) { hidden = x; }, enumerable: true });
  runStream({ level: 6, seed: 5, frames: 2000, view: v });
  check(reads === 0, 'never reads opponent input bits (trap on view.p[1].inputs)', `${reads} reads`);
  // 2) information flow: random opponent bits change nothing
  const rng = lcg(77);
  const a = runStream({ level: 6, seed: 5, frames: 2000 });
  const b = runStream({ level: 6, seed: 5, frames: 2000, hook: (vv) => { vv.p[1].inputs = (rng() * 2048) | 0; } });
  check(same(a, b) < 0, 'opponent input bits have no effect on the CPU', `differs at frame ${same(a, b)}`);
});

guard('reaction delay respected', () => {
  // Two streams identical until frame T; then the opponent does something else in one of them
  // (attacks, jumps, walks in). The CPU's output may not differ before T + minimum reaction time.
  for (let level = 1; level <= 6; level++) {
    const minD = minDelay(level);
    let worst = 1e9, reacted = 0, trials = 0;
    for (let trial = 0; trial < 12; trial++) {
      const T = 300 + trial * 37;
      const kind = trial % 4;
      const base = { level, seed: 40 + trial, frames: T + 90, scriptSeed: 3 + trial };
      const a = runStream({ ...base, hook: (v, t) => { if (t >= T) { const q = v.p[1]; q.state = 'idle'; q.move = ''; q.movePhase = ''; q.moveFrame = 0; q.airborne = 0; q.y = 0; q.x = v.p[0].x + 1.4; } } });
      const b = runStream({ ...base, hook: (v, t) => {
        if (t < T) return;
        const q = v.p[1]; q.x = v.p[0].x + 1.4; q.airborne = 0; q.y = 0;
        const f = t - T + 1;
        if (kind === 0) setMove(v, 1, B, '6M', f);         // overhead
        else if (kind === 1) setMove(v, 1, B, '2M', f);    // low poke
        else if (kind === 2) { q.state = 'walkF'; q.move = ''; q.movePhase = ''; q.x = v.p[0].x + 1.4 - f * 0.04; }
        else setMove(v, 1, B, 'f5H', f);
      } });
      const d = same(a, b);
      trials++;
      if (d >= 0) { reacted++; worst = Math.min(worst, d - T); }
    }
    check(worst >= minD, `reaction delay respected at level ${level} (earliest reaction ${worst === 1e9 ? 'none' : worst} frames, minimum ${minD})`);
    if (level >= 3) check(reacted >= trials / 2, `level ${level} does react to what it sees (${reacted}/${trials} streams)`);
  }
  check(LEVELS[0].delay >= 28 && LEVELS[0].delay <= 32 && LEVELS[5].delay === 13, 'reaction times: level 1 about 30 frames, level 6 13 frames');
});

guard('real inputs: motions, pairs, buttons', () => {
  const cpu = createCpu({ level: 6, player: 0, seed: 1, fighter: A, opponent: B, rules });
  const seq = (id, face) => cpu.debugInputs(id, face, 10);
  const D = DOWN, DF = DOWN | RIGHT, F = RIGHT, DB = DOWN | LEFT;
  const s236 = seq('236L', 1);
  check(s236[0] === D && s236[1] === DF && s236[2] === (F | L), '236L is down, down-forward, forward + Light', JSON.stringify(s236.slice(0, 4)));
  const s623 = seq('623H', 1);
  check(s623[0] === F && s623[1] === D && s623[2] === (DF | H), '623H is forward, down, down-forward + Heavy', JSON.stringify(s623.slice(0, 4)));
  const sLeft = seq('236L', -1);
  check(sLeft[0] === D && sLeft[1] === (DOWN | LEFT) && sLeft[2] === (LEFT | L), '236L mirrors when facing left', JSON.stringify(sLeft.slice(0, 4)));
  const sPair = seq('236LM', 1);
  check(sPair[2] === (F | L | M), '236LM presses Light and Medium together (Oath)', JSON.stringify(sPair.slice(0, 4)));
  const sSup = seq('236236H', 1);
  check(sSup.slice(0, 6).join() === [D, DF, F, D, DF, F | H].join(), '236236H double motion', JSON.stringify(sSup.slice(0, 7)));
  const s2m = seq('2M', 1);
  check(s2m[0] === (D | M) && s2m[1] === (D | M) && s2m[2] === 0, '2M is down + Medium held 2 frames', JSON.stringify(s2m.slice(0, 3)));
  const sx = seq('4X', 1);
  check(sx[0] === (LEFT | X), '4X is back + Throw', JSON.stringify(sx.slice(0, 2)));
  const sv = seq('IX', 1);
  check(sv[0] === ((1 << 6) | X), 'IX (Vow) presses Interact and Throw together', JSON.stringify(sv.slice(0, 2)));
  void DB; void UP; void G;
});

guard('speed', () => {
  const cpu = createCpu({ level: 6, player: 0, seed: 3, fighter: A, opponent: B, rules });
  const v = makeView(); placeIdle(v);
  const script = createScript(B, lcg(4));
  for (let t = 0; t < 5000; t++) { script(v); cpu.think(v, null); }
  const t0 = process.hrtime.bigint();
  for (let t = 0; t < 50000; t++) { script(v); cpu.think(v, null); }
  const us = Number(process.hrtime.bigint() - t0) / 1000 / 50000;
  check(us < 50, `think() costs ${us.toFixed(2)} microseconds per frame (budget 50)`);
});

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
