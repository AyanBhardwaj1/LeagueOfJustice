// Ossuary's trait "Marrow" does what docs/combat/traits.md section 17 and data/fighters/ossuary.json say. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, H, T, DOWN, LEFT, P_HEALTH, pOff,
} from './_lib.mjs';
import * as LAY from '../../src/sim/layout.js';

const { check, done } = makeChecker();
const FRENZY = 0, UNDER = 1, MARROW = 2, QUIET = 3;
const F = fighter('ossuary');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
function setup(layout) { const m = match('ossuary'); resetPositions(m, layout || 'close'); setOption(m, 'dummy', 0); return m; }
const takeHit = (m, log) => { run(m, 1, 0, H, log); run(m, 50, 0, 0, log); return eventsOf(log, HIT, 1)[0]; };
const goUnder = (m, log) => { setVar(m, 0, FRENZY, tr.max.frenzy); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | T, 0, log); };

// 1. marrow and frenzy from a hit
{
  const m = setup(); const log = []; const h = takeHit(m, log);
  check(h && tvar(m, 0, MARROW) > 0 && tvar(m, 0, MARROW) <= ((h[3] * ru.marrowPercent) / 100 | 0) && tvar(m, 0, MARROW) >= ((h[3] * ru.marrowPercent) / 100 | 0) - pr.healPerFrame * 0,
    `${ru.marrowPercent}% of the hit's damage is marrow`, `hit ${h && h[3]} marrow ${tvar(m, 0, MARROW)}`);
  check(tvar(m, 0, FRENZY) === pr.frenzyPerHitTaken, `+${pr.frenzyPerHitTaken} frenzy per hit taken`);
}
// 2. the passive heal: after healDelay quiet frames, healPerFrame a frame; frenzy +1 per point
{
  const m = setup(); const log = []; takeHit(m, log);
  const hitAt = eventsOf(log, HIT, 1)[0][1], mar = tvar(m, 0, MARROW), hp = pv(m, 0, P_HEALTH), fr = tvar(m, 0, FRENZY);
  const hl = []; run(m, 200, 0, 0, hl);
  const start = traitEvents([...log, ...hl], 0, 3)[0];
  check(start && start[1] - hitAt === pr.healDelay && start[5] === 1, `marrow heals ${pr.healDelay} frames after the last hit`, `${start && start[1] - hitAt}`);
  check(pv(m, 0, P_HEALTH) === hp + mar && tvar(m, 0, MARROW) === 0 && tvar(m, 0, FRENZY) === fr + mar * pr.frenzyPerHeal,
    'all the marrow comes back as health, +1 frenzy per point', `hp +${pv(m, 0, P_HEALTH) - hp} of ${mar}`);
  // rate
  const r = setup(); takeHit(r, []); run(r, pr.healDelay, 0, 0);
  const a = pv(r, 0, P_HEALTH); run(r, 10, 0, 0);
  check(pv(r, 0, P_HEALTH) - a === 10 * pr.healPerFrame, `${pr.healPerFrame} a frame`);
  // a hit starts the wait over
  const w = setup(); takeHit(w, []); run(w, pr.healDelay - 20 - tvar(w, 0, QUIET), 0, 0);
  const wl = []; takeHit(w, wl);
  check(tvar(w, 0, QUIET) < pr.healDelay && traitEvents(wl, 0, 3).length === 0 && tvar(w, 0, FRENZY) === 2 * pr.frenzyPerHitTaken, 'a second hit before the heal: the wait starts over');
  // never more marrow than missing health
  const c = setup(); takeHit(c, []); setVar(c, 0, MARROW, 9999); run(c, 1, 0, 0);
  check(tvar(c, 0, MARROW) === F.health - pv(c, 0, P_HEALTH), 'marrow never covers more than the missing health');
}
// 3. T Let it close: 12 a frame from move frame 4, no wait; let go and it stops
{
  const m = setup(); takeHit(m, []);
  const h0 = pv(m, 0, P_HEALTH), mar = tvar(m, 0, MARROW);
  const log = []; run(m, 1, T, 0, log); const mv = moveIdOf(m, 0);
  run(m, 2, T, 0, log); const early = pv(m, 0, P_HEALTH) - h0;
  run(m, 10, T, 0, log); const held = pv(m, 0, P_HEALTH) - h0;
  check(mv === 'T' && early === 0 && held === Math.min(mar, 10 * pr.holdHealPerFrame) && traitEvents(log, 0, 3)[0][5] === 2,
    `Let it close: ${pr.holdHealPerFrame} a frame from its 4th frame, without the wait`, `${early} ${held}`);
  run(m, 1, 0, 0); const hr = pv(m, 0, P_HEALTH); run(m, 5, 0, 0);
  check(tvar(m, 0, MARROW) > 0 && pv(m, 0, P_HEALTH) === hr, 'let go: it stops (in its recovery, before the passive wait is over)');
  // a hit ends it
  const n = setup(); takeHit(n, []); run(n, 1, T, 0); run(n, 5, T, 0);
  const nl = []; run(n, 1, T, H, nl); run(n, 20, T, 0, nl);
  check(eventsOf(nl, HIT, 1).length === 1 && moveIdOf(n, 0) !== 'T', 'a hit ends Let it close');
}
// 4. a KO clears marrow
{
  const m = setup(); takeHit(m, []); const mar = tvar(m, 0, MARROW);
  m.S[pOff(0) + P_HEALTH] = 10;
  const log = []; takeHit(m, log);
  check(mar > 0 && pv(m, 0, LAY.P_KO) && tvar(m, 0, MARROW) === 0 && traitEvents(log, 0, 4).length === 1, 'a KO clears the marrow');
}
// 5. 2T Going under
{
  const n = setup(); setVar(n, 0, FRENZY, tr.max.frenzy - 1); run(n, 1, DOWN); run(n, 1, DOWN | T);
  check(moveIdOf(n, 0) !== '2T', `2T needs ${tr.max.frenzy} frenzy`);
  const m = setup(); const log = []; goUnder(m, log);
  check(moveIdOf(m, 0) === '2T' && tvar(m, 0, FRENZY) === 0 && tvar(m, 0, UNDER) > 0, 'Going under spends all the frenzy');
  run(m, 400, 0, 0, log);
  const on = traitEvents(log, 0, 1)[0], off = traitEvents(log, 0, 2)[0];
  check(on && off && off[1] - on[1] === pr.underFrames, `the berserk lasts ${pr.underFrames} frames`, `${on && off ? off[1] - on[1] : -1}`);
}
// 6. while under: x115% damage, armour on normals and specials, no heal, no guard
{
  const dmg = (under) => {
    const m = setup(); if (under) { goUnder(m, []); run(m, 40, 0, 0); }
    const l = []; run(m, 1, L, 0, l); run(m, 30, 0, 0, l); const h = eventsOf(l, HIT, 0)[0]; return h ? h[3] : -1;
  };
  const d0 = dmg(false), d1 = dmg(true);
  check(d0 > 0 && d1 === ((d0 * ru.underDamagePercent) / 100 | 0), `under: damage x${ru.underDamagePercent}%`, `${d0} -> ${d1}`);
  // armour: his c5H takes the jab and lands; a second jab in the same move gets through
  const trade = (under) => {
    const m = setup(); if (under) { goUnder(m, []); run(m, 40, 0, 0); }
    const log = []; run(m, 1, H, L, log); run(m, 40, 0, 0, log);
    return { armor: traitEvents(log, 0, 5).length, hit: eventsOf(log, HIT, 0).length, got: eventsOf(log, HIT, 1).length };
  };
  const t0 = trade(false), t1 = trade(true);
  check(t0.armor === 0 && t0.hit === 0, 'normally the jab stops his c5H', JSON.stringify(t0));
  check(t1.armor === 1 && t1.hit >= 1, 'under: c5H armours the jab and lands', JSON.stringify(t1));
  const two = setup(); goUnder(two, []); run(two, 40, 0, 0);
  const tl = []; run(two, 1, H, L, tl); run(two, 7, 0, 0, tl); run(two, 1, 0, L, tl); run(two, 30, 0, 0, tl);
  check(traitEvents(tl, 0, 5).length === 1 && eventsOf(tl, HIT, 1).length === 2, `${ru.underArmorHits} hit of armour a move`);
  // no heal
  const h = setup(); takeHit(h, []); goUnder(h, []); const hp = pv(h, 0, P_HEALTH), mar = tvar(h, 0, MARROW); run(h, 200, 0, 0);
  check(mar > 0 && pv(h, 0, P_HEALTH) === hp && tvar(h, 0, MARROW) === mar, 'under: marrow does not heal');
  run(h, 200, 0, 0);
  check(tvar(h, 0, UNDER) === 0 && tvar(h, 0, MARROW) < mar, 'after the berserk it heals again');
  // no guard
  if (typeof LAY.P_NO_GUARD === 'number') {
    const g = setup([-100, 0]); goUnder(g, []); run(g, 40, 0, 0);
    const gl = []; run(g, 1, LEFT, H, gl); run(g, 30, LEFT, 0, gl);
    const ng = setup([-100, 0]); const nl = []; run(ng, 1, LEFT, H, nl); run(ng, 30, LEFT, 0, nl);
    check(eventsOf(nl, BLOCK, 1).length === 1 && eventsOf(gl, BLOCK, 1).length === 0 && eventsOf(gl, HIT, 1).length === 1, 'under: he cannot block');
  } else check(false, 'under: he cannot block (waiting for the sim field P_NO_GUARD)');
}
done();
