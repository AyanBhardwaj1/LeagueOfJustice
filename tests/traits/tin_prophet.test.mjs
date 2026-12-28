// Tin Prophet's trait "Change ringing" does what docs/combat/traits.md section 20 and data/fighters/tin_prophet.json
// say. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  BLOCK, HIT, L, H, T, DOWN, LEFT, RIGHT, P_HEALTH,
} from './_lib.mjs';
import { P_VX, G_FRAME, E_VX, eOff } from '../../src/sim/layout.js';
import { PROJECTILE_SPAWN } from '../../src/sim/events.js';
import { TRAITS } from '../../src/sim/traits/index.js';

const { check, done } = makeChecker();
const MODULE = 0;
const F = fighter('tin_prophet');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
function setup(layout, mod) { const m = match('tin_prophet'); resetPositions(m, layout || [-200, 100]); setOption(m, 'dummy', 0); if (mod) setVar(m, 0, MODULE, mod); return m; }
const qcf = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | btn, 0, log); };
const qcb = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | LEFT, 0, log); run(m, 1, LEFT | btn, 0, log); };

// 1. T Change arms: on frame 22, Bell -> Lamplighter -> Mason -> Bell
{
  const m = setup(); const seen = [];
  for (let k = 0; k < 3; k++) {
    const f0 = m.S[G_FRAME] + 1, log = []; run(m, 1, T, 0, log); run(m, 50, 0, 0, log);
    const e = traitEvents(log, 0).find((x) => x[3] >= 1 && x[3] <= 3);
    seen.push([tvar(m, 0, MODULE), e ? e[3] : -1, e ? e[1] - f0 + 1 : -1]);
  }
  check(JSON.stringify(seen.map((s) => s[0])) === '[1,2,0]' && seen.every((s) => s[1] === s[0] + 1), 'T cycles Bell -> Lamplighter -> Mason -> Bell (event a = module + 1)', JSON.stringify(seen));
  check(seen.every((s) => s[2] === pr.changeAt), `the change is on frame ${pr.changeAt}`, JSON.stringify(seen.map((s) => s[2])));
  const h = setup(); run(h, 1, T); run(h, pr.changeAt - 2, 0, 0);
  check(tvar(h, 0, MODULE) === 0, 'not before it');
  run(h, 200, 0, 0); resetPositions(h, [-200, 100]);
  check(tvar(h, 0, MODULE) === 0, 'a reset (round start) puts the Bell arms back');
}
// 2. the 236 group follows the arms
{
  const ids = [0, 1, 2].map((mod) => { const m = setup([-200, 100], mod); qcf(m, L); return moveIdOf(m, 0); });
  check(JSON.stringify(ids) === '["236L","236L.l","236L.m"]', 'the 236 button picks the arms\' version', JSON.stringify(ids));
}
// 3. Bell: projectiles at 120%
{
  const m = setup([-300, 200]); const log = []; qcf(m, L, log);
  let vx = null;
  for (let i = 0; i < 30 && vx === null; i++) { const l = []; run(m, 1, 0, 0, l); const s = eventsOf(l, PROJECTILE_SPAWN, 0)[0]; if (s) vx = m.S[eOff(s[3]) + E_VX]; }
  const speed = F.json.moves.find((x) => x.id === '236L').projectile.speed;
  check(vx === ((Math.round(speed * 100) * ru.bellProjectileSpeedPercent) / 100 | 0), `Bell: Palm bell flies at ${ru.bellProjectileSpeedPercent}% speed`, `${vx} for speed ${speed}`);
}
// 4. Lamplighter: chip 150%
{
  const chip = (mod) => {
    const m = setup('close', mod); setOption(m, 'dummy', 1); setOption(m, 'dummyGuard', 'all');
    const h0 = pv(m, 1, P_HEALTH), l = []; qcb(m, L, l); run(m, 50, 0, 0, l);
    return [h0 - pv(m, 1, P_HEALTH), eventsOf(l, BLOCK, 0).length];
  };
  const [c0, b0] = chip(0), [c1, b1] = chip(1), [c2] = chip(2);
  check(b0 === 1 && b1 === 1 && c0 > 0 && c1 === ((c0 * ru.lamplighterChipPercent) / 100 | 0) && c2 === c0, `Lamplighter: chip ${ru.lamplighterChipPercent}% (214L blocked)`, `${c0} ${c1} ${c2}`);
}
// 5. Mason: armour on the heavies from frame 2 to their first active frame; walk 90%, dashes as ever
{
  const trade = (mod) => { const m = setup('close', mod); const log = []; run(m, 1, H, L, log); run(m, 40, 0, 0, log); return [traitEvents(log, 0, 4).length, eventsOf(log, HIT, 0).length]; };
  const [a0, h0] = trade(0), [a2, h2] = trade(2);
  check(a0 === 0 && h0 === 0 && a2 === 1 && h2 >= 1, 'Mason: c5H armours a jab and lands', `${a0}/${h0} ${a2}/${h2}`);
  const tp = TRAITS.tin_prophet, m = setup('close', 2);
  const c5H = m.T[0].idIndex['c5H'], st = F.json.moves.find((x) => x.id === 'c5H').startup, j = m.T[0].idIndex['5L'];
  const a1 = tp.extraArmor(m, 0, c5H, 1), af = tp.extraArmor(m, 0, c5H, ru.masonArmorFrom), ae = tp.extraArmor(m, 0, c5H, st + 1), ax = tp.extraArmor(m, 0, c5H, st + 2);
  check(a1 === 0 && af === 1 && ae === 1 && ax === 0, `from frame ${ru.masonArmorFrom} to the first active frame`, `${a1} ${af} ${ae} ${ax}`);
  check(tp.extraArmor(m, 0, j, 3) === 0 && tp.extraArmor(setup('close', 0), 0, c5H, 3) === 0, 'only the listed moves, only as Mason');
  const walk = (mod) => { const w = setup([-200, 100], mod); run(w, 3, RIGHT, 0); return pv(w, 0, P_VX); };
  check(walk(2) === ((walk(0) * ru.masonWalkPercent) / 100 | 0), `Mason walks at ${ru.masonWalkPercent}%`, `${walk(0)} ${walk(2)}`);
  const dash = (mod) => { const d = setup([-300, 200], mod); run(d, 1, RIGHT); run(d, 1, 0); run(d, 1, RIGHT); run(d, 3, 0, 0); return pv(d, 0, P_VX); };
  check(dash(2) === dash(0) && dash(0) > 0, 'his dash is the same speed', `${dash(0)} ${dash(2)}`);
}
done();
