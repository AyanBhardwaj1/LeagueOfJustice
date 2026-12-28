// Level skills that need no sim (owner: ai): throw techs, super reversals, armour (fake views).
//   node tests/ai/skill.test.mjs
// Prints ok/FAIL lines and "N passed, M failed".
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCpu } from '../../src/ai/cpu.js';
import { X, G, LEFT } from '../../src/core/input-bits.js';
import { makeView, placeIdle, setMove } from './fakeview.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
let passed = 0, failed = 0;
function check(cond, name, detail) {
  if (cond) { passed++; console.log(`ok ${name}`); } else { failed++; console.log(`FAIL ${name}${detail ? ': ' + detail : ''}`); }
}
function guard(name, fn) { try { fn(); } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')}`); } }

const rules = read('data/rules.json');
const MER = read('data/fighters/meridian.json');
const GRA = read('data/fighters/gravel_saint.json');
const escape = (rules.throw && rules.throw.escapeWindow) || 7;

// grabbed at frame 40: does the CPU press Throw inside the escape window?
function techRate(level, n) {
  let ok = 0;
  for (let s = 1; s <= n; s++) {
    const cpu = createCpu({ level, player: 0, seed: s * 7919, fighter: MER, opponent: GRA, rules });
    const v = makeView(); placeIdle(v, -0.4, 0.4);
    let teched = false;
    for (let t = 0; t < 40 + escape + 4; t++) {
      v.frame = t;
      if (t >= 40) { v.p[0].state = 'thrown'; v.p[1].state = 'throwing'; }
      const b = cpu.think(v, null);
      if (t >= 40 && t < 40 + escape && (b & X)) teched = true;
    }
    if (teched) ok++;
  }
  return ok / n;
}
guard('throw techs by level', () => {
  const r1 = techRate(1, 120), r3 = techRate(3, 120), r5 = techRate(5, 120), r6 = techRate(6, 120);
  check(r6 >= 0.75, `level 6 techs most throws (${(r6 * 100).toFixed(0)}% inside the ${escape}-frame window, needs 75%)`);
  check(r1 <= 0.15, `level 1 rarely techs (${(r1 * 100).toFixed(0)}%)`);
  check(r1 < r3 && r3 < r5 && r5 < r6, `throw techs rise with the level (${[r1, r3, r5, r6].map((x) => (x * 100).toFixed(0) + '%').join(' < ')})`);
});

// knocked down with a full bar and the opponent standing over it: how often does it get up with a super?
function wakeSuper(level, meter, n) {
  let sup = 0, rev = 0;
  for (let s = 1; s <= n; s++) {
    const cpu = createCpu({ level, player: 0, seed: s * 104729, fighter: MER, opponent: GRA, rules });
    const v = makeView(); placeIdle(v, -0.4, 0.35);
    v.p[0].meter = meter;
    let did = '';
    for (let t = 0; t < 120 && !did; t++) {
      v.frame = t;
      const q = v.p[0];
      if (t >= 30 && t < 60) { q.state = 'knockdown'; q.knockdown = 1; q.wakeIn = 60 - t; }
      else if (t >= 60 && t < 76) { q.state = 'wakeup'; q.knockdown = 1; q.wakeIn = 0; }
      else { q.state = 'idle'; q.knockdown = 0; q.wakeIn = 0; }
      cpu.think(v, null);
      if (cpu.doing === 'super reversal') did = 'super';
      else if (cpu.doing === 'reversal') did = 'rev';
    }
    if (did === 'super') sup++; else if (did === 'rev') rev++;
  }
  return { sup: sup / n, rev: rev / n };
}
guard('super reversals with a full bar', () => {
  const s6 = wakeSuper(6, 4000, 80), s3 = wakeSuper(3, 4000, 80), s1 = wakeSuper(1, 4000, 80), e6 = wakeSuper(6, 900, 80);
  check(s6.sup >= 0.15, `level 6 gets up with a super on a full bar (${(s6.sup * 100).toFixed(0)}% of wake-ups)`);
  check(s1.sup === 0 && s3.sup < s6.sup, `super reversals rise with the level (L1 ${(s1.sup * 100).toFixed(0)}%, L3 ${(s3.sup * 100).toFixed(0)}%, L6 ${(s6.sup * 100).toFixed(0)}%)`);
  check(e6.sup === 0, `no super reversal without the bar (${(e6.sup * 100).toFixed(0)}% at 900 meter)`);
});

// a slow attack seen coming at close range: heavies answer with an armoured move, by level and hero type
const SLOW = JSON.parse(JSON.stringify(MER));
{ const m = SLOW.moves.find((x) => x.id === 'f5H'); m.startup += 14; for (const h of m.hits) h.at += 14; }
function armourRate(level, me, n) {
  let arm = 0;
  for (let s = 1; s <= n; s++) {
    const cpu = createCpu({ level, player: 0, seed: s * 15485863, fighter: me, opponent: SLOW, rules });
    const v = makeView(); placeIdle(v, -0.4, 0.4);
    let seen = false;
    for (let t = 0; t < 120 && !seen; t++) {
      v.frame = t;
      if (t >= 40) setMove(v, 1, SLOW, 'f5H', t - 39); else placeIdle(v, -0.4, 0.4);
      cpu.think(v, null);
      if (cpu.doing === 'armour through') seen = true;
    }
    if (seen) arm++;
  }
  return arm / n;
}
guard('armour through attacks', () => {
  const g6 = armourRate(6, GRA, 60), g1 = armourRate(1, GRA, 60), m6 = armourRate(6, MER, 60);
  check(g6 >= 0.3, `level 6 grappler armours through a slow attack it sees coming (${(g6 * 100).toFixed(0)}%)`);
  check(g1 === 0, `level 1 never does (${(g1 * 100).toFixed(0)}%)`);
  check(m6 < g6, `an all-rounder without free armour does it less (${(m6 * 100).toFixed(0)}% vs ${(g6 * 100).toFixed(0)}%)`);
});

// no guard (view noGuard: Ossuary's Going under, a decree): it never holds back or presses Guard, and it acts instead
function noGuardRun(level, n) {
  let held = 0, acted = 0, frames = 0;
  for (let s = 1; s <= n; s++) {
    const cpu = createCpu({ level, player: 0, seed: s * 104729, fighter: MER, opponent: SLOW, rules });
    const v = makeView(); placeIdle(v, -0.4, 0.4);
    let did = false;
    for (let t = 0; t < 90; t++) {
      v.frame = t;
      if (t >= 40) setMove(v, 1, SLOW, 'f5H', t - 39); else placeIdle(v, -0.4, 0.4);
      v.p[0].noGuard = true;
      const b = cpu.think(v, null);
      if (t >= 40) { frames++; if ((b & G) !== 0 || ((b & LEFT) !== 0 && /guard|block/.test(cpu.doing))) held++; }   // back dash and jump back are fine
      if (/^no guard|^back dash|^jump/.test(cpu.doing)) did = true;
    }
    if (did) acted++;
  }
  return { held: held / Math.max(1, frames), acted: acted / n };
}
guard('no guard', () => {
  const r6 = noGuardRun(6, 40), r1 = noGuardRun(1, 40);
  check(r6.held === 0 && r1.held === 0, `with no guard it never holds back to block or presses Guard (level 6 ${(r6.held * 100).toFixed(1)}%, level 1 ${(r1.held * 100).toFixed(1)}% of frames)`);
  check(r6.acted >= 0.7, `level 6 gets through, beats or gets away from an attack it cannot block (${(r6.acted * 100).toFixed(0)}%)`);
  check(r1.acted < r6.acted, `level 1 does it less (${(r1.acted * 100).toFixed(0)}%)`);
});

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
