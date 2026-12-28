// Determinism: random-input rounds run twice must produce identical state hashes (owner: sim).
//   node tests/sim/determinism.test.mjs [--rounds 2000]
// Rounds are shortened to 10 s so 2000 rounds stay quick; everything else is the real data.
import { createMatch, step, hash, save, restore, snapshotSize } from '../../src/sim/sim.js';
import { compileRules } from '../../src/data/load.js';
import { RULES_JSON, FIGHTERS, STAGES, makeChecker, arg, xorshift } from './_lib.mjs';
import { ROUND_END, MATCH_END } from '../../src/sim/events.js';

const ROUNDS = +arg('rounds', 2000);
const rj = JSON.parse(JSON.stringify(RULES_JSON));
rj.round = Object.assign({}, rj.round, { frames: 600, seconds: 10 });
const R = compileRules(rj);
const ids = Object.keys(FIGHTERS), stages = Object.keys(STAGES);
const { check, done } = makeChecker();

function inputs(rnd) {
  // a random-ish player: holds a direction and maybe buttons for 1..12 frames
  const st = { left: 0, bits: 0 };
  return () => {
    if (st.left-- <= 0) {
      st.left = 1 + (rnd() % 12);
      const d = 1 + (rnd() % 9);
      const x = ((d - 1) % 3) - 1, y = d >= 7 ? 1 : (d <= 3 ? -1 : 0);
      let b = (x > 0 ? 1024 : x < 0 ? 512 : 0) | (y > 0 ? 128 : y < 0 ? 256 : 0);
      const r = rnd() % 100;
      if (r < 45) b |= 1 << (rnd() % 7);
      if (r < 12) b |= 1 << (rnd() % 7);
      st.bits = b;
    }
    return st.bits;
  };
}

// one pass: returns the list of hashes at each round end
function pass(withSnapshots) {
  const hashes = [];
  let rounds = 0, matchNo = 0, snaps = 0;
  while (rounds < ROUNDS) {
    const seed = 1 + matchNo * 7919;
    const rnd = xorshift(seed);
    const m = createMatch({
      fighters: [FIGHTERS[ids[matchNo % ids.length]], FIGHTERS[ids[(matchNo >> 1) % ids.length]]],
      rules: R, stage: STAGES[stages[matchNo % stages.length]], seed, mode: 'versus',
    });
    const buf = new Int32Array(snapshotSize(m));
    const i1 = inputs(xorshift(seed * 3 + 1)), i2 = inputs(xorshift(seed * 5 + 2));
    let over = false, frames = 0;
    while (!over && rounds < ROUNDS && frames < 200000) {
      // pass 2 also saves and restores the same frame now and then: restore must not disturb anything
      if (withSnapshots && (rnd() % 997) === 0) { save(m, buf); step(m, 0, 0); restore(m, buf); snaps++; }
      step(m, i1(), i2());
      frames++;
      for (let k = 0; k < m.events.count; k++) {
        const t = m.events.data[k * 8];
        if (t === ROUND_END) { hashes.push(hash(m)); rounds++; }
        if (t === MATCH_END) over = true;
      }
    }
    hashes.push(hash(m));
    matchNo++;
  }
  return { hashes, snaps, matches: matchNo };
}

const t0 = performance.now();
const a = pass(false);
const b = pass(true);
const ms = performance.now() - t0;
let same = a.hashes.length === b.hashes.length, first = -1;
for (let i = 0; i < a.hashes.length && same; i++) if (a.hashes[i] !== b.hashes[i]) { same = false; first = i; }
console.log(`# ${ROUNDS} rounds in ${a.matches} matches, twice, ${b.snaps} save/restore detours, ${(ms / 1000).toFixed(1)} s`);
check(a.hashes.length >= ROUNDS, `determinism: ${ROUNDS} random-input rounds played`);
check(same, 'determinism: both runs give identical hashes at every round end', first >= 0 ? `(first difference at #${first})` : '');
// the seed matters (the RNG is in the state)
const m1 = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, seed: 11, mode: 'training' });
const m2 = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, seed: 12, mode: 'training' });
check(hash(m1) !== hash(m2), 'determinism: the seed is part of the state');
for (let i = 0; i < 300; i++) { step(m1, 1024, 512); step(m2, 1024, 512); }
const m3 = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, seed: 11, mode: 'training' });
for (let i = 0; i < 300; i++) step(m3, 1024, 512);
check(hash(m1) === hash(m3), 'determinism: same seed and inputs from a fresh match give the same hash');
done();
