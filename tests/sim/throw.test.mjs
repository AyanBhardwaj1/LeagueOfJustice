// Throws: escape with Throw within the move's escape window (7) after the grab (hit stop frames don't count),
// a Throw pressed up to 2 frames before the grab also escapes, later or earlier presses fail, and a throw that
// punishes a recovering defender cannot be escaped (rules.punish.throwNoEscape). Owner: sim.
//   node tests/sim/throw.test.mjs
import { createMatch, step, resetPositions } from '../../src/sim/sim.js';
import * as E from '../../src/sim/events.js';
import * as Lay from '../../src/sim/layout.js';
import { R, FIGHTERS, STAGES, makeChecker, H, X } from './_lib.mjs';

const { check, done } = makeChecker();
const mk = (layout) => {
  const m = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  resetPositions(m, layout);
  for (let i = 0; i < 30; i++) step(m, 0, 0);
  return m;
};
const ESC = (FIGHTERS.meridian.json.moves.find((x) => x.id === 'X').throw || {}).escape || R.throwEscape;
// Meridian throws (X on frame 1) while Gravel Saint is in the startup of close 5H (H on frame 0);
// Gravel Saint presses X on frame `at` (or never)
function play(at, n = 40) {
  const m = mk('close');
  const log = [];
  for (let f = 0; f < n; f++) {
    step(m, f === 1 ? X : 0, f === 0 ? H : (f === at ? X : 0));
    for (let k = 0; k < m.events.count; k++) log.push([f, ...Array.from(m.events.data.subarray(k * 8, k * 8 + 8))]);
  }
  return log;
}
const base = play(-1);
const grab = base.find((e) => e[1] === E.THROW);
const G = grab ? grab[0] : -1;
check(G > 0 && grab[5] === ESC, `the throw grabs on frame ${G} with escape window ${ESC}`, JSON.stringify(grab));
check(!base.some((e) => e[1] === E.THROW_ESCAPE), 'without a Throw press there is no escape');
const escaped = (at) => play(at).some((e) => e[1] === E.THROW_ESCAPE);
const last = G + R.hitstopThrow + ESC;
check(escaped(G + 1) && escaped(G + R.hitstopThrow + 1) && escaped(last), `Throw on frames ${G + 1}..${last} after the grab escapes (hit stop ${R.hitstopThrow} + window ${ESC})`);
check(!escaped(last + 1), `Throw ${last + 1 - G} frames after the grab is too late`);
check(escaped(G) && escaped(G - 1) && escaped(G - 2), 'Throw on the grab frame or up to 2 frames before it escapes');
check(!escaped(G - 3), 'Throw 3 frames before the grab is spent (no escape)');

// punish: Gravel Saint whiffs far 5H; Meridian is put next to it during the recovery and throws: no escape
{
  const m = mk('center');
  const o0 = Lay.pOff(0), o1 = Lay.pOff(1);
  let rec = -1;
  const log = [];
  for (let f = 0; f < 60; f++) {
    let b1 = 0, b2 = f === 0 ? H : 0;
    if (rec < 0 && m.S[o1 + Lay.P_STATE] === Lay.ST_ATTACK && m.S[o1 + Lay.P_MOVE_T] > 20) {
      rec = f;
      m.S[o0 + Lay.P_X] = m.S[o1 + Lay.P_X] - 6000;
      b1 = X;
    }
    if (rec >= 0 && f > rec + 4) b2 = X;
    step(m, b1, b2);
    for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8)));
  }
  const th = log.find((e) => e[0] === E.THROW);
  check(th && th[4] === 0, 'a throw on a recovering (punishable) defender has escape window 0', JSON.stringify(th));
  check(!log.some((e) => e[0] === E.THROW_ESCAPE), 'and Throw presses do not escape it');
}
done();
