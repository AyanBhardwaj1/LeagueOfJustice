// No infinite combos: the most damaging route the frame data allows stays <= 55% of the defender's health without
// meter (brief section 11). The bound search (bound.mjs) is generous on purpose: counter-hit starts, walls and an
// armed stage break always available, no spacing in the air. Also: the listed bread-and-butter combos really connect.
import { runner, rules as loadRules, fighterIds, fighter } from './lib.mjs';
import { bestCombo, routeCombo } from './bound.mjs';

const { test, check, done } = runner();
const rules = loadRules();
const ids = fighterIds();
const fs = Object.fromEntries(ids.map((id) => [id, fighter(id)]));
const half = (f) => Math.max(...f.hurt.stand.map((b) => Math.max(-b[0], b[0] + b[2])));
const pushHalf = (f) => Math.max(-f.push.stand[0], f.push.stand[0] + f.push.stand[2]);

for (const a of ids) {
  for (const d of ids) {
    const A = fs[a], D = fs[d];
    const opts = { defHalf: half(D), startDist: pushHalf(A) + pushHalf(D) };
    const t0 = Date.now();
    const b = bestCombo(A, rules, opts);
    const pct = (100 * b.damage) / D.health;
    console.log(`  ${a} vs ${d}: best meterless ${b.damage} (${pct.toFixed(1)}%) ${b.counter ? 'counter hit, ' : ''}${b.route.join(' > ')} [${Date.now() - t0} ms]`);
    check(pct <= 55, `${a} vs ${d}: no meterless combo above 55% (${pct.toFixed(1)}%)`);
    const bm = bestCombo(A, rules, { ...opts, allowMeter: true });
    console.log(`  ${a} vs ${d}: best with meter ${bm.damage} (${((100 * bm.damage) / D.health).toFixed(1)}%) ${bm.route.join(' > ')}`);
    check(bm.damage >= b.damage, `${a} vs ${d}: meter adds damage, never less`);
  }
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
for (const id of ids) {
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
