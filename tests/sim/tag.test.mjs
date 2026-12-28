// Tag team (2v2), CONTRACT section 11: tags, assists, red health, KO hand-over, team meter, save/restore with
// four fighters, determinism and zero allocation. Owner: sim.
//   node --expose-gc tests/sim/tag.test.mjs [--rounds 300]
import { createMatch, step, save, restore, hash } from '../../src/sim/sim.js';
import { createView, fillView } from '../../src/sim/view.js';
import * as E from '../../src/sim/events.js';
import * as L from '../../src/sim/layout.js';
import { compileFighter, compileRules } from '../../src/data/load.js';
import { R, RULES_JSON, read, STAGES, makeChecker, arg, xorshift, dirBits, M, H } from './_lib.mjs';

const TAG = 1 << 12, ASSIST = 1 << 13;
const { check, done } = makeChecker();
const ids = ['meridian', 'gravel_saint', 'kiln', 'staccato'];
const F = Object.fromEntries(ids.map((id) => [id, compileFighter(read(`data/fighters/${id}.json`), R)]));
const tagMatch = (o = {}) => createMatch({
  fighters: [[F[o.a1 || 'meridian'], F[o.a2 || 'gravel_saint']], [F[o.b1 || 'kiln'], F[o.b2 || 'staccato']]],
  rules: o.rules || R, stage: STAGES.greybox, seed: o.seed || 3, mode: 'tag',
});
const view = createView();
// event rows: [type, frame, player, a, b, c, d, e]
function run(m, n, b1 = 0, b2 = 0, log) {
  for (let i = 0; i < n; i++) {
    step(m, b1, b2);
    if (log) for (let k = 0; k < m.events.count; k++) log.push(Array.from(m.events.data.subarray(k * 8, k * 8 + 8)));
  }
}
const toFight = (m) => { for (let i = 0; i < 600; i++) { fillView(m, view); if (view.phase === 'fight') return; step(m, 0, 0); } };
const evs = (log, type, pl) => log.filter((e) => e[0] === type && (pl === undefined || e[2] === pl));
const P = (m, b, f) => m.S[L.pOff(b) + f];
function closeIn(m) {
  for (let i = 0; i < 300; i++) {
    fillView(m, view);
    if (Math.abs(view.p[1].x - view.p[0].x) < 1.0) break;
    step(m, dirBits(6, view.p[0].facing), 0);
  }
  run(m, 12);
}

// ---- setup and view
{
  const m = tagMatch();
  toFight(m);
  fillView(m, view);
  check(m.tag === true && view.tag === true && view.mode === 'tag', 'a [[a1, a2], [b1, b2]] match is a tag match');
  check(view.p[0].id === 'meridian' && view.p[1].id === 'kiln', 'view.p[0] / p[1] are the two point fighters', `${view.p[0].id} ${view.p[1].id}`);
  check(view.team[0].partner.id === 'gravel_saint' && view.team[1].partner.id === 'staccato' && !view.team[0].partner.present,
    'view.team[side].partner is the waiting partner, off screen');
  check(view.timerFrames > R.tag.roundFrames - 300 && view.timerFrames <= R.tag.roundFrames,
    `the round timer is rules.tag.roundFrames (${R.tag.roundFrames})`, `${view.timerFrames}`);
}

// ---- neutral tag: outgoing leaves (hittable), incoming dashes in with its entry attack
{
  const m = tagMatch();
  toFight(m);
  const log = [];
  run(m, 1, TAG, 0, log);
  fillView(m, view);
  const out = evs(log, E.TAG_OUT, 0), inn = evs(log, E.TAG_IN, 0);
  check(out.length === 1 && inn.length === 1, 'TAG in neutral: TAG_OUT and TAG_IN', `${out.length} ${inn.length}`);
  check(view.p[0].id === 'gravel_saint' && view.team[0].point === 1, 'the partner is now on point', view.p[0].id);
  check(view.team[0].partner.present && view.team[0].partner.state === 'tagLeave' && view.team[0].partner.id === 'meridian',
    'the outgoing fighter is on screen, leaving', JSON.stringify(view.team[0].partner));
  check(P(m, 0, L.P_TAG_INV) > 0, 'the entering fighter is invulnerable while it comes in');
  const entry = F.gravel_saint.json.tag.entry;
  let started = -1;
  for (let f = 0; f < 60 && started < 0; f++) { run(m, 1); fillView(m, view); if (view.p[0].move === entry) started = f; }
  check(started >= 0, `the entry attack (${entry}) comes out as it arrives`, `${started}`);
  run(m, R.tag.leaveFrames + 10);
  fillView(m, view);
  check(!view.team[0].partner.present && view.team[0].partner.state === 'off', 'the outgoing fighter is gone after leaveFrames');
  m.S[L.pOff(0) + L.P_TAG_CD] = 5;
  const l2 = [];
  run(m, 1, TAG, 0, l2); run(m, 1, 0, 0, l2);
  check(evs(l2, E.TAG_OUT, 0).length === 0, 'tag cooldown: no tag while it runs');
}

// ---- the outgoing fighter can be hit while it leaves
{
  const m = tagMatch();
  toFight(m);
  closeIn(m);
  run(m, 1, TAG, 0);
  // the leaver runs away from kiln: put kiln just behind it and jab
  const lx = P(m, 2, L.P_X), lf = P(m, 2, L.P_FACING);
  m.S[L.pOff(1) + L.P_X] = lx - lf * 3000;
  let hitPartner = false;
  for (let f = 0; f < 40 && !hitPartner; f++) {
    run(m, 1, 0, f === 0 ? 1 : 0);
    if (P(m, 2, L.P_HEALTH) < P(m, 2, L.P_HEALTH_MAX)) hitPartner = true;
  }
  check(hitPartner, 'a fighter leaving after a tag can be hit', `partner health ${P(m, 2, L.P_HEALTH)}`);
}

// ---- assist: jumps in, does its move, leaves; cooldown
{
  const m = tagMatch();
  toFight(m);
  const log = [];
  run(m, 1, ASSIST, 0, log);
  check(evs(log, E.ASSIST_IN, 0).length === 1, 'ASSIST: ASSIST_IN');
  fillView(m, view);
  check(view.team[0].partner.present && view.team[0].partner.action === 'assist', 'the assist is on screen');
  let mv = '';
  for (let f = 0; f < R.tag.assistJumpIn + 4 && !mv; f++) { run(m, 1, 0, 0, log); fillView(m, view); mv = view.team[0].partner.move; }
  const want = F.gravel_saint.json.tag.assist;
  check(mv === want, `it performs its assist move (${want})`, mv);
  for (let f = 0; f < 240 && !evs(log, E.ASSIST_OUT, 0).length; f++) run(m, 1, 0, 0, log);
  fillView(m, view);
  check(evs(log, E.ASSIST_OUT, 0).length === 1 && !view.team[0].partner.present, 'ASSIST_OUT, then it is off screen');
  check(view.team[0].partner.assistCooldown > R.tag.assistCooldown - 10, 'the assist cooldown starts', `${view.team[0].partner.assistCooldown}`);
  const l2 = [];
  run(m, 1, ASSIST, 0, l2); run(m, 1, 0, 0, l2);
  check(evs(l2, E.ASSIST_IN, 0).length === 0, 'no assist during the cooldown');
  check(!log.some((e) => e[2] > 1), 'partner events carry the side (0/1), never block 2/3');
}

// ---- tag cancel on hit costs a bar; red health; partner recovers red off screen
{
  const m = tagMatch();
  toFight(m);
  closeIn(m);
  m.S[L.pOff(0) + L.P_METER] = 2000;
  const log = [];
  let hitAt = -1, spent = 0;
  for (let f = 0; f < 40 && hitAt < 0; f++) {
    const l = [];
    run(m, 1, f === 0 ? M : 0, 0, l);
    log.push(...l);
    if (evs(l, E.HIT, 0).length) {
      hitAt = f;
      for (let g = 0; g < 21; g++) {
        const before = P(m, 0, L.P_METER), lg = [];
        run(m, 1, g === 0 ? TAG : 0, 0, lg);
        log.push(...lg);
        if (evs(lg, E.TAG_OUT, 0).length) spent = before - P(m, 0, L.P_METER);
      }
    }
  }
  const out = evs(log, E.TAG_OUT, 0);
  check(hitAt >= 0 && out.length === 1 && out[0][4] === 1, 'TAG in the cancel window after a hit is a paid tag cancel', `hit ${hitAt} out ${JSON.stringify(out)}`);
  check(spent === R.tag.cancelCost, `the tag cancel spends ${R.tag.cancelCost} from the team meter`, `${spent}`);
  fillView(m, view);
  check(view.p[1].recover > 0, `hits leave red health (${R.tag.redPercent}% of damage)`, `${view.p[1].recover}`);
  run(m, 150);
  const before = P(m, 1, L.P_HEALTH), red = P(m, 1, L.P_RED);
  run(m, 1, 0, TAG);
  run(m, R.tag.recoverDelay + 80);
  fillView(m, view);
  const pt = view.team[1].partner;
  check(pt.id === 'kiln' && !pt.present && pt.health > before && pt.red < red,
    'red health comes back while tagged out', `health ${before} -> ${pt.health}, red ${red} -> ${pt.red}`);
}

// ---- KO hand-over: the partner comes in; the round ends when both are out
{
  const m = tagMatch();
  toFight(m);
  closeIn(m);
  m.S[L.pOff(1) + L.P_HEALTH] = 1;
  const log = [];
  run(m, 1, H, 0, log); run(m, 40, 0, 0, log);
  const pko = evs(log, E.PARTNER_KO, 1);
  check(pko.length === 1 && pko[0][4] === 1, 'a point KO with a partner left sends PARTNER_KO (on point)', JSON.stringify(pko));
  check(evs(log, E.ROUND_END).length === 0 && evs(log, E.KO).length === 0, 'the round goes on (no KO)');
  run(m, R.tag.koEnterFrames + 30, 0, 0, log);
  fillView(m, view);
  check(evs(log, E.TAG_IN, 1).length === 1 && view.p[1].id === 'staccato', 'after koEnterFrames the partner comes in', view.p[1].id);
  check(view.team[1].partner.out && view.team[1].partner.health === 0, 'the knocked out fighter is out');
  run(m, 60);
  const l2 = [];
  for (let k = 0; k < 8 && !evs(l2, E.KO).length; k++) {
    m.S[L.pOff(1) + L.P_HEALTH] = 1; m.S[L.pOff(1) + L.P_TAG_INV] = 0;
    closeIn(m);
    run(m, 1, M, 0, l2); run(m, 50, 0, 0, l2);
  }
  for (let f = 0; f < 600 && !evs(l2, E.ROUND_END).length; f++) run(m, 1, 0, 0, l2);
  const re = evs(l2, E.ROUND_END);
  check(evs(l2, E.KO).length === 1 && re.length === 1 && re[0][3] === 0, 'both out: KO, and the round goes to the other side', JSON.stringify(re));
  for (let f = 0; f < 600; f++) { fillView(m, view); if (view.round === 2) break; step(m, 0, 0); }
  fillView(m, view);
  check(view.p[1].id === 'kiln' && view.p[1].health === view.p[1].healthMax && view.team[1].partner.health === view.team[1].partner.healthMax &&
    !view.team[1].partner.out && view.round === 2, 'next round: first picks back on point, everyone at full health');
}

// ---- determinism and save/restore with four fighters (random inputs including TAG and ASSIST)
const rounds = Number(arg('rounds', 300));
{
  const rules = compileRules(Object.assign({}, RULES_JSON, { tag: Object.assign({}, RULES_JSON.tag || {}, { roundFrames: 900 }) }));
  const teams = [['meridian', 'gravel_saint', 'kiln', 'staccato'], ['kiln', 'meridian', 'staccato', 'gravel_saint'], ['staccato', 'kiln', 'gravel_saint', 'meridian']];
  const counts = {};
  function play(detour) {
    const hashes = [];
    let n = 0, mi = 0;
    while (n < rounds) {
      const [a1, a2, b1, b2] = teams[mi % teams.length];
      const m = tagMatch({ a1, a2, b1, b2, rules, seed: 11 + mi });
      const snap = save(m);
      const rnd = xorshift(1000 + mi), rd = xorshift(77 + mi);
      let x1 = 0, x2 = 0;
      for (let f = 0; f < 60000 && n < rounds; f++) {
        const r = rnd();
        if ((r & 7) === 0) x1 = (rnd() & 2047) | ((rnd() & 63) === 0 ? TAG : 0) | ((rnd() & 31) === 0 ? ASSIST : 0);
        if (((r >>> 3) & 7) === 0) x2 = (rnd() & 2047) | ((rnd() & 63) === 0 ? TAG : 0) | ((rnd() & 31) === 0 ? ASSIST : 0);
        if (detour && f % 211 === 100) { save(m, snap); for (let k = 0; k < 20; k++) step(m, rd() & 16383, rd() & 16383); restore(m, snap); }
        step(m, x1, x2);
        if (m.S[L.G_FIGHT_T] === 1) for (let b = 0; b < 4; b++) m.S[L.pOff(b) + L.P_HEALTH] = 1500 + 500 * b;
        for (let k = 0; k < m.events.count; k++) {
          const t = m.events.data[k * 8];
          if (!detour) counts[t] = (counts[t] || 0) + 1;
          if (t === E.ROUND_END) { hashes.push(hash(m)); n++; }
        }
        if (m.S[L.G_PHASE] === L.PH_MATCH_END) break;
      }
      mi++;
    }
    return hashes;
  }
  const t0 = Date.now();
  const a = play(false), b = play(true);
  let same = a.length === b.length;
  for (let i = 0; i < a.length && same; i++) if (a[i] !== b[i]) same = false;
  check(a.length === rounds && same, `determinism: ${rounds} random tag rounds, run twice (the second with save/step/restore detours), same hashes`,
    `${a.length} rounds, ${Date.now() - t0} ms`);
  const c = (t) => counts[t] || 0;
  check(c(E.TAG_IN) > 0 && c(E.TAG_OUT) > 0 && c(E.ASSIST_IN) > 0 && c(E.ASSIST_OUT) > 0 && c(E.PARTNER_KO) > 0,
    'the random rounds include tags, assists and partner KOs',
    `TAG_IN ${c(E.TAG_IN)} TAG_OUT ${c(E.TAG_OUT)} ASSIST_IN ${c(E.ASSIST_IN)} ASSIST_OUT ${c(E.ASSIST_OUT)} PARTNER_KO ${c(E.PARTNER_KO)} KO ${c(E.KO)}`);

  // save mid-round, play on, restore into a fresh match and replay: same hash and team view
  const m = tagMatch({ rules });
  const rnd = xorshift(5);
  const ins = [];
  for (let f = 0; f < 4000; f++) ins.push([(rnd() & 2047) | ((f % 300) === 7 ? TAG : 0) | ((f % 450) === 9 ? ASSIST : 0), (rnd() & 2047) | ((f % 333) === 5 ? ASSIST : 0) | ((f % 610) === 3 ? TAG : 0)]);
  for (let f = 0; f < 700; f++) step(m, ins[f][0], ins[f][1]);
  const snap = save(m);
  for (let f = 700; f < 4000; f++) step(m, ins[f][0], ins[f][1]);
  const h1 = hash(m);
  fillView(m, view);
  const v1 = JSON.stringify([view.p[0].id, view.p[1].id, view.team]);
  const m3 = tagMatch({ rules, seed: 99 });
  restore(m3, snap);
  for (let f = 700; f < 4000; f++) step(m3, ins[f][0], ins[f][1]);
  fillView(m3, view);
  check(hash(m3) === h1 && JSON.stringify([view.p[0].id, view.p[1].id, view.team]) === v1,
    'save/restore with four fighters: a fresh match restored mid-round replays to the same hash and team view');
}

// ---- zero allocation in tag (sim step + view), measured like tests/sim/alloc.test.mjs
if (typeof globalThis.gc === 'function') {
  const v8 = await import('node:v8');
  const allocatedBy = (fn) => {
    globalThis.gc();
    const prof = new v8.GCProfiler();
    prof.start();
    const h0 = v8.getHeapStatistics().used_heap_size;
    fn();
    const h1 = v8.getHeapStatistics().used_heap_size;
    const res = prof.stop();
    let total = 0, last = h0;
    for (const st of res.statistics) { total += st.beforeGC.heapStatistics.usedHeapSize - last; last = st.afterGC.heapStatistics.usedHeapSize; }
    return total + h1 - last;
  };
  const rnd = xorshift(42);
  const N = 1 << 16;
  const in1 = new Int32Array(N), in2 = new Int32Array(N);
  let x1 = 0, x2 = 0;
  for (let i = 0; i < N; i++) {
    const r = rnd();
    if ((r & 7) === 0) x1 = (rnd() & 2047) | ((rnd() & 63) === 0 ? TAG : 0) | ((rnd() & 31) === 0 ? ASSIST : 0);
    if (((r >>> 3) & 7) === 0) x2 = (rnd() & 2047) | ((rnd() & 63) === 0 ? TAG : 0) | ((rnd() & 31) === 0 ? ASSIST : 0);
    in1[i] = x1; in2[i] = x2;
  }
  const m = tagMatch();
  const v = createView();
  const snap = save(m);
  let f = 0;
  const loop = (n) => {
    for (let i = 0; i < n; i++) {
      step(m, in1[f & (N - 1)], in2[f & (N - 1)]); fillView(m, v); f++;
      if (m.S[L.G_PHASE] === L.PH_MATCH_END) restore(m, snap);
    }
  };
  const STEPS = Number(arg('steps', 100000));
  loop(Number(arg('warm', 300000)));
  // on a busy machine V8's background compiler can still be tiering functions up after the warm-up, and the
  // new code and its metadata land on the heap during the measured window: measure up to 4 windows and
  // judge the first one that is quiet (a real leak grows in every window)
  let grow = 0, per = 0, tries = 0;
  for (; tries < 4; tries++) {
    globalThis.gc();
    const before = process.memoryUsage().heapUsed;
    const total = allocatedBy(() => loop(STEPS));
    globalThis.gc();
    grow = process.memoryUsage().heapUsed - before;
    per = total / STEPS;
    if (grow < 64 * 1024 && per < 4) break;
  }
  const note = `window ${Math.min(tries, 3) + 1} of 4`;
  console.log(`# tag alloc: ${note}, heap growth ${grow} bytes, ${per.toFixed(3)} bytes/step`);
  check(grow < 64 * 1024, `zero allocation in tag: the heap does not grow over ${STEPS} steps + views`, `(${grow} bytes, ${note})`);
  check(per < 4, 'tag: step + fillView allocate under 4 bytes per step once warm (V8 deopt churn only)', `(${per.toFixed(2)} bytes/step, ${note})`);
} else check(true, 'allocation check skipped (run with --expose-gc)');

done();
