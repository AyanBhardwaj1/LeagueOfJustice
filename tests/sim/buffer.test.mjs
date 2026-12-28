// Input buffer: a normal pressed up to rules.input.linkWindow (5) frames before the first free frame comes out on
// it (6 is too early); a special up to rules.input.buffer (8) frames early (9 is too early); a button pair
// (Oath) may be split over rules.input.pairWindow (2) frames. Owner: sim.
//   node tests/sim/buffer.test.mjs
import { createMatch, step, resetPositions, setOption } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import * as E from '../../src/sim/events.js';
import { R, FIGHTERS, STAGES, makeChecker, dirBits, read, L, M, H } from './_lib.mjs';

const { check, done } = makeChecker();
const v = createView();
const mk = () => {
  const m = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  resetPositions(m, 'center');
  setOption(m, 'infiniteMeter', true);   // Oath versions cost meter
  for (let i = 0; i < 30; i++) step(m, 0, 0);
  return m;
};
const id = (i) => FIGHTERS.meridian.table.ids[i];
// play inputs[f] for p0, collect p0 MOVE_START as [frame, id]
function play(m, inputs, n) {
  const out = [];
  for (let f = 0; f < n; f++) {
    step(m, inputs[f] || 0, 0);
    for (let k = 0; k < m.events.count; k++) {
      const o = k * 8;
      if (m.events.data[o] === E.MOVE_START && m.events.data[o + 2] === 0) out.push([f, id(m.events.data[o + 3])]);
    }
  }
  return out;
}
// the first free frame after a whiffed f5H
let FREE = -1;
{
  const m = mk();
  for (let f = 0; f < 80 && FREE < 0; f++) { step(m, f === 0 ? H : 0, 0); fillView(m, v); if (f > 0 && v.p[0].state !== 'attack') FREE = f; }
  check(FREE > 20, `a whiffed far 5H ends on frame ${FREE}`);
}
// normals: link window
for (let k = 1; k <= R.linkWindow + 1; k++) {
  const ins = []; ins[0] = H; ins[FREE - k] = M;
  const st = play(mk(), ins, FREE + 12);
  const second = st.find((s) => s[0] > 0);
  if (k <= R.linkWindow) check(second && second[0] === FREE && /5M/.test(second[1]), `M pressed ${k} frame(s) before the end comes out on the first free frame`, JSON.stringify(st));
  else check(!second, `M pressed ${k} frames before the end is dropped (link window ${R.linkWindow})`, JSON.stringify(st));
}
// specials: buffer window
for (const k of [1, 4, R.buffer, R.buffer + 1]) {
  const ins = []; ins[0] = H;
  ins[FREE - k - 2] = dirBits(2, 1); ins[FREE - k - 1] = dirBits(3, 1); ins[FREE - k] = dirBits(6, 1) | M;
  const st = play(mk(), ins, FREE + 12);
  const second = st.find((s) => s[0] > 0);
  if (k <= R.buffer) check(second && second[0] === FREE && second[1] === '236M', `236M entered ${k} frame(s) before the end comes out on the first free frame`, JSON.stringify(st));
  else check(!second || second[1] !== '236M', `236M entered ${k} frames before the end is dropped (buffer ${R.buffer})`, JSON.stringify(st));
}
// pairs: L then M up to pairWindow frames later is the Oath version
for (let k = 0; k <= R.pairWindow + 1; k++) {
  const ins = [dirBits(2, 1), dirBits(3, 1)];
  ins[2] = dirBits(6, 1) | L;
  ins[2 + k] = (ins[2 + k] || 0) | M;
  const st = play(mk(), ins, 20);
  const last = st.length ? st[st.length - 1][1] : '';
  if (k <= R.pairWindow) check(last === '236LM', `236 + L, M ${k} frame(s) later: 236LM (pair window ${R.pairWindow})`, JSON.stringify(st));
  else check(last === '236L', `236 + L, M ${k} frames later: stays 236L`, JSON.stringify(st));
}
// pair upgrade of a move that spends a trait var (Ledger's 236L spends his shield): the spend is given back
// while the upgrade is judged, so 236L then M a frame later is 236LM
{
  const { compileFighter } = await import('../../src/data/load.js');
  const Lay = await import('../../src/sim/layout.js');
  const A = compileFighter(read('data/fighters/ledger.json'), R);
  const m = createMatch({ fighters: [A, FIGHTERS.meridian], rules: R, stage: STAGES.greybox, seed: 1, mode: 'training' });
  resetPositions(m, 'center'); for (let i = 0; i < 20; i++) step(m, 0, 0);
  m.S[Lay.pOff(0) + Lay.P_METER] = 4000;
  const seq = [dirBits(2, 1), dirBits(2, 1), dirBits(3, 1), dirBits(3, 1), dirBits(6, 1) | L, dirBits(6, 1) | L | M];
  const out = [];
  for (let f = 0; f < 30; f++) { step(m, f < seq.length ? seq[f] : 0, 0); for (let k = 0; k < m.events.count; k++) if (m.events.data[k * 8] === E.MOVE_START && m.events.data[k * 8 + 2] === 0) out.push(m.T[0].ids[m.events.data[k * 8 + 3]]); }
  check(out.join(' ') === '236L 236LM', "a pair upgrade gives back the first move's trait-var spend while it is judged (Ledger 236L, M: 236LM)", out.join(' '));
}
done();
