// Mirrorjack's trait "Understudy" does what docs/combat/traits.md section 22 and data/fighters/mirrorjack.json say.
// Owner: traits. The opponent is the default test opponent (Meridian).
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, M, H, T, DOWN, LEFT, RIGHT, P_X, pOff,
} from './_lib.mjs';
import { P_MOVE, P_METER } from '../../src/sim/layout.js';
import { traitApi } from '../../src/sim/sim.js';

const { check, done } = makeChecker();
const COPIES = 0, COPIED = 1, DISGUISE = 2;
const F = fighter('mirrorjack');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
function setup(layout) { const m = match('mirrorjack'); resetPositions(m, layout || [-150, 150]); setOption(m, 'dummy', 0); return m; }
const oppQcf = (m, btn, log) => { run(m, 1, 0, DOWN, log); run(m, 1, 0, DOWN | LEFT, log); run(m, 1, 0, LEFT | btn, log); };
const encore = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, 0, 0, log); run(m, 1, DOWN | btn, 0, log); };
const oppMove = (m, id) => m.T[1].idIndex[id];
// T, then the opponent's 236x so that it starts on T's frame `at`
// (then he guards their shot and waits until he is free)
const mirror = (m, btn, at, log = []) => {
  if (at < 4) { run(m, 1, T, at === 3 ? DOWN : 0, log); if (at === 3) { run(m, 1, 0, DOWN | LEFT, log); run(m, 1, 0, LEFT | btn, log); } }
  else { run(m, 1, T, 0, log); run(m, at - 4, 0, 0, log); oppQcf(m, btn, log); }
  run(m, 120, LEFT, 0, log); run(m, 10, 0, 0, log);
  m.S[pOff(0) + P_X] = -150 * 100; m.S[pOff(1) + P_X] = 150 * 100; run(m, 1, 0, 0, log);
  return log;
};
const myDmg = (log) => { const h = eventsOf(log, HIT, 0)[0]; return h ? h[3] : -1; };
const meridianDmg = (id) => { const r = match('meridian'); resetPositions(r, [-150, 150]); setOption(r, 'dummy', 0); setOption(r, 'infiniteMeter', 1); const l = []; run(r, 1, DOWN, 0, l); run(r, 1, DOWN | RIGHT, 0, l); run(r, 1, RIGHT | (id === '236LM' ? L | M : id === '236M' ? M : L), 0, l); run(r, 60, 0, 0, l); return myDmg(l); };

// 1. T Mirror copies a special started on its frames 4-24
{
  const m = setup(); const log = mirror(m, L, 6);
  const e = traitEvents(log, 0, 1)[0], want = oppMove(m, '236L');
  check(e && e[4] === want && tvar(m, 0, COPIED) === want + 1 && tvar(m, 0, COPIES) === pr.copyUses,
    `T: the opponent's 236L is copied (b = its index ${want}), ${pr.copyUses} uses`, JSON.stringify(e && e.slice(3, 6)));
  const early = setup(); mirror(early, L, pr.watchFrom - 1);
  check(tvar(early, 0, COPIES) === 0, `not before T's frame ${pr.watchFrom}`);
  const at4 = setup(); mirror(at4, L, pr.watchFrom);
  check(tvar(at4, 0, COPIES) === pr.copyUses, `from frame ${pr.watchFrom}`);
  const late = setup(); mirror(late, L, pr.watchTo + 1);
  check(tvar(late, 0, COPIES) === 0, `not after frame ${pr.watchTo}`);
  const n = setup(); const nl = []; run(n, 1, T, 0, nl); run(n, 4, 0, 0, nl); run(n, 1, 0, L, nl); run(n, 60, 0, 0, nl);
  check(tvar(n, 0, COPIES) === 0, 'normals are not copied');
}
// 2. Encore: the copy plays for the button pressed, on his body, at 80%; the Oath at 120%
{
  const m = setup(); mirror(m, L, 6);
  const log = []; encore(m, L, log);
  const playing = pv(m, 0, P_MOVE), want = traitApi.copyIndex(m, 0, 1, oppMove(m, '236L'));
  run(m, 70, 0, 0, log);
  const e2 = traitEvents(log, 0, 2)[0];
  check(want >= 0 && playing === want && e2 && e2[4] === oppMove(m, '236L') && tvar(m, 0, COPIES) === pr.copyUses - 1, '22L.c Encore plays the copied 236L and spends a use');
  const full = meridianDmg('236L');
  check(myDmg(log) === ((full * ru.encoreDamagePercent) / 100 | 0), `at ${ru.encoreDamagePercent}% damage`, `${myDmg(log)} of ${full}`);
  const mm = setup(); mirror(mm, L, 6); encore(mm, M);
  check(pv(mm, 0, P_MOVE) === traitApi.copyIndex(mm, 0, 1, oppMove(mm, '236M')), '22M.c plays the M version of the copied group');
  const o = setup(); setOption(o, 'infiniteMeter', 1); mirror(o, L, 6);
  const ol = []; encore(o, L | M, ol); const oi = pv(o, 0, P_MOVE); run(o, 70, 0, 0, ol);
  const oFull = meridianDmg('236LM');
  check(oi === traitApi.copyIndex(o, 0, 1, oppMove(o, '236LM')) && myDmg(ol) === ((oFull * ru.encoreOathDamagePercent) / 100 | 0),
    `22LM.c plays the copied Oath at ${ru.encoreOathDamagePercent}%`, `${myDmg(ol)} of ${oFull}`);
  // no such version: the nearest plays (the weaker first). Hide the copied group's M by hand.
  const nv = setup(); mirror(nv, L, 6);
  const tc = nv.tc[0], j = oppMove(nv, '236M'), keep = tc.grp[0][j]; tc.grp[0][j] = -1;
  encore(nv, M); const got = pv(nv, 0, P_MOVE); tc.grp[0][j] = keep;
  check(got === traitApi.copyIndex(nv, 0, 1, oppMove(nv, '236L')), 'no M version in the group: 22M.c plays the nearest (L, the weaker first)');
  // two uses, then Palmed card again
  encore(m, L); run(m, 70, 0, 0);
  check(tvar(m, 0, COPIES) === 0, 'two uses');
  encore(m, L);
  check(moveIdOf(m, 0) === '22L', 'out of copies: 22L Palmed card');
}
// 3. 2T Quick change: disguised for 300 frames, the Encore at 100%
{
  const m = setup(); const log = []; run(m, 1, DOWN | T, 0, log); run(m, 40, 0, 0, log);
  check(traitEvents(log, 0, 3).length === 1 && tvar(m, 0, DISGUISE) > pr.disguiseFrames - 40, 'Quick change: disguised');
  mirror(m, L, 6);
  const el = []; encore(m, L, el); run(m, 70, 0, 0, el);
  check(tvar(m, 0, DISGUISE) > 0 && myDmg(el) === ((meridianDmg('236L') * ru.disguiseEncorePercent) / 100 | 0), `disguised, the Encore deals ${ru.disguiseEncorePercent}%`, `${myDmg(el)}`);
  const ll = []; run(m, pr.disguiseFrames, 0, 0, ll);
  const on = traitEvents(log, 0, 3)[0], off = traitEvents(ll, 0, 4)[0];
  check(off && off[1] - on[1] === pr.disguiseFrames && tvar(m, 0, DISGUISE) === 0, `the disguise lasts ${pr.disguiseFrames} frames`, `${off ? off[1] - on[1] : -1}`);
}
// 4. 41236 The mark: 500 meter from them on the throw's damage frame (or all they have)
{
  const steal = (theirs) => {
    const m = setup('close'); m.S[pOff(1) + P_METER] = theirs; m.S[pOff(0) + P_METER] = 0;
    const log = []; run(m, 1, LEFT, 0, log); run(m, 1, DOWN | LEFT, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | L, 0, log);
    run(m, 80, 0, 0, log);
    const e = traitEvents(log, 0, 5)[0];
    return [e ? e[4] : -1, pv(m, 1, P_METER), pv(m, 0, P_METER), eventsOf(log, HIT, 0).length];
  };
  const [n1, t1, my1, h1] = steal(800), [n2, t2] = steal(200);
  check(n1 === ru.liftStealMeter && t1 <= 800 - ru.liftStealMeter + 50 && my1 >= ru.liftStealMeter && h1 >= 1, `The mark takes ${ru.liftStealMeter} meter`, `${n1} theirs ${t1} mine ${my1}`);
  check(n2 === 200 && t2 <= 50, 'or all they have', `${n2} ${t2}`);
}
done();
