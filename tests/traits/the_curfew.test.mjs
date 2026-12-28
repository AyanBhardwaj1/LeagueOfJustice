// The Curfew's trait "Cordon" does what data/fighters/the_curfew.json and docs/combat/traits.md say. Owner: traits.
import {
  match, run, press, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, M, H, T, X, DOWN, UP, LEFT, RIGHT, P_X, P_Y, P_METER, G_HALFW,
} from './_lib.mjs';
import { pushHalf } from '../../src/sim/traits/_util.js';
import { THROW, PROJECTILE_SPAWN, COUNTER, WALL_SPLAT } from '../../src/sim/events.js';

const { check, done } = makeChecker();
const CABLE = 0, CORDONS = 1, BOXED = 2, AX = 5, AHP = 7, BX = 10;
const F = fighter('the_curfew');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
const mvOf = (id) => F.json.moves.find((x) => x.id === id);
const total = (id) => { const mv = mvOf(id); return mv.startup + mv.active + mv.recovery; };
const cordonAt = (m) => tvar(m, 0, AX);
const RISE_DONE = mvOf('T').projectile.spawnAt + ru.riseFrames + 2;

// Curfew at x1, opponent at x2 (cm); she fires a cordon and it stands
function withCordon(x1, x2, foe = 'meridian') {
  const m = match('the_curfew', foe); resetPositions(m, [x1, x2]);
  const log = []; press(m, T, 1, RISE_DONE, log);
  return { m, log };
}

// 1. cable
{
  const m = match('the_curfew'); setVar(m, 0, CABLE, 0); run(m, 50);
  check(tvar(m, 0, CABLE) === 50 * pr.regenPerFrame, `cable returns ${pr.regenPerFrame} a frame`, `${tvar(m, 0, CABLE)}`);
  const n = match('the_curfew'); setVar(n, 0, CABLE, 400); const log = []; press(n, T, 1, 30, log);
  check(traitEvents(log, 0, 1).length === 0, 'Cordon needs 500 cable');
}
// 2. firing, standing, the wall
{
  const { m, log } = withCordon(-200, 200);
  const fired = traitEvents(log, 0, 1)[0], stood = traitEvents(log, 0, 2)[0];
  const ahead = mvOf('T').projectile.offset[0];
  check(fired && cordonAt(m) === (-200 + ahead) * 100, `Cordon: placed ${ahead} cm ahead`, `${cordonAt(m) / 100}`);
  check(fired && stood && stood[1] - fired[1] === ru.riseFrames, `Cordon: stands after rising ${ru.riseFrames} frames`, fired && stood ? `${stood[1] - fired[1]}` : '');
  check(tvar(m, 0, CORDONS) === 1 && tvar(m, 0, CABLE) < 1000, 'Cordon: counted, cable spent');
  const cx = cordonAt(m);
  run(m, 120, 0, LEFT);
  const stopAt = cx + (ru.cordonWidth / 2) * 100 + pushHalf(m, 1);
  check(pv(m, 1, P_X) === stopAt, 'a cordon walls the opponent in', `${pv(m, 1, P_X)} vs ${stopAt}`);
  run(m, 60, RIGHT, 0);
  check(pv(m, 0, P_X) > cx, 'The Curfew walks through her own cordon');
  // jumping over it (the cordon goes up at -120 cm, the opponent stands 100 cm past it)
  const j = withCordon(-300, -20);
  const jx = cordonAt(j.m);
  run(j.m, 1, 0, UP | LEFT); run(j.m, 60);
  check(tvar(j.m, 0, CORDONS) === 1 && pv(j.m, 1, P_X) < jx, 'the opponent can jump over a cordon', `${pv(j.m, 1, P_X)} vs ${jx}`);
  const w = withCordon(-300, -20);
  run(w.m, 1, 0, UP); run(w.m, 60);
  check(pv(w.m, 1, P_X) === -20 * 100, 'jumping straight up beside it does nothing odd');
}
// 2b. wall splats: her 6H (wallsplat) carries them into a cordon behind them; the cordon stays up
{
  const m = match('the_curfew'); resetPositions(m, [-250, -170]); setOption(m, 'dummy', 0);
  setVar(m, 0, AX, -9000); setVar(m, 0, AX + 1, ru.cordonLife); setVar(m, 0, AHP, ru.cordonHp); setVar(m, 0, AX + 3, 0);
  const log = []; run(m, 1, RIGHT | H, 0, log); run(m, 40, 0, 0, log);
  check(eventsOf(log, HIT, 0).length >= 1 && eventsOf(log, WALL_SPLAT).length === 1 && tvar(m, 0, CORDONS) === 1 && pv(m, 1, P_X) < -9000,
    'a cordon counts as a wall for wall splats', `splats ${eventsOf(log, WALL_SPLAT).length}`);
}
// 3. stops shots, strikes wear it down, super removes it, life, cap
{
  const { m } = withCordon(-250, 250);
  setOption(m, 'dummy', 0);
  const log = []; run(m, 1, 0, DOWN); run(m, 1, 0, DOWN | LEFT); run(m, 1, 0, LEFT | L);   // Meridian (facing left) 236L at her
  run(m, 120, 0, 0, log);
  const stopped = traitEvents(log, 0, 4).length, hits = eventsOf(log, HIT, 1).length;
  check(eventsOf(log, PROJECTILE_SPAWN, 1).length === 1 && stopped === 1 && hits === 0 && tvar(m, 0, AHP) === ru.cordonHp - 1, 'a cordon stops enemy shots (1 hp each)', `stopped ${stopped} hits ${hits} hp ${tvar(m, 0, AHP)}`);
  const s = withCordon(-250, 0);                 // cordon at -70 cm, Meridian 70 cm past it: her far 5H reaches it
  setOption(s.m, 'dummy', 0);
  const sl = []; press(s.m, 0, 1, 40, sl, H);
  check(traitEvents(sl, 0, 5).length === 1 && tvar(s.m, 0, AHP) === ru.cordonHp - 1, 'an enemy strike on a cordon costs 1 hp', `hp ${tvar(s.m, 0, AHP)}`);
  const life = withCordon(-200, 200); const ll = [];
  run(life.m, ru.cordonLife + 5, 0, 0, ll);
  const gone = traitEvents(ll, 0, 3)[0];
  check(gone && gone[5] === 0 && tvar(life.m, 0, CORDONS) === 0, `a cordon lasts ${ru.cordonLife} frames`);
  const cap = withCordon(-250, 250); setOption(cap.m, 'infiniteMeter', 1);
  setVar(cap.m, 0, CABLE, 1000); press(cap.m, T, 1, 40); setVar(cap.m, 0, CABLE, 1000);
  const cl = []; press(cap.m, T, 1, 40, cl);
  const rep = traitEvents(cl, 0, 3).find((e) => e[5] === 3);
  check(rep && tvar(cap.m, 0, CORDONS) === ru.maxCordons, `at most ${ru.maxCordons} cordons: a third replaces the oldest`);
}
// 4. boxed in
{
  const meterAfter = (cordon) => {
    const m = match('the_curfew'); const hw = m.S[G_HALFW] / 100;
    resetPositions(m, [hw - 400, hw - 80]);
    if (cordon) press(m, T, 1, RISE_DONE);
    const log = []; const m0 = pv(m, 1, P_METER), c0 = pv(m, 0, P_METER);
    run(m, 160, RIGHT, LEFT, log);                 // both walk forward: forward walking builds meter
    return { opp: pv(m, 1, P_METER) - m0, her: pv(m, 0, P_METER) - c0, boxed: tvar(m, 0, BOXED), ev: traitEvents(log, 0, 6).length + (cordon ? 0 : 0) };
  };
  const free = meterAfter(false), boxed = meterAfter(true);
  check(boxed.boxed === 1 && free.boxed === 0, 'boxed in: opponent between a cordon and the wall');
  check(free.opp > 0 && boxed.opp === Math.floor(free.opp * ru.boxedMeterPercent / 100), `boxed in: their meter gain x${ru.boxedMeterPercent}%`, `${free.opp} -> ${boxed.opp}`);
  // her hit on a boxed-in opponent: she walks through her cordon and jabs
  const jabMeter = (cordon) => {
    const m = match('the_curfew'); const hw = m.S[G_HALFW] / 100;
    resetPositions(m, [hw - 400, hw - 80]);
    if (cordon) press(m, T, 1, RISE_DONE);
    run(m, 90, RIGHT);
    const c0 = pv(m, 0, P_METER), log = [];
    press(m, L, 1, 20, log);
    return { gain: pv(m, 0, P_METER) - c0, hit: eventsOf(log, HIT, 0).length, boxed: tvar(m, 0, BOXED) };
  };
  const jf = jabMeter(false), jb = jabMeter(true);
  check(jf.hit && jb.hit && jb.boxed && jb.gain === Math.floor(jf.gain * (100 + ru.boxingMeterBonusPercent) / 100), `boxed in: her meter gain x${100 + ru.boxingMeterBonusPercent}%`, `${jf.gain} -> ${jb.gain}`);
}
// 5. Read the move
{
  const ct = mvOf('2T').counter;
  const m = match('the_curfew'); resetPositions(m, 'close');
  const log = [];
  run(m, 1, DOWN, 0, log); run(m, 1, DOWN | T, DOWN | L, log); run(m, 40, DOWN, 0, log);   // Meridian 2L (a low jab)
  // the counter itself is the sim's (data counter block); this checks it end to end for her
  const caught = eventsOf(log, COUNTER, 0)[0], ans = eventsOf(log, HIT, 0)[0];
  check(caught && eventsOf(log, HIT, 1).length === 0, 'Read the move: a strike in the window does nothing');
  check(caught && ans && ans[3] >= tr.hits.counter.damage, 'Read the move: she answers with the counter hit', ans ? `dmg ${ans[3]}` : 'no answer');
  check(caught && ans && ans[1] - caught[1] >= ct.delay, `Read the move: the answer comes ${ct.delay} frames after the catch (plus hit stop)`, caught && ans ? `${ans[1] - caught[1]}` : '');
  const t2 = match('the_curfew'); resetPositions(t2, 'close');
  const tl = []; run(t2, 1, DOWN, 0, tl); run(t2, 1, DOWN | T, X, tl); run(t2, 40, DOWN, 0, tl);
  check(eventsOf(tl, THROW, 1).length === 1 && traitEvents(tl, 0, 7).length === 0, 'Read the move: throws beat it');
  const w = match('the_curfew'); const wl = [];
  run(w, 1, DOWN, 0, wl); run(w, 1, DOWN | T, 0, wl);
  let n = 0; for (let i = 0; i < 60; i++) { run(w, 1, DOWN, 0, wl); if (moveIdOf(w, 0) === '2T') n++; }
  check(n === total('2T') - 1 && traitEvents(wl, 0, 8).length === 0, 'Read the move: a whiff plays out in full', `${n + 1} frames`);
}
done();
