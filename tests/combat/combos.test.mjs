// qa-timeout: 600
// No infinite combos: the most damaging route the frame data allows stays <= 55% of the defender's health without
// meter (brief section 11). The bound search (bound.mjs) is generous on purpose: counter-hit starts, walls and an
// armed stage break always available, no spacing in the air. Also: the listed bread-and-butter combos really connect.
import { runner, rules as loadRules, fighterIds, fighter } from './lib.mjs';
import { bestCombo, routeCombo } from './bound.mjs';

const { test, check, done } = runner();
const rules = loadRules();
// Optional fighter ids after the file name check only those attackers (still against the whole roster's corner):
//   node tests/combat/combos.test.mjs redline ossuary
const only = process.argv.slice(2).filter((x) => !x.startsWith('-'));
const all = fighterIds();
const ids = all;
const attackers = only.length ? all.filter((id) => only.includes(id)) : all;
const fs = Object.fromEntries(ids.map((id) => [id, fighter(id)]));
const half = (f) => Math.max(...f.hurt.stand.map((b) => Math.max(-b[0], b[0] + b[2])));
const pushHalf = (f) => Math.max(-f.push.stand[0], f.push.stand[0] + f.push.stand[2]);

// One search per attacker at the most generous corner of the roster: the widest defender hurtbox, the closest start,
// checked against the lowest health on the roster. Every real pairing is no easier than this, so 2 searches per fighter
// (not 2 x fighters) cover all of them; the test stays fast as the roster grows to 24.
const widest = Math.max(...ids.map((id) => half(fs[id])));
const lowest = Math.min(...ids.map((id) => fs[id].health));
const nearestPush = Math.min(...ids.map((id) => pushHalf(fs[id])));
for (const a of attackers) {
  const A = fs[a];
  const opts = { defHalf: widest, startDist: pushHalf(A) + nearestPush };
  const t0 = Date.now();
  const b = bestCombo(A, rules, opts);
  const pct = (100 * b.damage) / lowest;
  console.log(`  ${a}: best meterless ${b.damage} (${pct.toFixed(1)}% of ${lowest}) ${b.counter ? 'counter hit, ' : ''}${b.route.join(' > ')} [${Date.now() - t0} ms]`);
  check(pct <= 55, `${a} vs any defender: no meterless combo above 55% (${pct.toFixed(1)}% of the lowest health, ${lowest})`);
  const bm = bestCombo(A, rules, { ...opts, allowMeter: true });
  console.log(`  ${a}: best with meter ${bm.damage} (${((100 * bm.damage) / lowest).toFixed(1)}%) ${bm.route.join(' > ')}`);
  check(bm.damage >= b.damage, `${a}: meter adds damage, never less`);
}

// Bread-and-butter routes from docs/combat.md must connect (vs the same fighter, from close range).
const BNB = {
  meridian: [
    ['c5L', '5LL', '5LLL'],
    ['2L', '2LL', '2M', '236H'],
    ['c5M', '5MM', '5MMH', '623H'],
    ['c5H', '214H', 'f5M', 'f5H', '623M'],
    ['3H', '623H'],
    ['j.H', 'c5M', 'c5H', '214H'],
    ['c5M', 'c5H', '214M', '236236H'],
  ],
  gravel_saint: [
    ['c5L', '5LL', '5LLL'],
    ['2L', '2LL', '2M', '22H'],
    ['c5M', '5MM', '5MMH', '623H'],
    ['c5H', '236H', 'dM', 'c5H', '623L'],
    ['3H', '623H'],
    ['j.H', 'c5H', '236M'],
    ['c5M', 'c5H', '236M', '236236H'],
  ],
};
for (const id of attackers) {
  for (const r of BNB[id] || []) {
    const f = fs[id];
    const res = routeCombo(f, rules, r, { defHalf: half(f), startDist: 2 * pushHalf(f) });
    console.log(`  ${id}: ${r.join(' > ')} = ${res.damage}`);
    check(!res.error, `${id}: ${r.join(' > ')} connects`, res.error);
  }
}
test('a route that should not connect is refused (sanity of the checker)', () => {
  const r = routeCombo(fs.meridian, rules, ['f5H', 'c5L']);
  return r.error ? true : 'f5H > c5L should not link';
});
done();
