// Tangent's trait "Doorways" does what data/fighters/tangent.json (trait block, rules._note) says. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, H, T, DOWN, LEFT, RIGHT, P_X, P_FACING, G_HALFW,
} from './_lib.mjs';
import { PROJECTILE_SPAWN, KNOCKDOWN } from '../../src/sim/events.js';

const { check, skip, done } = makeChecker();
const DOORS = 0, DA = 1, DB = 2, ALIFE = 3, BLIFE = 4;
const F = fighter('tangent');
const tr = F.json.trait, pr = tr.params;
function setup(layout, foe) { const m = match('tangent', foe); resetPositions(m, layout); setOption(m, 'dummy', 0); return m; }
const draw = (m, log) => { run(m, 1, T, 0, log); run(m, 30, 0, 0, log); };
const fling = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | btn, 0, log); };
const bind = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | LEFT, 0, log); run(m, 1, LEFT | btn, 0, log); };
const doorsAt = (m, a, b) => { setVar(m, 0, DA, a); setVar(m, 0, DB, b); setVar(m, 0, ALIFE, pr.doorLife); setVar(m, 0, BLIFE, pr.doorLife); setVar(m, 0, DOORS, 2); };

// 1. drawing doors
{
  const m = setup([-300, 200]);
  const log = []; run(m, 1, T, 0, log);
  const su = F.json.moves.find((x) => x.id === 'T').startup;
  let at = -1;
  for (let i = 2; i <= 30; i++) { const l = []; run(m, 1, 0, 0, l); log.push(...l); if (at < 0 && traitEvents(l, 0, 1).length) at = i; }
  check(tvar(m, 0, DOORS) === 1 && tvar(m, 0, DA) === -300 && at === su + 1, 'T: the first door opens at her own spot on the first active frame', `doors ${tvar(m, 0, DOORS)} at ${tvar(m, 0, DA)} frame ${at}`);
  draw(m, log);
  check(tvar(m, 0, DOORS) === 2 && tvar(m, 0, DB) === -300 + pr.secondDoorAhead, `T: the second opens ${pr.secondDoorAhead} cm ahead of her`, `${tvar(m, 0, DB)}`);
  const l3 = []; run(m, 1, T, 0, l3); run(m, 20, 0, 0, l3);
  check(moveIdOf(m, 0) === '' && traitEvents(l3, 0, 1).length === 0 && tvar(m, 0, DOORS) === 2, 'T: two doors at most');
  // fading
  const n = setup([-300, 200]); draw(n, []);
  const fl = []; run(n, pr.doorLife - 22, 0, 0, fl);
  const still = tvar(n, 0, DOORS) === 1;
  run(n, 10, 0, 0, fl);
  check(still && tvar(n, 0, DOORS) === 0 && traitEvents(fl, 0, 2).length === 1, `a door fades after ${pr.doorLife} frames`);
  // the older door (A) fades first and B moves into A
  const b2 = setup([-300, 200]); draw(b2, []); draw(b2, []);
  const bx = tvar(b2, 0, DB);
  run(b2, pr.doorLife - 50, 0, 0);
  check(tvar(b2, 0, DOORS) === 1 && tvar(b2, 0, DA) === bx && tvar(b2, 0, BLIFE) === 0 && tvar(b2, 0, ALIFE) > 0,
    'the older door fades first; the other becomes doorA (doors 1)', `doors ${tvar(b2, 0, DOORS)} A ${tvar(b2, 0, DA)} (B was ${bx})`);
  run(b2, 1, T, 0); run(b2, 11, 0, 0);    // its first active frame (A has about 19 frames left then)
  check(tvar(b2, 0, DOORS) === 2 && tvar(b2, 0, DA) === bx && tvar(b2, 0, BLIFE) > tvar(b2, 0, ALIFE), 'a new door then opens as doorB');
  // near the wall: kept 20 cm inside
  const w = setup([400, 550]);
  const hw = w.S[G_HALFW] / 100;
  draw(w, []); draw(w, []);
  check(tvar(w, 0, DB) === hw - 20, 'a door ahead past the wall opens 20 cm inside it', `${tvar(w, 0, DB)} of ${hw}`);
}

// 2. shots pass through: 214L (40 frames at 5 cm) reaches ~240 cm; through doors at +60 and +300 it reaches them at 450
{
  const base = setup([-250, 200]);
  const bl = []; bind(base, L, bl); run(base, 60, 0, 0, bl);
  const missed = eventsOf(bl, HIT, 0).length === 0;
  const m = setup([-250, 200]); doorsAt(m, -190, 50);
  const log = []; bind(m, L, log); run(m, 60, 0, 0, log);
  const pass = traitEvents(log, 0, 3);
  check(missed && pass.length === 1 && pass[0][5] === 0 && pass[0][6] === 1 && pass[0][7] === 50 && eventsOf(log, HIT, 0).length === 1,
    '214L into one door comes out of the other, still flying, and hits', JSON.stringify({ missed, pass: pass.length, hits: eventsOf(log, HIT, 0).length }));
  // the way back is not taken: doors swapped (in at B, out of A behind her)... only once each
  const r = setup([-250, 200]); doorsAt(r, 50, -190);
  const rl = []; bind(r, L, rl); run(r, 60, 0, 0, rl);
  check(traitEvents(rl, 0, 3).length === 1, 'each shot passes once (it does not go back in)');
  // one door: nothing passes
  const one = setup([-250, 200]); doorsAt(one, -190, 50); setVar(one, 0, BLIFE, 0); setVar(one, 0, DOORS, 1);
  const ol = []; bind(one, L, ol); run(one, 60, 0, 0, ol);
  check(traitEvents(ol, 0, 3).length === 0 && eventsOf(ol, HIT, 0).length === 0, 'with one door nothing passes');
  // her shard 236L passes too
  const s = setup([-250, 200]); doorsAt(s, -190, 50);
  const sl = []; fling(s, L, sl); run(s, 30, 0, 0, sl);
  check(traitEvents(sl, 0, 3).length === 1, '236L shards pass through');
  // opponent shots are not affected: Meridian's 236L flies through her doors
  const o = setup([-250, 200]); doorsAt(o, 100, -100);
  const lo = []; run(o, 1, 0, DOWN, lo); run(o, 1, 0, DOWN | LEFT, lo); run(o, 1, 0, LEFT | L, lo); run(o, 40, 0, 0, lo);
  check(eventsOf(lo, PROJECTILE_SPAWN, 1).length > 0 && traitEvents(lo, 0, 3).length === 0, 'opponent shots are not affected');
}

// 3. Through here
{
  const m = setup([-300, 200]); draw(m, []); draw(m, []);
  const log = []; run(m, 1, DOWN, 0, log); run(m, 1, DOWN | T, 0, log); run(m, 20, 0, 0, log);
  const st = traitEvents(log, 0, 4);
  check(st.length === 1 && pv(m, 0, P_X) === (-300 + pr.secondDoorAhead) * 100 && pv(m, 0, P_FACING) === 1 && tvar(m, 0, DOORS) === 2,
    '2T: in at the nearer door, out of the other; the doors stay', `${pv(m, 0, P_X) / 100}`);
  // with one door: out of it, wherever she is; turns to face them
  const n = setup([-300, 200]); doorsAt(n, 300, 0); setVar(n, 0, ALIFE, 0); setVar(n, 0, DOORS, 1);
  const nl = []; run(n, 1, DOWN, 0, nl); run(n, 1, DOWN | T, 0, nl); run(n, 20, 0, 0, nl);
  check(pv(n, 0, P_X) === 0 && traitEvents(nl, 0, 4).length === 1, '2T with one door: out of that one');
  const f = setup([-300, 0]); doorsAt(f, 250, 0); setVar(f, 0, BLIFE, 0); setVar(f, 0, DOORS, 1);
  run(f, 1, DOWN); run(f, 1, DOWN | T); run(f, 20, 0, 0);
  check(pv(f, 0, P_X) > pv(f, 1, P_X) && pv(f, 0, P_FACING) === -1, '2T: she comes out facing the opponent');
  const z = setup([-300, 200]); const zl = []; run(z, 1, DOWN, 0, zl); run(z, 1, DOWN | T, 0, zl); run(z, 10, 0, 0, zl);
  check(traitEvents(zl, 0, 4).length === 0 && pv(z, 0, P_X) === -30000, '2T needs a door');
  // invulnerable inside (data invuln 1-12): a Meridian 5H in the middle of it whiffs
  const id = (F.json.moves.find((x) => x.id === '2T').invuln[0] || [0, 0]);
  check(id[0] === 1 && id[1] >= 6, '2T is invulnerable while she is inside (data)', JSON.stringify(id));
}

// 4. Every door at once: the seventh hit uses trait.hits.lastDoor (a hard knockdown)
{
  if (!tr.hits || !tr.hits.lastDoor) skip('236236H last hit', 'no trait.hits.lastDoor in tangent.json');
  else {
    const m = setup([-100, 50]); setOption(m, 'infiniteMeter', 1);
    const log = [];
    run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT, 0, log);
    run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | H, 0, log);
    run(m, 240, 0, 0, log);
    const hits = eventsOf(log, HIT, 0).length, last = traitEvents(log, 0, 5);
    check(hits === 7 && last.length === 1 && eventsOf(log, KNOCKDOWN, 1).length >= 1,
      '236236H: all seven hits land and the last knocks down (lastDoor)', `hits ${hits}, last ${last.length}`);
  }
}
done();
