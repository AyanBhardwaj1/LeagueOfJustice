// Velvet Hammer's trait "The storm and the tide" does what data/fighters/velvet_hammer.json (trait block,
// rules._note) says. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, M, H, T, DOWN, LEFT, RIGHT, P_X, pOff,
} from './_lib.mjs';
import { PROJECTILE_SPAWN } from '../../src/sim/events.js';

const { check, done } = makeChecker();
const MAUL = 0, STORM = 1, OUT_T = 2, FLIGHT = 3, MX = 5, MY = 6, BOLTS = 12;
const F = fighter('velvet_hammer');
const tr = F.json.trait, pr = tr.params;
const BOLT_EVERY = (tr.rules && tr.rules.boltEvery) || 6;
function setup(layout) { const m = match('velvet_hammer'); resetPositions(m, layout); setOption(m, 'dummy', 0); return m; }
const fling = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | btn, 0, log); };
const until = (m, n, pred, log) => { for (let i = 0; i < n; i++) { const l = []; run(m, 1, 0, 0, l); if (log) log.push(...l); if (pred(l)) return i + 1; } return -1; };
const moveOf = (m, bits) => { run(m, 1, bits, 0); const id = moveIdOf(m, 0); run(m, 60, 0, 0); return id; };

// 1. throw, the fists, return, catch
{
  const m = setup([-300, 220]);
  const log = []; fling(m, L, log); run(m, 15, 0, 0, log);
  check(tvar(m, 0, MAUL) === 0 && tvar(m, 0, FLIGHT) === 1 && traitEvents(log, 0, 1).length === 1, '236L: the maul goes out (maul 0)');
  const back = until(m, 200, (l) => traitEvents(l, 0, 3).length > 0, log);
  const turns = traitEvents(log, 0, 2);
  check(turns.length === 1 && turns[0][4] === 2 && back > 0 && tvar(m, 0, MAUL) === 1 && tvar(m, 0, FLIGHT) === 0,
    `it runs its course, turns home at ${pr.returnSpeed} cm a frame and she catches it`, `${back} frames`);
  // while it is out: fists, and no maul moves
  const f = setup([-300, 220]); fling(f, H, []); run(f, 40, 0, 0);
  const out = tvar(f, 0, FLIGHT) !== 0;
  const fist = moveOf(f, M);
  const l2 = []; run(f, 1, DOWN, 0, l2); run(f, 1, DOWN, 0, l2); run(f, 1, DOWN | L, 0, l2); run(f, 20, 0, 0, l2);
  check(out && fist === 'f5M.f' && eventsOf(l2, PROJECTILE_SPAWN, 0).length === 0, 'while it is out: fists (f5M.f), and no Rolling thunder', `${out} ${fist}`);
  const h = setup([-300, 220]);
  check(moveOf(h, M) === 'f5M', 'maul in hand: f5M');
}
// 2. a hit on the way home: 236L misses them at ~370 cm; as it turns they step in behind it
{
  const m = setup([-250, 120]);
  const log = []; fling(m, L, log); until(m, 60, (l) => traitEvents(l, 0, 2).length > 0, log);
  const miss = eventsOf(log, HIT, 0).length === 0;
  const px = tvar(m, 0, MX) / 100 - 60;
  m.S[pOff(1) + P_X] = px * 100;
  until(m, 60, (l) => traitEvents(l, 0, 3).length > 0, log);
  const ret = traitEvents(log, 0, 4);
  check(miss && ret.length === 1 && ret[0][4] === 1 && ret[0][5] === 1 && eventsOf(log, HIT, 0).length === 1,
    'the maul can hit on the way home (returnHit, once)', `miss ${miss} return hits ${ret.length}`);
}

// 3. out too long
{
  const m = setup([-300, 250]);
  const log = []; fling(m, L, log); run(m, 15, 0, 0, log);
  setVar(m, 0, OUT_T, pr.maxOut - 1); run(m, 2, 0, 0, log);
  check(traitEvents(log, 0, 2).length === 1 && tvar(m, 0, FLIGHT) === 2, `after ${pr.maxOut} frames out it comes home on its own`);
}
// 4. knocked down on the way home by a strength 3 shot: it drops and slides home, no hit
{
  const m = setup([-300, 150]);
  const log = []; fling(m, L, log); until(m, 80, (l) => traitEvents(l, 0, 2).length > 0, log);
  const dl = []; run(m, 1, 0, DOWN, dl); run(m, 1, 0, DOWN | LEFT, dl); run(m, 1, 0, LEFT | L, dl);
  until(m, 30, (l) => eventsOf(l, PROJECTILE_SPAWN, 1).length > 0, dl);
  const shot = eventsOf(dl, PROJECTILE_SPAWN, 1)[0];
  if (shot) { setVar(m, 0, MX, (shot[6] - 30) * 100); setVar(m, 0, MY, shot[7] * 100); setVar(m, 0, FLIGHT, 2); }
  until(m, 4, (l) => traitEvents(l, 0, 2).length > 0, dl);
  const dropped = traitEvents(dl, 0, 2).find((e) => e[4] === 3);
  check(shot && dropped && tvar(m, 0, MY) === 0, 'a strength 3+ shot on the way home drops it to the floor');
  const hl = []; until(m, 150, (l) => traitEvents(l, 0, 3).length > 0, hl);
  check(tvar(m, 0, MAUL) === 1 && traitEvents(hl, 0, 4).length === 0, 'it slides home along the floor, no hit');
}
// 5. Back to me: the 236L misses at 370 cm; while it is out they step in between, and T calls it home
{
  const m = setup([-250, 120]);
  const log = []; fling(m, L, log); run(m, 30, 0, 0, log);
  const out = tvar(m, 0, FLIGHT) === 1;
  m.S[pOff(1) + P_X] = (tvar(m, 0, MX) / 100 - 70) * 100;
  run(m, 1, T, 0, log);
  let mv = '';
  for (let i = 0; i < 40; i++) { run(m, 1, 0, 0, log); if (moveIdOf(m, 0) === 'T') mv = 'T'; }
  const called = traitEvents(log, 0, 2).find((e) => e[4] === 4), rec = traitEvents(log, 0, 4).find((e) => e[5] === 2);
  check(out && mv === 'T' && called && rec && rec[4] === 1 && tvar(m, 0, MAUL) === 1,
    'T Back to me: straight home, hitting them from behind (recallHit), caught', JSON.stringify({ out, mv, called: !!called, rec: !!rec }));
  const n = setup([-250, 50]); run(n, 1, T); const nm = moveIdOf(n, 0); run(n, 70, 0, 0);
  check(nm === 'T.c', 'maul in hand, T is Storm charge instead');
}
// 6. a throw stopped in its startup gives the maul back
{
  const m = setup('close');
  const log = []; run(m, 1, 0, H, log); run(m, 4, 0, 0, log); fling(m, L, log); run(m, 40, 0, 0, log);
  const hit = eventsOf(log, HIT, 1).length > 0, spawned = eventsOf(log, PROJECTILE_SPAWN, 0).length;
  check(hit && spawned === 0 && tvar(m, 0, MAUL) === 1 && traitEvents(log, 0, 8).length === 1,
    'hit out of the throw before the maul leaves her hand: it stays hers', JSON.stringify({ hit, spawned, maul: tvar(m, 0, MAUL) }));
}
// 7. 236236H recalls the maul first
{
  const m = setup([-300, 250]); setOption(m, 'infiniteMeter', 1);
  const log = []; fling(m, L, log); run(m, 35, 0, 0, log);
  const away = tvar(m, 0, FLIGHT) !== 0;
  run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | H, 0, log);
  check(away && moveIdOf(m, 0) === '236236H' && traitEvents(log, 0, 3).length === 1 && tvar(m, 0, MAUL) === 1, '236236H: an out maul is recalled first');
}
// 8. storm charge
{
  const m = setup([-100, 0]);
  const log = []; run(m, 200, T, 0, log);
  const one = traitEvents(log, 0, 5);
  const su = F.json.moves.find((x) => x.id === 'T.c').startup;
  check(one.length >= 1 && one[0][1] - log[0][1] === su + pr.stormFrames - 1, `T.c held: 1 storm per ${pr.stormFrames} active frames`, `${one.length ? one[0][1] - log[0][1] : -1}`);
  run(m, 10, 0, 0); run(m, 200, T, 0); run(m, 10, 0, 0); run(m, 200, T, 0);
  check(tvar(m, 0, STORM) === tr.max.storm, `storm stops at ${tr.max.storm}`);
  const r = setup([-100, 0]); run(r, 1, T); run(r, 20, T); run(r, 60, 0, 0);
  check(tvar(r, 0, STORM) === 0, 'let go early: no storm');
}
// 9. the storm rides the next special: one bolt per storm, 6 frames apart, from its first hit (a projectile here)
{
  const m = setup([-150, 150]); setVar(m, 0, STORM, 3);
  const log = []; fling(m, L, log); run(m, 90, 0, 0, log);
  const spent = traitEvents(log, 0, 6), bolts = traitEvents(log, 0, 7);
  const first = eventsOf(log, HIT, 0)[0];
  const okGap = bolts.length === 3 && bolts[1][1] - bolts[0][1] === BOLT_EVERY && bolts[2][1] - bolts[1][1] === BOLT_EVERY;
  check(spent.length === 1 && spent[0][4] === 3 && tvar(m, 0, STORM) === 0 && first && bolts.length === 3 && bolts[0][1] === first[1] + 1 && okGap && bolts.every((b) => b[4] === 1),
    `236L with 3 storm: 3 bolts on them, ${BOLT_EVERY} frames apart, from the first hit`, JSON.stringify(bolts.map((b) => [b[1], b[4]])));
  check(eventsOf(log, HIT, 0).length >= 4, 'each bolt is a hit (combo)', `${eventsOf(log, HIT, 0).length}`);
  // blocked: the bolts come down on the guard too
  const b = setup([-150, 150]); setVar(b, 0, STORM, 2); setOption(b, 'dummy', 1); setOption(b, 'dummyGuard', 'all');
  const bl = []; fling(b, L, bl); run(b, 90, 0, 0, bl);
  const bb = traitEvents(bl, 0, 7);
  check(bb.length === 2 && bb.every((x) => x[4] === 2) && eventsOf(bl, BLOCK, 0).length === 3, 'on block the bolts fall on the guard', JSON.stringify(bb.map((x) => x[4])));
  // a whiff: the storm is spent all the same, no bolts
  const w = setup([-300, 220]); setVar(w, 0, STORM, 2);
  const wl = []; run(w, 1, DOWN, 0, wl); run(w, 1, DOWN | LEFT, 0, wl); run(w, 1, LEFT | L, 0, wl); run(w, 120, 0, 0, wl);
  check(moveIdOf(w, 0) === '' && traitEvents(wl, 0, 6).length === 1 && tvar(w, 0, STORM) === 0 && traitEvents(wl, 0, 7).length === 0 && tvar(w, 0, BOLTS) === 0,
    'a special that whiffs spends the storm, no bolts');
  // a body special (623L): the first bolt waits for her hit stop to end
  const u = setup('close'); setVar(u, 0, STORM, 1);
  const ul = []; run(u, 1, RIGHT, 0, ul); run(u, 1, DOWN, 0, ul); run(u, 1, DOWN | RIGHT | L, 0, ul); run(u, 60, 0, 0, ul);
  const uh = eventsOf(ul, HIT, 0)[0], ub = traitEvents(ul, 0, 7)[0];
  const stop = F.json.moves.find((x) => x.id === '623L').hits[0].hitstop;
  check(uh && ub && ub[1] - uh[1] >= stop && ub[4] === 1, '623L: the bolt falls once her hit stop is over', JSON.stringify({ hit: uh && uh[1], bolt: ub && ub[1], stop }));
  // supers don't take the storm
  const s = setup([-100, 50]); setOption(s, 'infiniteMeter', 1); setVar(s, 0, STORM, 2);
  run(s, 1, DOWN); run(s, 1, DOWN | RIGHT); run(s, 1, RIGHT); run(s, 1, DOWN); run(s, 1, DOWN | RIGHT); run(s, 1, RIGHT | H);
  run(s, 20, 0, 0);
  check(tvar(s, 0, STORM) === 2, 'supers leave the storm alone');
}
done();
