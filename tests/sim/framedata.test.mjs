// Frame advantage on block measured in the sim matches each move's onBlock in the fighter data (owner: sim).
// The sim's rule: a move of total N lets its owner act on frame N+1; blockstun B lasts B frames after hitstop;
// so onBlock = blockstun(last hit) - (total - frame of that hit).
import { step } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import { resetPositions } from '../../src/sim/sim.js';
import { MV_SIZE, MV_KIND, MV_MOTION, MV_DIRS, MV_BTN, MV_NHIT, MV_HIT0, MV_ONBLOCK, MV_CHAIN_ONLY, MV_FROM, MV_COST, MV_PROJ,
  MV_CLOSE, MV_REQ_VAR, MV_TOTAL, HT_SIZE, HT_GUARD, HT_AT, HT_BLOCKSTUN, FROM_STAND } from '../../src/data/load.js';
import { KIND_NORMAL, KIND_COMMAND, BLOCK, MOVE_START } from '../../src/sim/events.js';
import { GU_LOW, GU_UNBLOCKABLE, GU_THROW } from '../../src/sim/layout.js';
import { match, dirBits, makeChecker, run, FIGHTERS } from './_lib.mjs';

const { check, done } = makeChecker();
const v = createView();
const verbose = process.argv.includes('--verbose');

for (const id of Object.keys(FIGHTERS)) {
  const m = match({ a: id, b: 'gravel_saint' });
  const T = m.T[0], mv = T.mv;
  let tested = 0, agreed = 0, skipped = 0;
  const wrong = [];
  for (let i = 0; i < T.nFighter; i++) {
    const io = i * MV_SIZE, kind = mv[io + MV_KIND];
    if ((kind !== KIND_NORMAL && kind !== KIND_COMMAND) || mv[io + MV_CHAIN_ONLY] || !(mv[io + MV_FROM] & FROM_STAND) ||
      mv[io + MV_MOTION] || mv[io + MV_NHIT] === 0 || mv[io + MV_ONBLOCK] === 32767 || mv[io + MV_COST] || mv[io + MV_PROJ] ||
      mv[io + MV_REQ_VAR] >= 0) { skipped++; continue; }
    const g = T.hits[mv[io + MV_HIT0] * HT_SIZE + HT_GUARD];
    if (g === GU_UNBLOCKABLE || g === GU_THROW) { skipped++; continue; }
    // input: the move's own direction (lowest digit in its set, 5 preferred) and buttons
    const dirs = mv[io + MV_DIRS];
    let d = 0;
    for (const k of [5, 2, 8, 6, 4, 3, 1, 9, 7]) if (!d && ((dirs >> k) & 1)) d = k;
    const close = mv[io + MV_CLOSE] > 0;
    let best = null;
    // the defender guards low (1) for lows, else standing back (4)
    const guard = g === GU_LOW ? 1 : 4;
    for (const dist of close ? [50, 70, 90] : [70, 100, 130, 160, 200, 250]) {
      resetPositions(m, [-dist / 2, dist / 2]);
      run(m, 30, 0, 0);                           // clear the motion window (2 then 2 again would read as 22)
      resetPositions(m, [-dist / 2, dist / 2]);
      const log = [];
      const press = dirBits(d, 1) | mv[io + MV_BTN];
      run(m, 1, press, dirBits(guard, -1), log);
      let blocked = 0;
      for (let f = 0; f < 200; f++) {
        run(m, 1, dirBits(d, 1), dirBits(guard, -1), log);
        fillView(m, v);
        if (v.p[0].state !== 'attack' && v.p[1].state !== 'block' && v.p[1].state !== 'blockCrouch' && f > 2) break;
      }
      run(m, 3, 0, dirBits(guard, -1));
      fillView(m, v);
      const started = log.find((e) => e[0] === MOVE_START && e[2] === 0);
      if (!started || started[3] !== i) continue; // another move came out at this range: try the next
      blocked = log.filter((e) => e[0] === BLOCK && e[2] === 0).length;
      if (blocked) { best = v.p[0].lastAdvantage; break; }
    }
    if (best === null) { skipped++; if (verbose) console.log(`# ${id} ${T.ids[i]}: did not block-connect`); continue; }
    tested++;
    const want = mv[io + MV_ONBLOCK];
    if (best === want) agreed++; else wrong.push(`${T.ids[i]} sim ${best} data ${want}`);
  }
  console.log(`# ${id}: ${tested} moves measured, ${skipped} skipped${wrong.length ? '; differ: ' + wrong.join(', ') : ''}`);
  check(tested >= 8, `frame data: ${id} has at least 8 measurable ground normals (${tested})`);
  check(wrong.length === 0, `frame data: ${id} on-block advantage matches the data for every measured move`, `(${wrong.length} differ)`);
}
done();
