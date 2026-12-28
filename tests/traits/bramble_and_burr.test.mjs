// Bramble & Burr's trait "Fetch" does what docs/combat/traits.md section 23 and data/fighters/bramble_and_burr.json say.
// Owner: traits. Burr is the sim's companion entity; the opponent is the default test opponent (Meridian).
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, M, T, DOWN, LEFT, RIGHT,
} from './_lib.mjs';
import { E_ACTIVE, E_X, E_Y, E_MOVE, E_FLAGS, P_X, P_Y, P_STATE, ST_ATTACK, eOff } from '../../src/sim/layout.js';
import { COMPANION_HIT, PROJECTILE_SPAWN } from '../../src/sim/events.js';
import { traitApi } from '../../src/sim/sim.js';

const { check, done } = makeChecker();
const BURR = 0, HP = 1, COOL = 2, RIDE = 4, RET = 5, PERCH = 9;
const F = fighter('bramble_and_burr');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
const T_MV = F.json.moves.find((x) => x.id === 'T'), S6T = F.json.moves.find((x) => x.id === '6T');
function setup(layout) { const m = match('bramble_and_burr'); resetPositions(m, layout || [-150, 150]); setOption(m, 'dummy', 0); run(m, 2, 0, 0); return m; }
const burr = (m) => eOff(traitApi.companion(m, 0));
const bx = (m) => m.S[burr(m) + E_X], by = (m) => m.S[burr(m) + E_Y];
const home = (m) => [pv(m, 0, P_X) + pr.hover[0] * 100, pv(m, 0, P_Y) + pr.hover[1] * 100];   // facing right
const atHome = (m) => { const [x, y] = home(m); return bx(m) === x && by(m) === y; };
// the opponent's 5L (300) / 5M (600) at Burr, from 180 cm
function struck(m, btn, log = []) { run(m, 1, 0, btn, log); run(m, 40, 0, 0, log); return log; }
const fetch = (m, log = []) => { run(m, 1, T, 0, log); return log; };
const herHits = (log) => eventsOf(log, HIT, 0).map((e) => e[3]);

// 1. Burr hovers at his spot, up at full hp
{
  const m = setup();
  check(traitApi.companion(m, 0) >= 0 && atHome(m) && tvar(m, 0, BURR) === 1 && tvar(m, 0, HP) === pr.burrHp,
    `Burr hovers at [${pr.hover}] from her feet, up, ${pr.burrHp} hp`, `${bx(m)} ${by(m)} vs ${home(m)}`);
}
// 2. T Fetch: the shot leaves from his spot and he rides it; she is free again before he is
{
  const m = setup(); const x0 = bx(m), y0 = by(m);
  const log = fetch(m); run(m, T_MV.startup + 1, 0, 0, log);
  const sp = eventsOf(log, PROJECTILE_SPAWN, 0)[0];
  check(sp && sp[6] === (x0 / 100 | 0) && sp[7] === (y0 / 100 | 0) && tvar(m, 0, RIDE) === 1 && m.S[burr(m) + E_MOVE] > 0,
    'Fetch: the shot spawns from his live spot and he rides it', JSON.stringify(sp && sp.slice(3, 8)));
  run(m, T_MV.active + T_MV.recovery, 0, 0, log);
  check(pv(m, 0, P_STATE) !== ST_ATTACK && tvar(m, 0, RIDE) === 1, 'she is free while he is still on the shot');
  run(m, 40, 0, 0, log);
  check(herHits(log)[0] === T_MV.projectile.hit.damage, `his dive hits for ${T_MV.projectile.hit.damage} at full hp`, `${herHits(log)}`);
}
// 3. back over returnFrames in a line, then burrCool; Fetch waits for both
{
  const m = setup('far'); fetch(m);
  run(m, T_MV.startup + 1, 0, 0);
  let f = 0; while (tvar(m, 0, RIDE)) { run(m, 1, 0, 0); if (++f > 200) break; }
  check(tvar(m, 0, RET) === pr.returnFrames - 1, 'the shot ends: he flies back', `${tvar(m, 0, RET)}`);
  const x1 = bx(m); run(m, 1, 0, 0); const x2 = bx(m); run(m, 1, 0, 0); const x3 = bx(m);
  check(x1 > x2 && x2 > x3 && Math.abs((x1 - x2) - (x2 - x3)) <= 700, 'in a straight line toward his spot', `${x1} ${x2} ${x3}`);
  run(m, 1, T, 0);
  check(moveIdOf(m, 0) !== 'T', 'no Fetch while he flies back');
  run(m, pr.returnFrames - 4, 0, 0);
  check(tvar(m, 0, RET) === 0 && atHome(m) && tvar(m, 0, COOL) === pr.cooldown, `home after ${pr.returnFrames} frames, burrCool ${pr.cooldown}`, `${tvar(m, 0, RET)} ${tvar(m, 0, COOL)}`);
  run(m, 20, 0, 0); run(m, 1, T, 0);
  check(moveIdOf(m, 0) !== 'T', 'no Fetch on cooldown');
  run(m, pr.cooldown, 0, 0);
  check(tvar(m, 0, COOL) === 0, 'cooldown over'); run(m, 1, T, 0);
  check(moveIdOf(m, 0) === 'T', 'Fetch again');
}
// 4. his damage by hp: 100% at 300 or more, 80% below
{
  const at = (hp) => { const m = setup(); setVar(m, 0, HP, hp); run(m, 1, 0, 0); const log = fetch(m); run(m, 60, 0, 0, log); return [herHits(log)[0], tvar(m, 0, HP)]; };
  const d = T_MV.projectile.hit.damage, [a, ha] = at(300), [b, hb] = at(299);
  check(a === d && ha === 300, `at 300 hp: ${d}`, `${a} ${ha}`);
  check(b === (d * ru.burrDamagePercentWhenHurt[1][1] / 100 | 0) && hb === 299, `below 300: ${ru.burrDamagePercentWhenHurt[1][1]}%`, `${b}`);
}
// 5. hits on him cost hp; at 0 he is down for downFrames, then back at full hp
{
  const m = setup([-90, 90]); const log = struck(m, L);
  const c = eventsOf(log, COMPANION_HIT, 0)[0], e1 = traitEvents(log, 0, 1)[0];
  check(c && tvar(m, 0, HP) === pr.burrHp - c[4] && e1 && e1[4] === c[4] && e1[5] === tvar(m, 0, HP) && tvar(m, 0, BURR) === 1,
    'a hit on Burr costs its damage (TRAIT 1)', `${tvar(m, 0, HP)} ${JSON.stringify(e1 && e1.slice(3, 6))}`);
  const dl = struck(m, M);
  check(tvar(m, 0, BURR) === 0 && tvar(m, 0, HP) === 0 && traitEvents(dl, 0, 2).length === 1 && (m.S[burr(m) + E_FLAGS] & 32), 'at 0: burr 0, down (TRAIT 2)');
  run(m, 40, 0, 0);
  check(by(m) === 0, 'he falls');
  const n = []; run(m, 1, T, 0, n);
  check(moveIdOf(m, 0) !== 'T' && !eventsOf(n, PROJECTILE_SPAWN, 0).length, 'no Fetch while he is down');
  const d0 = traitEvents(dl, 0, 2)[0][1], bl = []; run(m, pr.downFrames, 0, 0, bl);
  const back = traitEvents(bl, 0, 3)[0];
  check(back && back[1] - d0 === pr.downFrames && back[5] === 2 && tvar(m, 0, BURR) === 1 && tvar(m, 0, HP) === pr.burrHp,
    `down ${pr.downFrames} frames, then back at ${pr.burrHp} (TRAIT 3, c 2)`, `${back ? back[1] - d0 : -1}`);
}
// 6. 2T Mend: +mendHp up to the cap; down, he is back at mendHp
{
  const m = setup(); setVar(m, 0, HP, 100); run(m, 1, 0, 0);
  const log = []; run(m, 1, DOWN | T, 0, log); run(m, 40, 0, 0, log);
  const e = traitEvents(log, 0, 3)[0];
  check(tvar(m, 0, HP) === 100 + pr.mendHp && e && e[5] === 0, `Mend: +${pr.mendHp}`, `${tvar(m, 0, HP)}`);
  setVar(m, 0, HP, 500); run(m, 1, 0, 0); run(m, 1, DOWN | T, 0); run(m, 40, 0, 0);
  check(tvar(m, 0, HP) === pr.burrHp, `up to ${pr.burrHp}`);
  const d = setup([-90, 90]); struck(d, M);
  check(tvar(d, 0, BURR) === 0, '(he is down)');
  const ml = []; run(d, 1, DOWN | T, 0, ml); run(d, 40, 0, 0, ml);
  const b = traitEvents(ml, 0, 3)[0];
  check(tvar(d, 0, BURR) === 1 && tvar(d, 0, HP) === pr.mendHp && b && b[5] === 1 && !(d.S[burr(d) + E_FLAGS] & 32), `down: Mend brings him back at ${pr.mendHp}`);
  run(d, 120, 0, 0);
  check(atHome(d), 'and he flies back up to his spot');
}
// 7. 4T Burr, here: ends his shot, home on frame 4, burrCool 0
{
  const m = setup([-250, 250]); fetch(m); run(m, T_MV.startup + T_MV.active + T_MV.recovery + 6, 0, 0);
  const shot = m.S[burr(m) + E_MOVE] - 1;
  check(tvar(m, 0, RIDE) === 1 && shot >= 0, '(he is on a shot)');
  const log = []; run(m, 1, LEFT | T, 0, log);
  const e = traitEvents(log, 0, 4)[0];
  check(moveIdOf(m, 0) === '4T' && !m.S[eOff(shot) + E_ACTIVE] && e && e[4] === 1, '4T: the shot ends (TRAIT 4)');
  run(m, 2, 0, 0);
  check(!atHome(m), '(on his way)');
  run(m, 1, 0, 0);
  check(atHome(m) && tvar(m, 0, COOL) === 0 && tvar(m, 0, RET) === 0, 'home on the move\'s frame 4, burrCool 0');
  run(m, 20, 0, 0); run(m, 1, T, 0);
  check(moveIdOf(m, 0) === 'T', 'Fetch at once after');
}
// 8. 6T Snatch pulls them toward her
{
  const m = setup([-150, 150]); const x0 = pv(m, 1, P_X);
  const log = []; run(m, 1, RIGHT | T, 0, log); run(m, 50, 0, 0, log);
  check(eventsOf(log, HIT, 0).length >= 1 && pv(m, 1, P_X) < x0, 'Snatch on hit pulls them in', `${x0} -> ${pv(m, 1, P_X)}`);
  check(herHits(log)[0] === S6T.projectile.hit.damage, `Snatch hits for ${S6T.projectile.hit.damage}`);
}
// 9. idle: he perches every perchEvery frames for 30 (render)
{
  const m = setup(); const log = []; run(m, pr.perchEvery + 2, 0, 0, log);
  check(traitEvents(log, 0, 5).length === 1 && tvar(m, 0, PERCH) > 0, `a perch after ${pr.perchEvery} idle frames (TRAIT 5)`);
  run(m, 30, 0, 0);
  check(tvar(m, 0, PERCH) === 0, 'for 30 frames');
}
done();
