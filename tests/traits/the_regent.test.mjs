// The Regent's trait "Decree" does what docs/combat/traits.md section 24 and data/fighters/the_regent.json say.
// Owner: traits. The sim lays the round-start decree (tests/sim covers that); this checks moons and 2T A new rule.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, makeChecker, fighter, moveIdOf,
  H, L, T, DOWN, RIGHT, pOff,
} from './_lib.mjs';
import { P_METER } from '../../src/sim/layout.js';

const { check, done } = makeChecker();
const MOONS = 0, DECREE = 1, AMENDED = 2, TIMER = 3;
const F = fighter('the_regent');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
const G = F.json.moves.find((x) => x.id === 'T'), A = F.json.moves.find((x) => x.id === '2T');
function setup(seed = 1) { const m = match('the_regent', 'meridian', { seed }); resetPositions(m, [-150, 150]); setOption(m, 'dummy', 0); run(m, 2, 0, 0); return m; }
const qcf = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | btn, 0, log); };
const meter = (m, v) => { m.S[pOff(0) + P_METER] = v; };
const amend = (m, log) => { run(m, 1, DOWN | T, 0, log); run(m, A.startup, 0, 0, log); };

// 1. moons: 9 to start; 236x spends one; none left, it does not come out
{
  const m = setup();
  check(tvar(m, 0, MOONS) === tr.max.moons, `${tr.max.moons} moons to start`);
  qcf(m, L);
  check(moveIdOf(m, 0) === '236L' && tvar(m, 0, MOONS) === tr.max.moons - 1, '236L spends a moon', `${moveIdOf(m, 0)} ${tvar(m, 0, MOONS)}`);
  const n = setup(); setVar(n, 0, MOONS, 0); qcf(n, L);
  check(moveIdOf(n, 0) !== '236L' && tvar(n, 0, MOONS) === 0, 'no moons: no 236L');
}
// 2. +1 moon every moonRegenFrames while below the max; the timer rests when full
{
  const m = setup(); setVar(m, 0, MOONS, 5); setVar(m, 0, TIMER, 0);
  run(m, pr.moonRegenFrames - 1, 0, 0);
  check(tvar(m, 0, MOONS) === 5, '(not yet)');
  run(m, 1, 0, 0);
  check(tvar(m, 0, MOONS) === 6 && tvar(m, 0, TIMER) === 0, `+1 moon after ${pr.moonRegenFrames} frames`);
  const f = setup(); run(f, 300, 0, 0);
  check(tvar(f, 0, MOONS) === tr.max.moons && tvar(f, 0, TIMER) === 0, 'full: no regen, the timer rests');
}
// 3. T Gather: +3 on its first active frame, up to the max (TRAIT 9)
{
  const m = setup(); setVar(m, 0, MOONS, 2);
  const log = []; run(m, 1, T, 0, log);
  run(m, G.startup - 1, 0, 0, log);
  check(tvar(m, 0, MOONS) === 2, '(not before its active frame)');
  run(m, 1, 0, 0, log);
  const e = traitEvents(log, 0, 9)[0];
  check(tvar(m, 0, MOONS) === 2 + pr.gatherMoons && e && e[4] === 2 + pr.gatherMoons && e[5] === pr.gatherMoons, `Gather: +${pr.gatherMoons} moons (TRAIT 9)`, `${tvar(m, 0, MOONS)}`);
  run(m, 40, 0, 0); setVar(m, 0, MOONS, 8); setVar(m, 0, TIMER, 0); run(m, 1, T, 0); run(m, G.startup + 5, 0, 0);
  check(tvar(m, 0, MOONS) === tr.max.moons, `up to ${tr.max.moons}`);
}
// 4. the super refills them
{
  const m = setup(); setOption(m, 'infiniteMeter', 1); setVar(m, 0, MOONS, 1);
  qcf(m, 0); qcf(m, H);
  check(moveIdOf(m, 0) === '236236H' && tvar(m, 0, MOONS) === tr.max.moons, `the super refills the moons to ${tr.max.moons}`, `${moveIdOf(m, 0)} ${tvar(m, 0, MOONS)}`);
}
// 5. 2T A new rule: needs the meter; once per round; a new decree at once, never the same
{
  const m = setup(); meter(m, ru.amendCost - 1);
  run(m, 1, DOWN | T, 0);
  check(moveIdOf(m, 0) !== '2T', `no 2T under ${ru.amendCost} meter`);
  const r = setup(); meter(r, ru.amendCost + 500);
  const before = tvar(r, 0, DECREE), log = []; amend(r, log);
  const now = tvar(r, 0, DECREE), tev = traitEvents(log, 0).filter((e) => e[3] >= 1 && e[3] <= pr.decrees.length);
  check(now >= 1 && now <= pr.decrees.length && now !== before && tev.length === 1 && tev[0][3] === now,
    'A new rule: a decree laid at once (TRAIT a = index + 1)', `${before} -> ${now}`);
  check(pv(r, 0, P_METER) === 500 && tvar(r, 0, AMENDED) === 1, `${ru.amendCost} meter spent, amended`);
  run(r, 30, 0, 0); meter(r, ru.amendCost * 2);
  amend(r); run(r, 2, 0, 0);
  check(tvar(r, 0, DECREE) === now && pv(r, 0, P_METER) === ru.amendCost * 2, `once per round (${ru.amendPerRound})`);
  // the allowance given back by hand: each new rule differs from the one before
  let repeats = 0;
  for (let k = 0; k < 8; k++) {
    run(r, 30, 0, 0);
    const cur = tvar(r, 0, DECREE); setVar(r, 0, AMENDED, 0); meter(r, ru.amendCost); amend(r);
    if (tvar(r, 0, DECREE) === cur || tvar(r, 0, DECREE) === 0) repeats++;
  }
  check(repeats === 0, 'never the same decree twice running');
  const picks = new Set();
  for (let seed = 1; seed <= 12; seed++) { const s = setup(seed); meter(s, ru.amendCost); amend(s); picks.add(tvar(s, 0, DECREE)); }
  check(picks.size >= 3, 'the pick follows the match seed', `${[...picks]}`);
}
done();
