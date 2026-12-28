// Every trait of the traits desk: determinism, save/restore in the middle of trait state, zero allocation.
//   node --expose-gc tests/traits/generic.test.mjs [--frames 2000] [--only kiln]
// Owner: traits.
import { createView, fillView } from '../../src/sim/view.js';
import { TRAITS } from '../../src/sim/traits/index.js';
import {
  match, step, save, restore, hash, makeChecker, randomInputs, replayHash, allocatedBy, hasFighter, setOption, P_TRAIT, pOff,
} from './_lib.mjs';

const { check, skip, done } = makeChecker();
const argv = process.argv;
const argOf = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const FRAMES = +argOf('frames', 2000);
const only = argOf('only', '');
const SIM_KEEPS = ['meridian', 'gravel_saint'];
const ids = Object.keys(TRAITS).filter((id) => !SIM_KEEPS.includes(id) && (!only || id === only));

for (const id of ids) {
  if (!hasFighter(id)) { skip(`${id} data`, 'no data/fighters file'); continue; }
  const foes = [id, 'meridian'];
  // some traits only move on events random play rarely makes against an idle dummy: one matchup is enough
  const movedIn = [];
  for (const foe of foes) {
    for (const mode of ['versus', 'training']) {
      const tag = `${id} vs ${foe} ${mode}`;
      const mk = () => { const m = match(id, foe, { mode, seed: 7 }); if (mode === 'training') setOption(m, 'infiniteMeter', 1); return m; };
      // determinism: same inputs twice, same hash; the trait state was used
      const ins = randomInputs(FRAMES, 0x51 + id.length * 31 + foe.length);
      const h1 = replayHash(mk, ins), h2 = replayHash(mk, ins);
      check(h1 === h2, `${tag}: same inputs, same hash over ${FRAMES} frames`, `${h1} vs ${h2}`);
      // the trait did something: some trait var changed from its start at some point
      {
        const m = mk(); const o = pOff(0) + P_TRAIT;
        const start = Array.from(m.S.subarray(o, o + 16));
        let moved = false;
        for (let i = 0; i < FRAMES && !moved; i++) {
          step(m, ins[0][i], ins[1][i]);
          for (let k = 0; k < 16; k++) if (m.S[o + k] !== start[k]) { moved = true; break; }
        }
        if (moved) movedIn.push(`${foe} ${mode}`);
      }
      // save in the middle, play on; restore and replay: identical
      {
        const m = mk();
        const half = FRAMES >> 1;
        for (let i = 0; i < half; i++) step(m, ins[0][i], ins[1][i]);
        const buf = save(m);
        const trait0 = Array.from(m.S.subarray(pOff(0) + P_TRAIT, pOff(0) + P_TRAIT + 16)).join(',');
        for (let i = half; i < FRAMES; i++) step(m, ins[0][i], ins[1][i]);
        const ha = hash(m);
        restore(m, buf);
        const trait1 = Array.from(m.S.subarray(pOff(0) + P_TRAIT, pOff(0) + P_TRAIT + 16)).join(',');
        for (let i = half; i < FRAMES; i++) step(m, ins[0][i], ins[1][i]);
        check(trait0 === trait1 && hash(m) === ha, `${tag}: save at frame ${half}, restore, replay gives the same hash`, `[${trait0}]`);
      }
    }
  }
  check(movedIn.length > 0, `${id}: trait vars change in random play`, movedIn.join(', '));
  // zero allocation
  if (typeof global.gc !== 'function') { skip(`${id}: zero allocation`, 'run with node --expose-gc'); continue; }
  {
    const N = 1 << 14;
    const ins = randomInputs(N, 99 + id.length);
    const ms = [match(id, 'meridian', { mode: 'versus', seed: 3 }), match(id, id, { mode: 'training', seed: 4 }), match('meridian', id, { mode: 'versus', seed: 5 })];
    setOption(ms[1], 'infiniteMeter', 1);
    const v = createView();
    let f = 0;
    const loop = (n) => {
      for (let i = 0; i < n; i++) {
        const m = ms[i % 3];
        step(m, ins[0][f & (N - 1)], ins[1][(f * 7) & (N - 1)]);
        fillView(m, v);
        f++;
      }
    };
    loop(60000);
    const steps = 60000;
    global.gc();
    const before = process.memoryUsage().heapUsed;
    // The profiler, the JIT and the sim's own warm-up add noise (30-200 KB a window here, with the trait hooks
    // removed as well): take the best of five windows. One object per frame would be 16+ bytes per step (1 MB a
    // window), so under 2 bytes per step and under 256 KB of heap growth over 300k steps is no allocation of ours.
    let bytes = Infinity;
    for (let w = 0; w < 5; w++) bytes = Math.min(bytes, allocatedBy(() => loop(steps)));
    global.gc();
    const after = process.memoryUsage().heapUsed;
    console.log(`# ${id}: ${bytes} bytes allocated over ${steps} steps (${(bytes / steps).toFixed(3)} per step), heap ${after - before}`);
    check(bytes / steps < 2 && after - before < 256 * 1024, `${id}: zero allocation in step + fillView`, `${bytes} bytes, heap ${after - before}`);
  }
}
done();
