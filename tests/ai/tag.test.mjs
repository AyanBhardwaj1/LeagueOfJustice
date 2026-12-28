// Tag-team decisions (contract 11) and hero-type play styles (docs/RECAST.md). Owner: ai.
//   node tests/ai/tag.test.mjs
// Uses synthetic views with the contract's view.team, so it runs before (and without) the sim's tag mode.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCpu } from '../../src/ai/cpu.js';
import { TAG, ASSIST } from '../../src/core/input-bits.js';
import { archetypeOf, styleFor, STYLE_OF } from '../../src/ai/styles.js';
import { makeView, placeIdle } from './fakeview.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
let passed = 0, failed = 0;
function check(cond, name, detail) {
  if (cond) { passed++; console.log(`ok ${name}`); } else { failed++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ''}`); }
}
function test(name, fn) { try { fn(); } catch (e) { failed++; console.log(`FAIL ${name}: ${String(e && e.stack || e).split('\n').slice(0, 2).join(' ')}`); } }

const rules = read('data/rules.json');
const fighter = (id) => read(`data/fighters/${id}.json`);
const A1 = fighter('meridian'), A2 = fighter('staccato'), B1 = fighter('gravel_saint'), B2 = fighter('breaker_nine');

function tagView(pointHp, red, partnerHp) {
  const v = makeView(); placeIdle(v, -2.0, 2.0);
  v.mode = 'tag';
  v.p[0].id = A1.id; v.p[1].id = B1.id;
  v.p[0].health = pointHp; v.p[0].healthMax = A1.health || 10000; v.p[0].recover = red;
  v.team = [
    { point: 0, partner: { id: A2.id, health: partnerHp, red: 0, present: false, x: 0, y: 0, state: 'off', assistCooldown: 0 } },
    { point: 0, partner: { id: B2.id, health: 10000, red: 0, present: false, x: 0, y: 0, state: 'off', assistCooldown: 0 } },
  ];
  return v;
}
function teamCpu(level, seed) {
  return createCpu({ level, player: 0, seed, mode: 'tag', team: [A1, A2], opponents: [B1, B2], rules });
}
// frames until the CPU presses `bit`, or -1 within n frames
function firstPress(cpu, v, bit, n) {
  for (let t = 0; t < n; t++) { const b = cpu.think(v, null); if ((b & bit) !== 0) return t; }
  return -1;
}

test('tag', () => {
  // badly hurt on point, healthy partner, opponent far away: tags out
  let tagged = 0;
  for (let s = 1; s <= 10; s++) if (firstPress(teamCpu(6, s), tagView(1500, 0, 9000), TAG, 600) >= 0) tagged++;
  check(tagged >= 8, 'level 6 tags out when low on health and the partner is healthy', `${tagged} of 10`);

  // lots of red health on point: tags out to let it recover
  let redTag = 0;
  for (let s = 1; s <= 10; s++) if (firstPress(teamCpu(6, s), tagView(6000, 3500, 9000), TAG, 600) >= 0) redTag++;
  check(redTag >= 7, 'level 6 tags out when a lot of its health is red', `${redTag} of 10`);

  // healthy, nothing red: stays in
  let stay = 0;
  for (let s = 1; s <= 10; s++) if (firstPress(teamCpu(6, s), tagView(9500, 0, 9000), TAG, 600) < 0) stay++;
  check(stay >= 9, 'a healthy point fighter does not tag out', `${stay} of 10 stayed`);

  // partner worse off than point: no tag
  let noSwap = 0;
  for (let s = 1; s <= 10; s++) if (firstPress(teamCpu(6, s), tagView(1500, 0, 1000), TAG, 600) < 0) noSwap++;
  check(noSwap >= 9, 'no tag when the partner is in worse shape', `${noSwap} of 10 stayed`);

  // versus: never presses TAG or ASSIST even with a team view
  const vs = createCpu({ level: 6, player: 0, seed: 3, fighter: A1, opponent: B1, rules });
  check(firstPress(vs, tagView(1500, 3000, 9000), TAG | ASSIST, 900) < 0, 'in versus the CPU never presses Tag or Assist');

  // level 1 is slower and less reliable about it than level 6
  let t1 = 0, t6 = 0;
  for (let s = 1; s <= 12; s++) {
    const a = firstPress(teamCpu(1, s), tagView(2000, 0, 9000), TAG, 600); t1 += a < 0 ? 600 : a;
    const b = firstPress(teamCpu(6, s), tagView(2000, 0, 9000), TAG, 600); t6 += b < 0 ? 600 : b;
  }
  check(t6 < t1, 'level 6 tags a hurt point fighter out sooner than level 1', `average frames ${(t6 / 12) | 0} vs ${(t1 / 12) | 0}`);
});

test('assist', () => {
  // an approach gets covered by an assist sometimes; never while it is on cooldown
  let used = 0, onCd = 0;
  for (let s = 1; s <= 12; s++) {
    if (firstPress(teamCpu(6, s), tagView(9000, 0, 9000), ASSIST, 900) >= 0) used++;
    const v2 = tagView(9000, 0, 9000); v2.team[0].partner.assistCooldown = 300;
    if (firstPress(teamCpu(6, s), v2, ASSIST, 900) >= 0) onCd++;
  }
  check(used >= 3, 'level 6 calls assists in neutral', `${used} of 12`);
  check(onCd === 0, 'no assist while it is on cooldown', `${onCd} of 12`);
});

test('point follows the view', () => {
  const cpu = teamCpu(6, 5);
  const v = tagView(9000, 0, 9000);
  for (let t = 0; t < 60; t++) cpu.think(v, null);
  const k0 = cpu.knowledge;
  v.p[0].id = A2.id; v.team[0].partner.id = A1.id;
  for (let t = 0; t < 5; t++) cpu.think(v, null);
  check(cpu.knowledge !== k0 && cpu.style === styleFor(archetypeOf(A2)).name, 'after a tag the CPU plays the fighter now on point', `style ${cpu.style}`);
  const ok0 = cpu.opponentKnowledge;
  v.p[1].id = B2.id;
  for (let t = 0; t < 5; t++) cpu.think(v, null);
  check(cpu.opponentKnowledge !== ok0, "it also follows the opponent's point fighter");
});

test('styles', () => {
  check(archetypeOf(fighter('breaker_nine')) === 'zoner' && archetypeOf(fighter('gravel_saint')) === 'grappler' &&
    archetypeOf(fighter('staccato')) === 'rushdown', 'hero types: Breaker Nine zones, Gravel Saint grapples, Staccato rushes');
  const ids = existsSync(join(ROOT, 'data/roster.json')) ? read('data/roster.json').fighters.map((f) => f.id) : [];
  const missing = ids.filter((id) => !STYLE_OF[id]);
  check(missing.length === 0, 'every roster id has a play style', missing.join(', '));
  check(styleFor('zoner').range > styleFor('grappler').range, 'zoners keep further out than grapplers');
});

// a grappler and a zoner in the same fake neutral: the grappler walks in, the zoner stays out
test('style shows in play', () => {
  const count = (json, opp, seed) => {
    const cpu = createCpu({ level: 6, player: 0, seed, fighter: json, opponent: opp, rules });
    const v = makeView(); placeIdle(v, -2.2, 2.2);
    let fwd = 0;
    for (let t = 0; t < 1500; t++) { const b = cpu.think(v, null); if (b & 1024) fwd++; }
    return fwd;
  };
  let zF = 0, gF = 0;
  for (let s = 1; s <= 4; s++) { zF += count(B2, A1, s); gF += count(B1, A1, s); }
  check(gF > zF, 'the grappler walks in more than the zoner', `forward frames ${gF} vs ${zF}`);
});

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
