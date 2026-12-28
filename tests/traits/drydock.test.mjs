// Drydock's trait "Drowned fire" does what data/fighters/drydock.json (trait block, rules._note) says. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter,
  HIT, BLOCK, L, T, DOWN, UP, LEFT, RIGHT, P_X, P_Y, P_HEALTH,
} from './_lib.mjs';
import { THROW } from '../../src/sim/events.js';

const { check, done } = makeChecker();
const FIRE = 0, DECAY_T = 2, AX = 7, ALIFE = 8, ACOOL = 9, BX = 10;
const F = fighter('drydock');
const tr = F.json.trait, pr = tr.params, ru = tr.rules, trail = tr.hits.trail;
const frame = (m) => m.S[0];
function setup(layout, fire) { const m = match('drydock'); resetPositions(m, layout); if (fire !== undefined) setVar(m, 0, FIRE, fire); return m; }
function patch(m, k, xcm, life = ru.trailLife) { setVar(m, 0, AX + 3 * k, xcm * 100); setVar(m, 0, ALIFE + 3 * k, life); setVar(m, 0, ACOOL + 3 * k, 0); }
const lash = (m, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | L, 0, log); };

// 1. fire: decay and stoking
{
  const m = setup([-200, 200]);
  check(tvar(m, 0, FIRE) === tr.start.fire, `fire starts at ${tr.start.fire}`);
  setVar(m, 0, FIRE, 1); run(m, pr.decayFrames - 1); const before = tvar(m, 0, FIRE); run(m, 1);
  check(before === 1 && tvar(m, 0, FIRE) === 0, `fire decays by 1 after ${pr.decayFrames} frames with no gain`);
  const s = setup([-200, 200], 1); setVar(s, 0, DECAY_T, 100);
  run(s, 1, DOWN); const log = []; run(s, 6 + pr.stokeFrames, DOWN | T, 0, log);
  check(tvar(s, 0, FIRE) === 2 && traitEvents(log, 0, 1).some((e) => e[5] === 1), `2T: +1 fire every ${pr.stokeFrames} frames held`, `fire ${tvar(s, 0, FIRE)}`);
  check(tvar(s, 0, DECAY_T) < 10, 'a gain restarts the decay timer', `${tvar(s, 0, DECAY_T)}`);
  const c = setup([-200, 200], 3); run(c, 1, DOWN); run(c, 50, DOWN | T);
  check(tvar(c, 0, FIRE) === tr.max.fire, `fire tops out at ${tr.max.fire}`);
}
// 2. trails
const far = F.json.moves.find((x) => x.id === '236L').hits[0].box[0];
{
  const m = setup([-300, 200], 1); setOption(m, 'dummy', 0);
  const log = []; lash(m, log); run(m, 30, 0, 0, log);
  const laid = traitEvents(log, 0, 2)[0];
  check(laid && laid[5] === -300 + far[0] + far[2] && tvar(m, 0, FIRE) === 0, '236L with fire: a patch under the far end of its hitbox, 1 fire spent', laid ? `${laid[5]} cm` : 'none');
  const n = setup([-300, 200], 0); const nl = []; lash(n, nl); run(n, 30, 0, 0, nl);
  check(traitEvents(nl, 0, 2).length === 0, 'no fire: no patch');
  // biting
  const b = setup([-200, 100]); patch(b, 0, 100);
  const h0 = pv(b, 1, P_HEALTH), bl = []; run(b, 1, 0, 0, bl);
  const bite = traitEvents(bl, 0, 4)[0];
  check(bite && bite[5] === 1 && h0 - pv(b, 1, P_HEALTH) === trail.damage, `a patch bites a grounded opponent (${trail.damage})`, `${h0 - pv(b, 1, P_HEALTH)}`);
  const again = []; run(b, ru.trailRehit - 2, 0, 0, again);
  check(traitEvents(again, 0, 4).length === 0, `no bite again for ${ru.trailRehit} frames`);
  run(b, 3, 0, 0, again);
  check(traitEvents(again, 0, 4).length === 1, 'then it bites again while they stand in it');
  const g = setup([-200, 100]); setOption(g, 'dummyGuard', 'all'); patch(g, 0, 100);
  const gl = []; run(g, 1, 0, 0, gl);
  const gb = traitEvents(gl, 0, 4)[0];
  check(gb && gb[5] === 2 && eventsOf(gl, BLOCK, 0).length === 1, 'blocking low blocks it');
  const a = setup([-200, 100]); run(a, 1, 0, UP); for (let i = 0; i < 10 && pv(a, 1, P_Y) < 3000; i++) run(a, 1);
  patch(a, 0, pv(a, 1, P_X) / 100, 15); const al = []; run(a, 12, 0, 0, al);
  check(pv(a, 1, P_Y) > 0 && traitEvents(al, 0, 4).length === 0, 'an airborne opponent is not bitten');
  const l = setup([-200, 200]); patch(l, 0, -100, ru.trailLife); const ll = []; run(l, ru.trailLife + 2, 0, 0, ll);
  check(traitEvents(ll, 0, 3).length === 1 && tvar(l, 0, ALIFE) === 0, `a patch lasts ${ru.trailLife} frames`);
  const c = setup([-300, 200], 1); patch(c, 0, -500, 50); patch(c, 1, -450, 30); patch(c, 2, -400, 70);
  const cl = []; lash(c, cl); run(c, 30, 0, 0, cl);
  const laidC = traitEvents(cl, 0, 2)[0];
  check(laidC && laidC[4] === 1 && tvar(c, 0, BX) === (-300 + far[0] + far[2]) * 100, `at most ${ru.maxTrails} patches: a fourth replaces the oldest`);
}
// 3. Ride the Gull and the command grab
{
  // [4]6L lays its patch under her on its last active frame; a hit gains 1
  const m = setup([-300, -100], 1); setOption(m, 'dummy', 0);
  run(m, 45, DOWN | LEFT); const log = []; run(m, 1, RIGHT | L, 0, log); run(m, 40, 0, 0, log);
  const laid = traitEvents(log, 0, 2)[0], hit = eventsOf(log, HIT, 0).length;
  check(laid && hit >= 1 && tvar(m, 0, FIRE) === 1, '[4]6L: a patch under her, and +1 fire on hit', `laid ${!!laid} hits ${hit} fire ${tvar(m, 0, FIRE)}`);
  const g = setup('close', 0);
  const gl = []; run(g, 1, RIGHT, 0, gl); run(g, 1, DOWN | RIGHT, 0, gl); run(g, 1, DOWN, 0, gl); run(g, 1, DOWN | LEFT, 0, gl); run(g, 1, LEFT | L, 0, gl); run(g, 60, 0, 0, gl);
  check(eventsOf(gl, THROW, 0).length >= 1 && tvar(g, 0, FIRE) === 1, 'a landed command grab: +1 fire', `fire ${tvar(g, 0, FIRE)} throws ${eventsOf(gl, THROW, 0).length}`);
}
// 4. tow
{
  const m = setup([-250, 0], 0); setOption(m, 'dummy', 0);
  const log = []; run(m, 1, T, 0, log);
  let start = -1;
  for (let i = 0; i < 40; i++) { const l = []; run(m, 1, 0, 0, l); log.push(...l); if (start < 0 && traitEvents(l, 0, 5).length) start = frame(m); }
  const ends = traitEvents(log, 0, 6)[0];
  // the hook lands after this frame's slide step: the slide is the next towFrames frames
  check(start > 0 && ends && ends[1] - start === pr.towFrames, `tow: ${pr.towFrames} frames`, ends ? `${ends[1] - start}` : 'none');
  check(start > 0 && pv(m, 1, P_X) === pv(m, 0, P_X) + pr.towTo * 100, `tow: to ${pr.towTo} cm in front of her`, `${(pv(m, 1, P_X) - pv(m, 0, P_X)) / 100} cm`);
}
done();
