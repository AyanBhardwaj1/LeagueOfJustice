// Paper Tiger's trait "Decoy" does what data/fighters/paper_tiger.json and docs/combat/traits.md say. Owner: traits.
// Feints and the Dud popper are the sim's (data feint / projectile.fake); they are checked here end to end for her.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, H, T, X, DOWN, RIGHT, P_X, P_HEALTH, P_FACING,
} from './_lib.mjs';
import { FEINT, PROJECTILE_SPAWN, PROJECTILE_HIT } from '../../src/sim/events.js';

const { check, done } = makeChecker();
const PROPS = 0, DECOY = 1, DX = 3, DLIFE = 4, DFACE = 5;
const F = fighter('paper_tiger');
const tr = F.json.trait, pr = tr.params;
const mvOf = (id) => F.json.moves.find((x) => x.id === id);
const frame = (m) => m.S[0];

function setup(x1, x2, decoyAt) {
  const m = match('paper_tiger'); resetPositions(m, [x1, x2]);
  if (decoyAt !== undefined) { setVar(m, 0, DECOY, 1); setVar(m, 0, DX, decoyAt * 100); setVar(m, 0, DLIFE, pr.decoyLife); }
  return m;
}

// 1. props
{
  const m = setup(-200, 200);
  check(tvar(m, 0, PROPS) === tr.start.props, `props start at ${tr.start.props}`);
  run(m, pr.propEvery - 1); const before = tvar(m, 0, PROPS); run(m, 1);
  check(before === tr.start.props && tvar(m, 0, PROPS) === tr.start.props + 1, `a prop comes back every ${pr.propEvery} frames`);
  run(m, pr.propEvery * 2);
  check(tvar(m, 0, PROPS) === tr.max.props, `props top out at ${tr.max.props}`);
}
// 2. sending in a decoy
{
  const m = setup(-200, 200);
  const f0 = frame(m) + 1, log = []; run(m, 1, T, 0, log); run(m, 30, 0, 0, log);
  const out = traitEvents(log, 0, 1)[0];
  check(out && out[1] - f0 + 1 === mvOf('T').startup + 1, `T: the decoy unfolds on frame ${mvOf('T').startup + 1}`, out ? `${out[1] - f0 + 1}` : 'none');
  check(out && tvar(m, 0, DX) === (-200 + pr.stepOut) * 100 && tvar(m, 0, DECOY) === 1 && tvar(m, 0, PROPS) === tr.start.props - 1,
    `T: ${pr.stepOut} cm ahead, decoy 1, spends a prop`);
  setVar(m, 0, PROPS, 2); run(m, 1, T); const again = moveIdOf(m, 0);
  check(again !== 'T' && tvar(m, 0, PROPS) === 2, 'T: not while a decoy is out', again);
  const life = []; run(m, pr.decoyLife, 0, 0, life);
  const gone = traitEvents(life, 0, 2)[0];
  check(gone && gone[4] === 0 && out && gone[1] - out[1] === pr.decoyLife && tvar(m, 0, DECOY) === 0, `an unused decoy lasts ${pr.decoyLife} frames`, gone && out ? `${gone[1] - out[1]}` : 'none');
  const none = setup(-200, 200); setVar(none, 0, PROPS, 0); const nl = []; run(none, 1, T, 0, nl); run(none, 20, 0, 0, nl);
  check(traitEvents(nl, 0, 1).length === 0, 'T needs a prop');
}
// 3. the copy
{
  // her far 5L whiffs at 130 cm; the decoy 40 cm closer plays it and reaches
  const m = setup(-200, -70, -160); setOption(m, 'dummy', 0);
  const h0 = pv(m, 1, P_HEALTH), f0 = frame(m) + 1, log = []; run(m, 1, L, 0, log); run(m, 40, 0, 0, log);
  const taken = traitEvents(log, 0, 3)[0], plays = traitEvents(log, 0, 4)[0], hits = eventsOf(log, HIT, 0);
  check(taken && plays && plays[1] - taken[1] === pr.copyDelay, `copy: the decoy plays her move ${pr.copyDelay} frames later`, taken && plays ? `${plays[1] - taken[1]}` : 'none');
  const base = mvOf('f5L').hits[0].damage;
  check(hits.length === 1 && h0 - pv(m, 1, P_HEALTH) === Math.floor(base * pr.copyPercent / 100), `copy: its hits at ${pr.copyPercent}% damage`, `${h0 - pv(m, 1, P_HEALTH)} of ${base}`);
  check(hits.length === 1 && hits[0][1] - f0 + 1 === pr.copyDelay + mvOf('f5L').startup + 1, 'copy: the hit comes on the copy\'s first active frame', hits[0] ? `${hits[0][1] - f0 + 1}` : '');
  const crumpled = traitEvents(log, 0, 2)[0];
  check(crumpled && crumpled[4] === 1 && tvar(m, 0, DECOY) === 0, 'copy: then the decoy crumples');
  // only her next move, and only the kinds in rules.copies
  const n = setup(-200, -70, -160); setOption(n, 'dummy', 0);
  const nl = []; run(n, 1, X, 0, nl); run(n, 40, 0, 0, nl);
  check(traitEvents(nl, 0, 3).length === 0 && tvar(n, 0, DECOY) === 1, 'copy: a throw is not copied (rules.copies)');
  // the decoy turns to face the opponent: here it stands past them
  const b = setup(-250, -100, -30); setOption(b, 'dummy', 0);   // her own 5L can't reach at 150 cm
  const bl = []; run(b, 1, L, 0, bl); run(b, 30, 0, 0, bl);
  check(eventsOf(bl, HIT, 0).length === 1 && traitEvents(bl, 0, 4).length === 1, 'copy: played facing the opponent (from behind them)', `facing ${tvar(b, 0, DFACE)}`);
  // no hurtbox: an enemy strike passes through
  const s = setup(-300, -70, -140); setOption(s, 'dummy', 0);
  const sl = []; run(s, 1, 0, H, sl); run(s, 30, 0, 0, sl);
  check(tvar(s, 0, DECOY) === 1 && eventsOf(sl, HIT, 1).length === 0, 'the decoy has no hurtbox');
}
// 4. switcheroo
{
  const m = setup(-200, 0, 100);
  const f0 = frame(m) + 1, log = []; run(m, 1, DOWN | T, 0, log); run(m, 15, 0, 0, log);
  const sw = traitEvents(log, 0, 5)[0];
  check(sw && sw[1] - f0 + 1 === mvOf('2T').startup + 1, `Switcheroo: on frame ${mvOf('2T').startup + 1}`, sw ? `${sw[1] - f0 + 1}` : 'none');
  check(sw && pv(m, 0, P_X) === 10000 && pv(m, 0, P_FACING) === -1 && tvar(m, 0, DECOY) === 0 && traitEvents(log, 0, 2).some((e) => e[4] === 2),
    'Switcheroo: she takes the decoy\'s place facing them, the decoy crumples', `x ${pv(m, 0, P_X)}`);
  const n = setup(-200, 0); const nl = []; run(n, 1, DOWN | T, 0, nl); run(n, 10, 0, 0, nl);
  check(traitEvents(nl, 0, 5).length === 0, 'Switcheroo needs a decoy');
}
// 5. the sim's feints and dud, for her
{
  const m = setup(-200, 100); const props = tvar(m, 0, PROPS);
  const log = []; run(m, 1, DOWN); run(m, 1, DOWN | RIGHT); run(m, 1, RIGHT | L, 0, log); run(m, 4, 0, 0, log); run(m, 1, T, 0, log); run(m, 40, 0, 0, log);
  check(eventsOf(log, FEINT, 0).length === 1 && eventsOf(log, PROJECTILE_SPAWN, 0).length === 0 && tvar(m, 0, PROPS) === props && traitEvents(log, 0, 1).length === 0,
    'feint: T on Party popper\'s feint frames stops it, costs nothing');
  const d = setup(-200, 100); setOption(d, 'dummy', 0);
  const dl = []; run(d, 1, DOWN); run(d, 1, DOWN | RIGHT); run(d, 1, RIGHT | T, 0, dl); run(d, 80, 0, 0, dl);
  const ph = eventsOf(dl, PROJECTILE_HIT, 0)[0];
  check(eventsOf(dl, PROJECTILE_SPAWN, 0).length === 1 && ph && ph[4] === 6 && eventsOf(dl, HIT, 0).length + eventsOf(dl, BLOCK, 0).length === 0,
    'Dud popper: vanishes on touching them, no hit or block');
}
done();
