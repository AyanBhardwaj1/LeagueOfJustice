// Tremolo's trait "Resonance" does what docs/combat/traits.md section 19 and data/fighters/tremolo.json say.
// Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, H, T, DOWN, RIGHT, UP,
} from './_lib.mjs';
import { P_Y, P_VY, P_FLY, P_AIR, G_FRAME } from '../../src/sim/layout.js';

const { check, done } = makeChecker();
const FLYING = 0, LEFT_ = 1, NOTE = 2, COOL = 3;
const F = fighter('tremolo');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
function setup(layout) { const m = match('tremolo'); resetPositions(m, layout || [-200, 100]); setOption(m, 'dummy', 0); return m; }
const takeOff = (m, log) => { run(m, 1, T, 0, log); run(m, 20, 0, 0, log); };
const qcf = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | btn, 0, log); };
const superIn = (m, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | H, 0, log); };

// 1. take off on T's frame 12
{
  const m = setup(); const f0 = m.S[G_FRAME] + 1;
  const log = []; run(m, 1, T, 0, log); run(m, 20, 0, 0, log);
  const to = traitEvents(log, 0, 2)[0];
  check(to && to[1] - f0 + 1 === 12 && tvar(m, 0, FLYING) === 1 && pv(m, 0, P_FLY) === 1 && pv(m, 0, P_AIR) === 1,
    'T Take off: in flight from its frame 12', `${to ? to[1] - f0 + 1 : -1}`);
  check(tvar(m, 0, LEFT_) > pr.flightFrames - 20 && tvar(m, 0, LEFT_) <= pr.flightFrames, `flightLeft starts at ${pr.flightFrames}`, `${tvar(m, 0, LEFT_)}`);
  const y0 = pv(m, 0, P_Y); run(m, 20, UP, 0);
  check(pv(m, 0, P_Y) > y0 && pv(m, 0, P_FLY) === 1, 'he flies (up)');
  run(m, 1, T);
  check(moveIdOf(m, 0) === 'j.T', 'in flight, T is j.T Land');
}
// 2. j.T Land: out of flight at once, a steady 9 cm/f fall, then the take-off cooldown
{
  const m = setup(); takeOff(m); run(m, 25, UP, 0);
  const log = []; run(m, 1, T, 0, log); run(m, 2, 0, 0, log);
  const vy = pv(m, 0, P_VY), end = traitEvents(log, 0, 4)[0];
  check(end && end[4] === 1 && tvar(m, 0, FLYING) === 0 && pv(m, 0, P_FLY) === 0 && vy === -Math.round(pr.landFallSpeed * 100),
    `Land: flight ends, he falls at ${pr.landFallSpeed} cm/f`, `vy ${vy}`);
  const ll = []; let n = 0; while (pv(m, 0, P_AIR) && n < 120) { run(m, 1, 0, 0, ll); n++; }
  run(m, 1, 0, 0, ll);
  check(traitEvents(ll, 0, 3).length === 1 && tvar(m, 0, COOL) >= pr.flightCooldown - 2, `landed: ${pr.flightCooldown} frames before the next take-off`, `${tvar(m, 0, COOL)}`);
  run(m, 20, 0, 0); run(m, 1, T);
  check(moveIdOf(m, 0) !== 'T', 'no take-off during the cooldown');
  run(m, pr.flightCooldown, 0, 0); run(m, 1, T);
  check(moveIdOf(m, 0) === 'T', 'after it, T takes off again');
}
// 3. flight runs out
{
  const m = setup(); const log = []; takeOff(m, log);
  run(m, pr.flightFrames, 0, 0, log);
  const to = traitEvents(log, 0, 2)[0], end = traitEvents(log, 0, 4)[0];
  check(end && end[4] === 2 && end[1] - to[1] === pr.flightFrames && pv(m, 0, P_FLY) === 0, `flight ends by itself after ${pr.flightFrames} frames`, `${end ? end[1] - to[1] : -1}`);
  run(m, 120, 0, 0, log);
  check(!pv(m, 0, P_AIR) && traitEvents(log, 0, 3).length === 1, 'he falls and lands');
}
// 4. a hit ends flight: he falls as a juggled fighter
{
  const m = setup('close'); takeOff(m);
  const log = []; run(m, 1, 0, H, log); run(m, 40, 0, 0, log);
  const end = traitEvents(log, 0, 4)[0];
  check(eventsOf(log, HIT, 1).length >= 1 && end && end[4] === 3 && pv(m, 0, P_FLY) === 0 && tvar(m, 0, FLYING) === 0, 'a clean hit ends flight', JSON.stringify({ hits: eventsOf(log, HIT, 1).length, end: end && end[4] }));
}
// 5. the note: a special's hit sets it; 36 frames later the echo strikes them
{
  const m = setup([-100, 50]);
  const log = []; qcf(m, L, log); run(m, 90, 0, 0, log);
  const hits = eventsOf(log, HIT, 0), sets = traitEvents(log, 0, 5), rings = traitEvents(log, 0, 1);
  const last = sets[sets.length - 1];
  check(sets.length >= 1 && rings.length === 1 && rings[0][1] - last[1] === pr.echoDelay && rings[0][4] === 1, `a special hit: the note rings ${pr.echoDelay} frames after its last hit`, `${rings.length && last ? rings[0][1] - last[1] : -1}`);
  const echo = hits.find((e) => e[1] === rings[0][1]);
  check(echo && echo[3] === tr.hits.echo.damage, `the echo hit (${tr.hits.echo.damage})`, `${echo && echo[3]}`);
  check(rings.length === 1 && sets.length === eventsOf(log, HIT, 0).length - 1, 'one note at a time: each special hit restarts it, one ring');
  // normals don't
  const n = setup('close'); const nl = []; run(n, 1, L, 0, nl); run(n, 60, 0, 0, nl);
  check(eventsOf(nl, HIT, 0).length >= 1 && traitEvents(nl, 0, 5).length === 0 && traitEvents(nl, 0, 1).length === 0, 'normals set no note');
  // the echo is blockable
  const b = setup([-100, 50]); const bl = []; qcf(b, L, bl); run(b, 40, 0, 0, bl); setOption(b, 'dummy', 1); setOption(b, 'dummyGuard', 'all'); run(b, 60, 0, 0, bl);
  const br = traitEvents(bl, 0, 1)[0];
  check(br && br[4] === 2, 'the echo can be blocked', `${br && br[4]}`);
  // a blocked special sets none
  const g = setup([-100, 50]); setOption(g, 'dummy', 1); setOption(g, 'dummyGuard', 'all');
  const gl = []; qcf(g, L, gl); run(g, 90, 0, 0, gl);
  check(eventsOf(gl, BLOCK, 0).length >= 1 && traitEvents(gl, 0, 5).length === 0, 'a blocked special sets no note');
}
// 6. 2T Strike the fork rings a pending note now at 150%; without one it is just its hit
{
  const m = setup('close'); setVar(m, 0, NOTE, 30);
  const log = []; run(m, 1, DOWN | T, 0, log); run(m, 30, 0, 0, log);
  const r = traitEvents(log, 0, 1)[0], echo = r && eventsOf(log, HIT, 0).find((e) => e[1] === r[1]);
  check(r && r[6] === 2 && echo && echo[3] === ((tr.hits.echo.damage * ru.ringNowDamagePercent) / 100 | 0) && tvar(m, 0, NOTE) === 0,
    `2T: the pending note rings at once, at ${ru.ringNowDamagePercent}%`, JSON.stringify({ r: r && r.slice(3, 7), dmg: echo && echo[3] }));
  const n = setup('close'); const nl = []; run(n, 1, DOWN | T, 0, nl); run(n, 30, 0, 0, nl);
  const own = F.json.moves.find((x) => x.id === '2T').hits[0].damage;
  check(traitEvents(nl, 0, 1).length === 0 && eventsOf(nl, HIT, 0).length === 1 && eventsOf(nl, HIT, 0)[0][3] === own, '2T without a note: just its own hit');
}
// 7. the super rings a pending note at once
{
  const m = setup([-100, 50]); setOption(m, 'infiniteMeter', 1); setVar(m, 0, NOTE, 30);
  const log = []; superIn(m, log); run(m, 2, 0, 0, log);
  const r = traitEvents(log, 0, 1)[0];
  check(moveIdOf(m, 0) === '236236H' && r && r[6] === 3, 'the super rings a pending note as it starts');
}
done();
