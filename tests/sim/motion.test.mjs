// Motion inputs: all 11 motions through motionMask, forgiving 623, skipped diagonals, the 15-frame window, the
// 24-frame window of double motions, and charge [4]6 / [2]8 (40 frames held, 8 frames grace) end to end. Owner: sim.
//   node tests/sim/motion.test.mjs
import { createMatch, step, resetPositions, setOption } from '../../src/sim/sim.js';
import { motionMask } from '../../src/sim/motion.js';
import { MOTION_BY_ID, compileFighter } from '../../src/data/load.js';
import * as E from '../../src/sim/events.js';
import { R, FIGHTERS, STAGES, read, makeChecker, dirBits, L } from './_lib.mjs';

const { check, done } = makeChecker();
const W = R.motionWindow, W2 = R.doubleWindow;

function fresh(a = FIGHTERS.meridian) {
  const m = createMatch({ fighters: [a, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  setOption(m, 'infiniteMeter', true);
  resetPositions(m, 'center');
  for (let i = 0; i < 40; i++) step(m, 0, 0);
  return m;
}
// feed numpad directions (player 0 faces right), one per frame; 'n' = neutral
function feed(m, seq) { for (const d of seq) step(m, d === 'n' ? 0 : dirBits(+d, 1), 0); }
const has = (m, id) => ((motionMask(m.S, 0, 1, W, W2, 0, 0) >>> MOTION_BY_ID[id]) & 1) === 1;

// ---- every motion, written out in full
const full = { 236: '236', 214: '214', 623: '623', 421: '421', 41236: '41236', 63214: '63214', 22: '252',
  236236: '236236', 214214: '214214' };
for (const [id, seq] of Object.entries(full)) {
  const m = fresh();
  feed(m, seq.split(''));
  check(has(m, id), `motion ${id}: ${seq} is recognised`);
}
// ---- the reversed (left-facing) side reads the same motion
{
  const m = fresh();
  for (const d of [2, 3, 6]) step(m, dirBits(d, -1), 0);
  check(((motionMask(m.S, 0, -1, W, W2, 0, 0) >>> MOTION_BY_ID[236]) & 1) === 1, 'a left-facing 236 (2, 1, 4 on screen) is a 236');
  check(!has(m, 236), 'the same inputs read for a right-facing fighter are not a 236');
}
// ---- skipped diagonals
for (const [id, seq] of [[236, '26'], [214, '24'], [41236, '426'], [63214, '624'], [236236, '2626']]) {
  const m = fresh();
  feed(m, seq.split(''));
  check(has(m, id), `motion ${id} with the diagonals skipped (${seq})`);
}
// ---- forgiving 623 (6236, 3236) and a plain 6 2 3; but 236 is not a 623
for (const seq of ['6236', '3236', '623', '6n23']) {
  const m = fresh();
  feed(m, seq.split(''));
  check(has(m, 623), `623 also from ${seq}`);
}
{
  const m = fresh();
  feed(m, '236'.split(''));
  check(!has(m, 623), '236 alone is not a 623');
  check(!has(m, 236236), 'one 236 is not a 236236');
}
// ---- the window: 15 frames for single motions, 24 for doubles
{
  let m = fresh();
  feed(m, ['2', ...Array(W - 2).fill('n'), '6']);    // 2 is W-1 frames back: inside
  check(has(m, 236), `236 with the 2 ${W - 1} frames before the 6 (window ${W})`);
  m = fresh();
  feed(m, ['2', ...Array(W - 1).fill('n'), '6']);    // W frames back: outside
  check(!has(m, 236), `236 with the 2 ${W} frames before the 6 is too slow`);
  m = fresh();
  feed(m, ['2', ...Array(W2 - 5).fill('n'), '6', '2', '3', '6']);
  check(has(m, 236236), `236236 over ${W2 - 1} frames (double window ${W2})`);
  m = fresh();
  feed(m, ['2', ...Array(W2 - 2).fill('n'), '6', '2', '3', '6']);
  check(!has(m, 236236), `236236 over ${W2 + 2} frames is too slow`);
}
// ---- end to end: 236 + L starts the special in neutral; a late button (past the window) does not
{
  const id = FIGHTERS.meridian.table.ids.find((x) => x === '236L');
  let m = fresh(); const log = [];
  feed(m, ['2', '3']); step(m, dirBits(6, 1) | L, 0);
  for (let i = 0; i < m.events.count; i++) log.push(m.events.data[i * 8] === E.MOVE_START ? m.events.data[i * 8 + 3] : -1);
  const want = FIGHTERS.meridian.find('236L');
  check(id && log.includes(want), '236 + L in neutral starts 236L');
  m = fresh();
  feed(m, ['2', '3', '6', ...Array(W).fill('n')]);
  step(m, L, 0);
  let started = -1;
  for (let i = 0; i < m.events.count; i++) if (m.events.data[i * 8] === E.MOVE_START) started = m.events.data[i * 8 + 3];
  check(started !== want, `L ${W + 1} frames after the 6 is a plain L, not 236L`, `${started}`);
}
// ---- charge: breaker_nine [4]6 and [2]8, held 40 frames, 8 frames of grace after release
{
  const B9 = compileFighter(read('data/fighters/breaker_nine.json'), R);
  const tryCharge = (dirHold, dirGo, hold, gap) => {
    const m = fresh(B9);
    for (let i = 0; i < hold; i++) step(m, dirBits(dirHold, 1), 0);
    for (let i = 0; i < gap; i++) step(m, 0, 0);
    step(m, dirBits(dirGo, 1) | L, 0);
    for (let i = 0; i < m.events.count; i++) if (m.events.data[i * 8] === E.MOVE_START) return B9.table.ids[m.events.data[i * 8 + 3]];
    return '';
  };
  const cf = R.chargeFrames, g = R.chargeGrace;
  check(tryCharge(4, 6, cf, 0) === '[4]6L', `[4]6L after ${cf} frames of back charge`, tryCharge(4, 6, cf, 0));
  check(tryCharge(4, 6, cf - 1, 0) !== '[4]6L', `no [4]6L after ${cf - 1} frames`, tryCharge(4, 6, cf - 1, 0));
  check(tryCharge(1, 6, cf, 0) === '[4]6L', 'down-back charges back too');
  check(tryCharge(4, 6, cf, g - 1) === '[4]6L', `[4]6L with ${g - 1} neutral frames between release and 6 (grace ${g})`);
  check(tryCharge(4, 6, cf, g) !== '[4]6L', `no [4]6L with ${g} neutral frames between`, tryCharge(4, 6, cf, g));
  check(tryCharge(2, 8, cf, g - 1) === '[2]8L', `[2]8L with ${g - 1} neutral frames between`);
  check(tryCharge(2, 8, cf, 0) === '[2]8L', `[2]8L after ${cf} frames of down charge`, tryCharge(2, 8, cf, 0));
  check(tryCharge(2, 8, cf - 1, 0) !== '[2]8L', `no [2]8L after ${cf - 1} frames`);
}
done();
