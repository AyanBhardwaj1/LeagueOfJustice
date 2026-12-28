// Save/restore: a snapshot taken mid-round replays to the same hashes, and save+restore is well under 1 ms (owner: sim).
import { createMatch, step, hash, save, restore, snapshotSize } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import { R, FIGHTERS, STAGES, makeChecker, xorshift } from './_lib.mjs';

const { check, done } = makeChecker();
const m = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 5, mode: 'versus' });
const rnd = xorshift(77);
const N = 4000;
const in1 = new Int32Array(N), in2 = new Int32Array(N);
let b1 = 0, b2 = 0;
for (let i = 0; i < N; i++) { if (i % 4 === 0) { b1 = rnd() & 2047; b2 = rnd() & 2047; } in1[i] = b1; in2[i] = b2; }

for (let i = 0; i < 700; i++) step(m, in1[i], in2[i]);            // well into round 1
check(m.S[1] === 1, 'save/restore: snapshot taken mid-round (phase fight)');
const buf = new Int32Array(snapshotSize(m));
save(m, buf);
const h0 = hash(m);
const hashesA = [];
for (let i = 700; i < N; i++) { step(m, in1[i], in2[i]); hashesA.push(hash(m)); }
const endA = hash(m);
restore(m, buf);
check(hash(m) === h0, 'save/restore: restore gives back the saved hash');
let same = true;
for (let i = 700; i < N; i++) { step(m, in1[i], in2[i]); if (hash(m) !== hashesA[i - 700]) { same = false; break; } }
check(same && hash(m) === endA, `save/restore: ${N - 700} replayed frames match hash for hash`);
// a different match object restored from the same buffer continues identically
const m2 = createMatch({ fighters: [FIGHTERS.meridian, FIGHTERS.gravel_saint], rules: R, stage: STAGES.greybox, seed: 999, mode: 'versus' });
restore(m2, buf);
for (let i = 700; i < N; i++) step(m2, in1[i], in2[i]);
check(hash(m2) === endA, 'save/restore: a second match restored from the buffer ends on the same hash');
// the view of a restored match matches too
const v1 = createView(), v2 = createView();
fillView(m, v1); fillView(m2, v2);
check(v1.p[0].x === v2.p[0].x && v1.p[1].health === v2.p[1].health && v1.phase === v2.phase, 'save/restore: views agree after restore');
// timing
const reps = 20000;
const t0 = performance.now();
for (let i = 0; i < reps; i++) { save(m, buf); restore(m, buf); }
const us = (performance.now() - t0) * 1000 / reps;
console.log(`# snapshot ${snapshotSize(m)} ints (${snapshotSize(m) * 4} bytes), save+restore ${us.toFixed(2)} us`);
check(us < 1000, 'save/restore: save + restore under 1 ms', `(${us.toFixed(1)} us)`);
const t1 = performance.now();
for (let i = 0; i < 2000; i++) hash(m);
console.log(`# hash ${((performance.now() - t1) * 1000 / 2000).toFixed(1)} us`);
done();
