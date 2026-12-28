// Ninefold's trait "Mind echo" does what data/fighters/ninefold.json (trait block, T and 2T notes) says. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, T, DOWN, RIGHT, P_X, P_HEALTH, P_FACING,
} from './_lib.mjs';
import { PROJECTILE_SPAWN } from '../../src/sim/events.js';

const { check, done } = makeChecker();
const ECHO = 0, ECHO_T = 1, EX = 2;
const F = fighter('ninefold');
const tr = F.json.trait, pr = tr.params;
const mvOf = (id) => F.json.moves.find((x) => x.id === id);
const frame = (m) => m.S[0];

function setup(x1, x2, echoAt) {
  const m = match('ninefold'); resetPositions(m, [x1, x2]);
  if (echoAt !== undefined) { setVar(m, 0, ECHO, 1); setVar(m, 0, ECHO_T, pr.echoLife); setVar(m, 0, EX, echoAt * 100); }
  return m;
}
const dp = (m, log) => { run(m, 1, RIGHT, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT | L, 0, log); };
const fireball = (m, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | L, 0, log); };

// 1. leaving an echo
{
  const m = setup(-200, 200);
  const f0 = frame(m) + 1, log = []; run(m, 1, T, 0, log); run(m, 30, 0, 0, log);
  const placed = traitEvents(log, 0, 1)[0];
  check(placed && placed[1] - f0 + 1 === mvOf('T').startup + 1 && tvar(m, 0, ECHO) === 1 && tvar(m, 0, EX) === -20000,
    `T: the echo stays where he stands (frame ${mvOf('T').startup + 1})`, placed ? `${placed[1] - f0 + 1}` : 'none');
  run(m, 30, RIGHT); const ml = []; run(m, 1, T, 0, ml); run(m, 20, 0, 0, ml);
  const moved = traitEvents(ml, 0, 1)[0];
  check(moved && moved[5] === 1 && tvar(m, 0, EX) === pv(m, 0, P_X) && tvar(m, 0, EX) > -20000, 'T again moves it');
  const life = []; run(m, pr.echoLife + 5, 0, 0, life);
  const ends = traitEvents(life, 0, 2)[0];
  check(ends && ends[4] === 0 && ends[1] - moved[1] === pr.echoLife && tvar(m, 0, ECHO) === 0, `the echo lasts ${pr.echoLife} frames`, ends ? `${ends[1] - moved[1]}` : 'none');
  const cl = []; run(m, 1, T, 0, cl); run(m, 15, 0, 0, cl);
  check(traitEvents(cl, 0, 1).length === 0, `T can't start for ${pr.cooldown} frames after an echo ends`);
  run(m, pr.cooldown); const al = []; run(m, 1, T, 0, al); run(m, 15, 0, 0, al);
  check(traitEvents(al, 0, 1).length === 1, 'T again after the cooldown');
}
// 2. the copy
{
  // his 623L whiffs at 200 cm; the echo 50 cm from them plays it
  const m = setup(-250, -50, -100); setOption(m, 'dummy', 0);
  const h0 = pv(m, 1, P_HEALTH), log = []; dp(m, log); run(m, 60, 0, 0, log);
  const q = traitEvents(log, 0, 3)[0], plays = traitEvents(log, 0, 4)[0], hits = eventsOf(log, HIT, 0);
  check(q && plays && plays[1] - q[1] === pr.delay, `copy: the echo repeats his special ${pr.delay} frames later`, q && plays ? `${plays[1] - q[1]}` : 'none');
  const base = mvOf('623L').hits[0].damage;
  check(hits.length === 1 && h0 - pv(m, 1, P_HEALTH) === Math.floor(base * pr.copyPercent / 100), `copy: at ${pr.copyPercent}% damage`, `${h0 - pv(m, 1, P_HEALTH)} of ${base}`);
  check(tvar(m, 0, ECHO) === 1, 'copy: the echo stays');
  // projectiles too: two shots, the second from the echo's spot
  const s = setup(-250, 200, -100); setOption(s, 'dummy', 0);
  const sl = []; fireball(s, sl); run(s, 60, 0, 0, sl);
  const shots = eventsOf(sl, PROJECTILE_SPAWN, 0);
  const off = mvOf('236L').projectile.offset[0];
  check(shots.length === 2 && shots[1][6] === -100 + off, 'copy: his shots are repeated from the echo', shots.map((e) => e[6]).join(' '));
  // normals and supers are not copied
  const n = setup(-250, -50, -100); setOption(n, 'dummy', 0);
  const nl = []; run(n, 1, L, 0, nl); run(n, 50, 0, 0, nl);
  check(traitEvents(nl, 0, 3).length === 0, 'copy: normals are not copied');
  const sp = setup(-250, -50, -100); setOption(sp, 'infiniteMeter', 1);
  const spl = []; run(sp, 1, DOWN); run(sp, 1, DOWN | RIGHT); run(sp, 1, RIGHT); run(sp, 1, DOWN); run(sp, 1, DOWN | RIGHT); run(sp, 1, RIGHT | 4, 0, spl);
  const superOut = moveIdOf(sp, 0) === '236236H'; run(sp, 10, 0, 0, spl);
  check(superOut && traitEvents(spl, 0, 3).length === 0, 'copy: supers are not copied', superOut ? '' : 'super did not come out');
  // copies drop when the echo ends
  const d = setup(-250, -50, -100); setVar(d, 0, ECHO_T, 10); setOption(d, 'dummy', 0);
  const dl = []; dp(d, dl); run(d, 60, 0, 0, dl);
  check(traitEvents(dl, 0, 3).length === 1 && traitEvents(dl, 0, 4).length === 0, 'copy: dropped if the echo ends first');
}
// 3. catch up
{
  const m = setup(-200, 0, 150);
  run(m, 1, DOWN); const f0 = frame(m) + 1, log = []; run(m, 1, DOWN | T, 0, log); run(m, 20, 0, 0, log);
  const cu = traitEvents(log, 0, 5)[0], ends = traitEvents(log, 0, 2)[0];
  check(cu && cu[1] - f0 + 1 === mvOf('2T').startup + 1, `Catch up: on frame ${mvOf('2T').startup + 1}`, cu ? `${cu[1] - f0 + 1}` : 'none');
  check(cu && pv(m, 0, P_X) === 15000 && pv(m, 0, P_FACING) === -1 && ends && ends[4] === 1 && tvar(m, 0, ECHO) === 0,
    'Catch up: he takes the echo\'s place facing them; the echo ends', `x ${pv(m, 0, P_X)}`);
  const n = setup(-200, 0); const nl = []; run(n, 1, DOWN); run(n, 1, DOWN | T, 0, nl); run(n, 10, 0, 0, nl);
  check(traitEvents(nl, 0, 5).length === 0, 'Catch up needs an echo');
}
done();
