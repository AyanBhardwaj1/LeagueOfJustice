// Juggle limit: an airborne defender can be hit while juggle points used + the hit's points <= rules.juggle.limit
// (6); past that they are strike invulnerable until they land. A rules copy with a high limit shows the difference.
// Owner: sim.   node tests/sim/juggle.test.mjs
import { createMatch, step, resetPositions } from '../../src/sim/sim.js';
import * as E from '../../src/sim/events.js';
import * as Lay from '../../src/sim/layout.js';
import { compileRules } from '../../src/data/load.js';
import { R, RULES_JSON, FIGHTERS, STAGES, makeChecker, L } from './_lib.mjs';

const { check, done } = makeChecker();
const HIGH = compileRules(Object.assign({}, RULES_JSON, { juggle: Object.assign({}, RULES_JSON.juggle, { limit: 100 }) }));
// Gravel Saint in the air (60 cm, in air hit stun) with `used` juggle points; Meridian jabs (1 juggle point)
function jab(rules, used) {
  const m = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules, stage: STAGES.greybox, seed: 1, mode: 'training' });
  resetPositions(m, 'close');
  for (let i = 0; i < 30; i++) step(m, 0, 0);
  const o = Lay.pOff(1);
  m.S[o + Lay.P_AIR] = 1; m.S[o + Lay.P_Y] = 6000; m.S[o + Lay.P_STATE] = Lay.ST_HIT_AIR; m.S[o + Lay.P_HITSTUN] = 40;
  m.S[o + Lay.P_VY] = 0; m.S[o + Lay.P_JUGGLE] = used;
  for (let f = 0; f < 12; f++) {
    step(m, f === 0 ? L : 0, 0);
    for (let k = 0; k < m.events.count; k++) if (m.events.data[k * 8] === E.HIT) return { hit: true, after: m.S[o + Lay.P_JUGGLE] };
  }
  return { hit: false, after: m.S[o + Lay.P_JUGGLE] };
}
const lim = R.juggleLimit;
check(lim === 6, `rules.juggle.limit is ${lim}`);
const a = jab(R, 0);
check(a.hit && a.after > 0, 'a fresh airborne defender is hit and the hit adds juggle points', JSON.stringify(a));
check(jab(R, lim - 1).hit, `with ${lim - 1} points used, a 1-point hit still connects`);
check(!jab(R, lim).hit, `with ${lim} points used, a 1-point hit passes through (over the limit)`);
check(jab(HIGH, lim).hit && jab(HIGH, 40).hit, 'with limit 100 the same hits connect');
// points reset on landing: over the limit in the air, then on the ground they are 0 again
{
  const m = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  resetPositions(m, 'close');
  for (let i = 0; i < 30; i++) step(m, 0, 0);
  const o = Lay.pOff(1);
  m.S[o + Lay.P_AIR] = 1; m.S[o + Lay.P_Y] = 6000; m.S[o + Lay.P_STATE] = Lay.ST_HIT_AIR; m.S[o + Lay.P_HITSTUN] = 40;
  m.S[o + Lay.P_VY] = 0; m.S[o + Lay.P_JUGGLE] = lim;
  for (let f = 0; f < 150; f++) step(m, 0, 0);
  check(!m.S[o + Lay.P_AIR] && m.S[o + Lay.P_JUGGLE] === 0, 'juggle points are 0 again after landing', `${m.S[o + Lay.P_JUGGLE]}`);
}
done();
