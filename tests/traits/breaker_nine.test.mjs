// Breaker Nine's trait "Field lines" does what data/fighters/breaker_nine.json and docs/combat/traits.md say.
// Owner: traits.
import {
  match, run, press, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, H, T, DOWN, UP, LEFT, RIGHT, P_X, P_HEALTH,
} from './_lib.mjs';
import { E_ACTIVE, E_VX, E_HITMAX, E_OWNER, E_KIND, N_ENTS, eOff } from '../../src/sim/layout.js';

const { check, done } = makeChecker();
const CHARGE = 0, ANCHORS = 1, LIVE = 2, LX0 = 3, LX1 = 4, AX = 6, AO = 7, BO = 9, SEQ = 10;
const F = fighter('breaker_nine');
const tr = F.json.trait, pr = tr.params, ru = tr.rules, line = tr.hits.line;
const mvOf = (id) => F.json.moves.find((x) => x.id === id);

// place anchors by hand (cm); 0 or 1 or 2 of them
function anchors(m, xs) {
  setVar(m, 0, AO, 0); setVar(m, 0, BO, 0);
  xs.forEach((x, k) => { setVar(m, 0, AX + 2 * k, x * 100); setVar(m, 0, AO + 2 * k, k + 1); });
  setVar(m, 0, SEQ, xs.length);
}
function setup(x1, x2, xs, charge = 1000) {
  const m = match('breaker_nine'); resetPositions(m, [x1, x2]); anchors(m, xs); setVar(m, 0, CHARGE, charge);
  return m;
}

// 1. anchors
{
  const m = match('breaker_nine'); resetPositions(m, [-200, 200]);
  check(tvar(m, 0, CHARGE) === tr.start.charge, `charge starts at ${tr.start.charge}`);
  const log = []; press(m, T, 1, 40, log);
  const down = traitEvents(log, 0, 1)[0];
  const startF = log.find((e) => e[0] !== undefined) ? log[0][1] : 0;
  check(down && down[1] - startF + 1 === mvOf('T').startup + 1, `T: anchor goes in on frame ${mvOf('T').startup + 1}`, down ? `${down[1] - startF + 1}` : 'none');
  check(down && tvar(m, 0, AX) === (-200 + ru.anchorAhead) * 100 && tvar(m, 0, ANCHORS) === 1, `T: ${ru.anchorAhead} cm ahead, counted`);
  run(m, 30, RIGHT); press(m, T, 1, 40, log); run(m, 30, RIGHT); const l3 = []; press(m, T, 1, 40, l3);
  const pulled = traitEvents(l3, 0, 2)[0];
  check(tvar(m, 0, ANCHORS) === ru.maxAnchors && pulled && pulled[5] === 0 && tvar(m, 0, AX) === tvar(m, 0, AX) && tvar(m, 0, AO) === 3,
    `at most ${ru.maxAnchors} anchors: a third pulls up the oldest`, `anchors ${tvar(m, 0, ANCHORS)}`);
  // an enemy strike destroys one: Meridian's far 5H reaches the anchor 100 cm in front of her
  const s = setup(-400, -100, [-200], 50); setOption(s, 'dummy', 0);
  const sl = []; press(s, 0, 1, 40, sl, H);
  check(traitEvents(sl, 0, 2).length === 1 && traitEvents(sl, 0, 2)[0][5] === 1 && tvar(s, 0, ANCHORS) === 0, 'an enemy strike destroys an anchor');
}
// 2. building charge
{
  const m = setup(-200, 200, [], 0);
  run(m, 1, DOWN); const log = []; run(m, 40, DOWN | T, 0, log);
  const held = 40 - mvOf('2T').startup;
  check(tvar(m, 0, CHARGE) === held * pr.bankPerFrame, `2T: charge +${pr.bankPerFrame} a frame held`, `${tvar(m, 0, CHARGE)} (${held} frames)`);
  run(m, 20, DOWN);
  check(tvar(m, 0, CHARGE) === held * pr.bankPerFrame && traitEvents(log, 0, 7).length === 1, '2T: banking stops on release');
  const c = setup(-200, 200, [], 990); run(c, 1, DOWN); run(c, 30, DOWN | T);
  check(tvar(c, 0, CHARGE) === tr.max.charge, `charge tops out at ${tr.max.charge}`);
}
// 3. the line
{
  const two = setup(-300, 200, [-300, 100]); run(two, 1);
  check(tvar(two, 0, LIVE) === 1 && tvar(two, 0, LX0) === -30000 && tvar(two, 0, LX1) === 10000, 'line: between his two anchors');
  const c0 = tvar(two, 0, CHARGE); run(two, 10);
  check(c0 - tvar(two, 0, CHARGE) === 10 * pr.liveDrain, `line: drains ${pr.liveDrain} a frame while live`);
  const solo = setup(-200, 250, [150]); run(solo, 1);
  check(tvar(solo, 0, LIVE) === 1 && tvar(solo, 0, LX0) === pv(solo, 0, P_X) && tvar(solo, 0, LX1) === 15000, 'line: from him to one anchor in reach');
  const far = setup(-260, 250, [150]); run(far, 1);
  check(tvar(far, 0, LIVE) === 0, `line: one anchor past ${ru.soloReach} cm is not live`);
  const low = setup(-300, 200, [-300, 100], pr.liveMin - 1); run(low, 1);
  check(tvar(low, 0, LIVE) === 0, `line: needs ${pr.liveMin} charge`);
}
// 4. contact
{
  const m = setup(-400, -50, [-300, 100], 1000);
  const h0 = pv(m, 1, P_HEALTH), log = []; run(m, 2, 0, 0, log);
  const bite = traitEvents(log, 0, 4)[0];
  check(bite && bite[4] === 1 && h0 - pv(m, 1, P_HEALTH) === line.damage, `contact: ${line.damage} to a grounded opponent on the line`, `${h0 - pv(m, 1, P_HEALTH)}`);
  check(bite && tvar(m, 0, CHARGE) === 1000 - 2 * pr.liveDrain - pr.contactCost, `contact: costs ${pr.contactCost} charge`, `${tvar(m, 0, CHARGE)}`);
  const more = []; run(m, ru.rehitFrames - 3, 0, 0, more);
  check(traitEvents(more, 0, 4).length === 0, `contact: no rehit for ${ru.rehitFrames} frames`);
  run(m, 60, 0, 0, more);
  check(traitEvents(more, 0, 4).length >= 1, 'contact: bites again after that');
  const b = setup(-400, -50, [-300, 100]); setOption(b, 'dummyGuard', 'all');
  const bl = []; run(b, 2, 0, 0, bl);
  check(traitEvents(bl, 0, 4)[0] && traitEvents(bl, 0, 4)[0][4] === 2 && eventsOf(bl, BLOCK, 0).length === 1, 'contact: blocking low blocks it');
  const j = setup(-400, -50, [-300, 100], 50);         // not live while the opponent takes off
  run(j, 1, 0, UP); run(j, 6, 0, 0); setVar(j, 0, CHARGE, 1000);
  const jl = []; run(j, 20, 0, 0, jl);
  check(traitEvents(jl, 0, 4).length === 0 && eventsOf(jl, HIT, 0).length === 0, 'contact: jumping avoids it');
}
// 5. rail shot step up
{
  // he charges crouching (no walking back), the shot spawns 60 cm ahead and passes the anchor 200 cm ahead
  const m = setup(-300, 200, [-100], 0);
  setOption(m, 'dummy', 0);
  run(m, 45, DOWN | LEFT); const log = []; run(m, 1, RIGHT | L, 0, log); run(m, 12, 0, 0, log);
  let e = -1;
  for (let k = 0; k < N_ENTS; k++) { const eo = eOff(k); if (m.S[eo + E_ACTIVE] && m.S[eo + E_KIND] === 1 && m.S[eo + E_OWNER] === 0) e = k; }
  const v0 = e >= 0 ? m.S[eOff(e) + E_VX] : 0, hm0 = e >= 0 ? m.S[eOff(e) + E_HITMAX] : 0;
  run(m, 30, 0, 0, log);
  const up = traitEvents(log, 0, 5);
  check(e >= 0 && up.length === 1 && v0 === mvOf('[4]6L').projectile.speed * 100, 'rail shot: one event when it passes the anchor');
  // read the boosted speed and hits from a fresh shot frozen right after the pass
  const n = setup(-300, 200, [-100], 0); setOption(n, 'dummy', 0);
  run(n, 45, DOWN | LEFT); run(n, 1, RIGHT | L);
  let speed = 0, hits = 0;
  for (let i = 0; i < 40 && !speed; i++) {
    const l = []; run(n, 1, 0, 0, l);
    if (traitEvents(l, 0, 5).length) { const eo = eOff(traitEvents(l, 0, 5)[0][4]); speed = n.S[eo + E_VX]; hits = n.S[eo + E_HITMAX]; }
  }
  check(speed === ((v0 * ru.shotStepUp.speedPercent) / 100 | 0) && hits === hm0 + ru.shotStepUp.extraHits,
    `rail shot: ${ru.shotStepUp.speedPercent}% speed and +${ru.shotStepUp.extraHits} hit past an anchor`, `${v0} -> ${speed}, hits ${hm0} -> ${hits}`);
}
// 6. Field line special stretches to an anchor
{
  const reachOf = (anchor) => {
    const m = setup(-300, 50, anchor ? [80] : [], 0);   // 236L's box reaches 280 cm; the opponent stands 350 cm away
    const log = []; run(m, 1, DOWN); run(m, 1, DOWN | RIGHT); run(m, 1, RIGHT | L, 0, log); run(m, 40, 0, 0, log);
    return { hits: eventsOf(log, HIT, 0).length, st: traitEvents(log, 0, 6).length };
  };
  const plain = reachOf(false), stretched = reachOf(true);
  check(plain.hits === 0 && stretched.hits === 1 && stretched.st === 1, '236L: reaches to an anchor ahead', JSON.stringify({ plain, stretched }));
  const close = setup(-300, -100, [80], 0);
  const cl = []; run(close, 1, DOWN); run(close, 1, DOWN | RIGHT); run(close, 1, RIGHT | L, 0, cl); run(close, 40, 0, 0, cl);
  check(eventsOf(cl, HIT, 0).length === 1 && traitEvents(cl, 0, 6).length === 0, '236L: a plain hit is the sim\'s, once');
}
done();
