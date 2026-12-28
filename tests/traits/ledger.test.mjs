// Ledger's trait "The vault door" does what data/fighters/ledger.json (trait block, rules._note) says. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, H, T, DOWN, LEFT, RIGHT, P_X, P_HEALTH, P_STATE, pOff,
} from './_lib.mjs';
import { ST_BLOCK, ST_KNOCKDOWN, P_BLOCKSTUN, P_HITSTOP, eOff, E_HITS, E_HITMAX, E_ACTIVE } from '../../src/sim/layout.js';
import { PROJECTILE_SPAWN } from '../../src/sim/events.js';

const { check, done } = makeChecker();
const SHIELD = 0, CREDIT = 1, OUT_T = 2, DOOR = 3, DX = 5, DY = 6;
const F = fighter('ledger');
const tr = F.json.trait, pr = tr.params;
function setup(layout) { const m = match('ledger'); resetPositions(m, layout); return m; }
const fling = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | btn, 0, log); };
const resetOpp = (m, xcm) => { m.S[pOff(1) + P_X] = xcm * 100; };
const until = (m, n, pred, log) => { for (let i = 0; i < n; i++) { const l = []; run(m, 1, 0, 0, l); if (log) log.push(...l); if (pred(l)) return i + 1; } return -1; };

// 1. throw, return, catch
{
  const m = setup([-300, 250]); setOption(m, 'dummy', 0);
  const log = []; fling(m, L, log); run(m, 15, 0, 0, log);
  check(tvar(m, 0, SHIELD) === 0 && tvar(m, 0, DOOR) === 1 && traitEvents(log, 0, 1).length === 1, '236L: the door goes out (shield 0)');
  const l2 = []; fling(m, L, l2); run(m, 5, 0, 0, l2);
  check(eventsOf(l2, PROJECTILE_SPAWN, 0).length === 0, 'while it is out, the door moves are gone');
  const turn = until(m, 80, (l) => traitEvents(l, 0, 2).length > 0, log);
  check(turn > 0 && traitEvents(log, 0, 2)[0][4] === 2, 'at the end of its course it turns home');
  const back = until(m, 120, (l) => traitEvents(l, 0, 3).length > 0, log);
  check(back > 0 && tvar(m, 0, SHIELD) === 1 && tvar(m, 0, DOOR) === 0, `it flies home at ${pr.returnSpeed} cm a frame and is caught`, `${back} frames home`);
}
// 2. a second hit on the way home: the 236L misses them at 370 cm; as it turns they step in behind it
{
  const m = setup([-250, 120]); setOption(m, 'dummy', 0);
  const log = []; fling(m, L, log); until(m, 60, (l) => traitEvents(l, 0, 2).length > 0, log);
  const miss = eventsOf(log, HIT, 0).length === 0;
  resetOpp(m, tvar(m, 0, DX) / 100 - 60);
  until(m, 40, (l) => traitEvents(l, 0, 3).length > 0, log);
  const ret = traitEvents(log, 0, 4);
  check(miss && ret.length === 1 && ret[0][4] === 1 && ret[0][5] === 1 && eventsOf(log, HIT, 0).length === 1, 'the door can hit on the way home (returnHit, once)', `miss ${miss} return hits ${ret.length}`);
}
// 3. out too long
{
  const m = setup([-300, 250]); setOption(m, 'dummy', 0);
  const log = []; fling(m, L, log); run(m, 15, 0, 0, log);
  setVar(m, 0, OUT_T, pr.maxOut - 1); run(m, 2, 0, 0, log);
  check(traitEvents(log, 0, 2).length === 1 && tvar(m, 0, DOOR) === 2, `after ${pr.maxOut} frames out it comes home on its own`);
}
// 4. knocked down on the way home: put the homing door in the path of Meridian's 236L (strength 3)
{
  const m = setup([-300, 150]); setOption(m, 'dummy', 0);
  const log = []; fling(m, L, log); until(m, 80, (l) => traitEvents(l, 0, 2).length > 0, log);
  const dl = []; run(m, 1, 0, DOWN, dl); run(m, 1, 0, DOWN | LEFT, dl); run(m, 1, 0, LEFT | L, dl);
  until(m, 30, (l) => eventsOf(l, PROJECTILE_SPAWN, 1).length > 0, dl);
  const shot = eventsOf(dl, PROJECTILE_SPAWN, 1)[0];
  if (shot) { setVar(m, 0, DX, (shot[6] - 30) * 100); setVar(m, 0, DY, shot[7] * 100); setVar(m, 0, 3, 2); }
  until(m, 4, (l) => traitEvents(l, 0, 2).length > 0, dl);
  const dropped = traitEvents(dl, 0, 2).find((e) => e[4] === 3);
  check(shot && dropped && tvar(m, 0, DY) === 0, 'a strength 3+ shot on the way home drops it to the floor', JSON.stringify(traitEvents(dl, 0, 2).map((e) => e[4])));
  const h0 = pv(m, 1, P_HEALTH), hl = []; until(m, 120, (l) => traitEvents(l, 0, 3).length > 0, hl);
  check(tvar(m, 0, SHIELD) === 1 && traitEvents(hl, 0, 4).length === 0, 'it slides home along the floor, no hit', `${h0 - pv(m, 1, P_HEALTH)}`);
}
// 5. call it home: the 236L misses at 370 cm; while it is still out they step in between, and 2T calls it home
{
  const m = setup([-250, 120]); setOption(m, 'dummy', 0);
  const log = []; fling(m, L, log); run(m, 33, 0, 0, log);           // 236L's recovery is over; the door is out
  const out = tvar(m, 0, DOOR) !== 0;
  resetOpp(m, tvar(m, 0, DX) / 100 - 70);
  run(m, 1, DOWN, 0, log); run(m, 1, DOWN | T, 0, log); run(m, 40, 0, 0, log);
  const called = traitEvents(log, 0, 2).find((e) => e[4] === 4), rec = traitEvents(log, 0, 4).find((e) => e[5] === 2);
  check(out && called && rec && rec[4] === 1, 'Call it home: straight back, hitting them from behind (recallHit)', JSON.stringify({ out, called: !!called, rec: !!rec }));
  check(tvar(m, 0, SHIELD) === 1, 'Call it home: caught');
  const n = setup([-250, 50]); const nl = []; run(n, 1, DOWN); run(n, 1, DOWN | T, 0, nl); run(n, 10, 0, 0, nl);
  check(traitEvents(nl, 0, 2).length === 0, 'Call it home needs the door out');
}
// 6. credit, Settle up, guard cancel
{
  const m = setup('close'); setOption(m, 'dummyGuard', 'all');
  // Ledger as the dummy is p0 here only for blocking: Meridian (p1) attacks and he holds back
  const log = []; run(m, 1, 0, 1, log); run(m, 20, 1 << 9, 0, log);
  check(tvar(m, 0, CREDIT) === pr.creditPerBlock, `a blocked hit banks ${pr.creditPerBlock} credit`, `credit ${tvar(m, 0, CREDIT)}`);
  const s = setup([-100, -20]); setVar(s, 0, CREDIT, 1);
  const x0 = pv(s, 1, P_X), h0 = pv(s, 1, P_HEALTH), sl = []; run(s, 1, T, 0, sl); run(s, 30, 0, 0, sl);
  check(moveIdOf(s, 0) === '' && pv(s, 1, P_X) - x0 >= 11000 - 100 && pv(s, 1, P_HEALTH) === h0 && tvar(s, 0, CREDIT) === 0,
    'Settle up: spends 1 credit, shoves them 110 cm, no damage', `${(pv(s, 1, P_X) - x0) / 100} cm`);
  const g = setup('close'); setVar(g, 0, CREDIT, 1);
  const gl = []; run(g, 1, LEFT, H, gl);
  for (let i = 0; i < 20 && pv(g, 0, P_STATE) !== ST_BLOCK; i++) run(g, 1, LEFT, 0, gl);
  const inStun = pv(g, 0, P_STATE) === ST_BLOCK;
  // pressed during the block's hit stop, it comes out on the first frame after it, still in blockstun
  const stunLeft = pv(g, 0, P_BLOCKSTUN) + pv(g, 0, P_HITSTOP);
  run(g, 1, LEFT | T, 0, gl);
  let n = 0; while (moveIdOf(g, 0) !== 'T' && n < 30) { run(g, 1, LEFT, 0, gl); n++; }
  check(inStun && traitEvents(gl, 0, 6).length === 1 && moveIdOf(g, 0) === 'T' && n < stunLeft && tvar(g, 0, CREDIT) === pr.creditPerBlock,   // 1 + the block's credit - 1 spent
    'guard cancel: T in blockstun starts Settle up on the next free frame', `in stun ${inStun}, after ${n} frames of ${stunLeft}`);
}
// 7. the super recalls the door first
{
  const m = setup([-300, 250]); setOption(m, 'infiniteMeter', 1);
  const log = []; fling(m, L, log); run(m, 35, 0, 0, log);
  const away = tvar(m, 0, DOOR) !== 0;
  run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | H, 0, log);
  const sup = moveIdOf(m, 0) === '236236H';
  check(away && sup && traitEvents(log, 0, 3).length === 1, '236236H: an out door is recalled first', JSON.stringify({ away, sup }));
}
// 8. the super's last hit is paidLast (a hard knockdown); the earlier ones are its own hit record
{
  const m = setup([-100, 50]); setOption(m, 'infiniteMeter', 1); setOption(m, 'dummy', 0);
  const log = [];
  run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | H, 0, log);
  const early = []; let ent = -1;
  for (let i = 0; i < 80 && ent < 0; i++) { const l = []; run(m, 1, 0, 0, l); early.push(...l); const sp = eventsOf(l, PROJECTILE_SPAWN, 0); if (sp.length) ent = sp[0][3]; }
  // its first hits: the projectile's own record, no knockdown
  const firstHit = until(m, 40, (l) => eventsOf(l, HIT, 0).length > 0, early);
  const first = eventsOf(early, HIT, 0)[0];
  let downEarly = false; for (let i = 0; i < 12; i++) { run(m, 1); if (pv(m, 1, P_STATE) === ST_KNOCKDOWN) downEarly = true; }
  check(firstHit > 0 && first && traitEvents(early, 0, 7).length === 0 && !downEarly, "236236H: its early hits use the projectile's own hit (no knockdown)");
  // jump it to its last hit: the next one is paidLast
  const m2 = setup([-100, 50]); setOption(m2, 'infiniteMeter', 1); setOption(m2, 'dummy', 0);
  const l2 = [];
  run(m2, 1, DOWN, 0, l2); run(m2, 1, DOWN | RIGHT, 0, l2); run(m2, 1, RIGHT, 0, l2); run(m2, 1, DOWN, 0, l2); run(m2, 1, DOWN | RIGHT, 0, l2); run(m2, 1, RIGHT | H, 0, l2);
  let e2 = -1;
  for (let i = 0; i < 80 && e2 < 0; i++) { const l = []; run(m2, 1, 0, 0, l); const sp = eventsOf(l, PROJECTILE_SPAWN, 0); if (sp.length) e2 = sp[0][3]; }
  const eo = eOff(e2); m2.S[eo + E_HITS] = m2.S[eo + E_HITMAX] - 1;
  const after = []; until(m2, 40, (l) => eventsOf(l, HIT, 0).length > 0, after);
  let down = false; for (let i = 0; i < 90 && !down; i++) { run(m2, 1); if (pv(m2, 1, P_STATE) === ST_KNOCKDOWN) down = true; }
  const t7 = traitEvents(after, 0, 7), hit = eventsOf(after, HIT, 0)[0];
  check(e2 >= 0 && t7.length === 1 && t7[0][4] === 1 && hit && hit[3] === tr.hits.paidLast.damage && down && !m2.S[eo + E_ACTIVE],
    '236236H: its last hit is trait.hits.paidLast, a hard knockdown', JSON.stringify({ t7: t7.length, dmg: hit && hit[3], down }));
}
// 9. real play: the super lands all its hits at range, the last one (paidLast) knocking down
for (const lay of [[-100, 50], [-200, 60], [-250, 150]]) {   // midscreen: at the grey box's wall the super breaks it
  const m = setup(lay); setOption(m, 'infiniteMeter', 1); setOption(m, 'dummy', 0);
  const f = m.S[pOff(0) + P_X] < m.S[pOff(1) + P_X] ? RIGHT : LEFT;
  const log = [];
  run(m, 1, DOWN, 0, log); run(m, 1, DOWN | f, 0, log); run(m, 1, f, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | f, 0, log); run(m, 1, f | H, 0, log);
  let down = false;
  for (let i = 0; i < 240; i++) { run(m, 1, 0, 0, log); if (pv(m, 1, P_STATE) === ST_KNOCKDOWN) down = true; }
  const sup = F.json.moves.find((x) => x.id === '236236H').projectile;
  const hits = eventsOf(log, HIT, 0).filter((e) => e[4] === 4).length;   // strength 4: the super's (not the door's return)
  check(hits === sup.hitsMax && traitEvents(log, 0, 7).length === 1 && down, `236236H in real play from ${lay[1] - lay[0]} cm: all ${sup.hitsMax} hits, the last knocks down`, `hits ${hits}, last ${traitEvents(log, 0, 7).length}, down ${down}`);
}
{
  // pinned at the wall: all its hits land (the last breaks the grey box's wall, so no knockdown check here)
  const m = setup([300, 560]); setOption(m, 'infiniteMeter', 1); setOption(m, 'dummy', 0);
  const log = [];
  run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT, 0, log); run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | H, 0, log);
  run(m, 200, 0, 0, log);
  const n = eventsOf(log, HIT, 0).filter((e) => e[4] === 4).length, want = F.json.moves.find((x) => x.id === '236236H').projectile.hitsMax;
  check(n === want && traitEvents(log, 0, 7).length === 1, `236236H with them pinned at the wall: all ${want} hits`, `${n}`);
}
// 10. hit out of a throw in its startup: the door stays in his hand
{
  const m = setup('close'); setOption(m, 'dummy', 0);
  const log = []; run(m, 1, 0, H, log); run(m, 4, 0, 0, log); fling(m, L, log); run(m, 40, 0, 0, log);
  check(eventsOf(log, HIT, 1).length > 0 && eventsOf(log, PROJECTILE_SPAWN, 0).length === 0 && tvar(m, 0, SHIELD) === 1 && traitEvents(log, 0, 8).length === 1,
    'hit in the throw\'s startup: the door is still his (shield 1)');
}
done();
