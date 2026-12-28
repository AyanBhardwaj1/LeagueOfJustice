// Understory's trait "Spore beds" does what data/fighters/understory.json and docs/combat/traits.md say. Owner: traits.
import {
  match, run, press, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, T, DOWN, UP, RIGHT, P_X, P_Y, P_HEALTH, P_FACING,
} from './_lib.mjs';

const { check, done } = makeChecker();
const SEEDS = 0, BEDS = 1, CHARM_T = 3, AX = 5, ALIFE = 6, AARM = 7, BXV = 8, UNDER = 15;
const F = fighter('understory');
const tr = F.json.trait, pr = tr.params, ru = tr.rules, burst = tr.hits.burst;
const mvOf = (id) => F.json.moves.find((x) => x.id === id);
const frame = (m) => m.S[0];

function bed(m, k, xcm, arm = 0, life = pr.bedLife) {
  setVar(m, 0, AX + 3 * k, xcm * 100); setVar(m, 0, ALIFE + 3 * k, life); setVar(m, 0, AARM + 3 * k, arm);
}
function setup(x1, x2) { const m = match('understory'); resetPositions(m, [x1, x2]); return m; }

// 1. seeds
{
  const m = setup(-200, 200);
  check(tvar(m, 0, SEEDS) === tr.start.seeds, `seeds start at ${tr.start.seeds}`);
  run(m, pr.seedEvery - 1);
  const before = tvar(m, 0, SEEDS); run(m, 1);
  check(before === tr.start.seeds && tvar(m, 0, SEEDS) === tr.start.seeds + 1, `a seed comes back every ${pr.seedEvery} frames`);
  run(m, pr.seedEvery * 3);
  check(tvar(m, 0, SEEDS) === tr.max.seeds, `seeds top out at ${tr.max.seeds}`);
}
// 2. sowing
{
  const m = setup(-200, 200);
  run(m, 1, DOWN); const f0 = frame(m) + 1; const log = []; run(m, 1, DOWN | T, 0, log); run(m, 40, DOWN, 0, log);
  const sown = traitEvents(log, 0, 1)[0];
  check(sown && sown[1] - f0 + 1 === mvOf('T').startup + 1, `Sow: the bed takes root on frame ${mvOf('T').startup + 1}`, sown ? `${sown[1] - f0 + 1}` : 'none');
  check(sown && tvar(m, 0, AX) === (-200 + ru.sowAhead) * 100 && tvar(m, 0, BEDS) === 1 && tvar(m, 0, SEEDS) === tr.start.seeds - 1,
    `Sow: ${ru.sowAhead} cm ahead, spends a seed`);
  const armed = []; run(m, pr.armFrames, 0, 0, armed);
  const ev = traitEvents(armed, 0, 2)[0];
  check(sown && ev && ev[1] - sown[1] === pr.armFrames, `a bed arms after ${pr.armFrames} frames`, ev && sown ? `${ev[1] - sown[1]}` : 'none');
  const gone = []; run(m, pr.bedLife, 0, 0, gone);
  const g = traitEvents(gone, 0, 3)[0];
  check(sown && g && g[5] === 0 && g[1] - sown[1] === pr.bedLife && tvar(m, 0, BEDS) === 0, `a bed lasts ${pr.bedLife} frames`, g && sown ? `${g[1] - sown[1]}` : 'none');
  const none = setup(-200, 200); setVar(none, 0, SEEDS, 0);
  const nl = []; run(none, 1, DOWN); run(none, 1, DOWN | T, 0, nl); run(none, 30, DOWN, 0, nl);
  check(traitEvents(nl, 0, 1).length === 0, 'Sow needs a seed');
  const cap = setup(-200, 200); bed(cap, 0, -300, 0, 500); bed(cap, 1, -250, 0, 300); bed(cap, 2, -220, 0, 700);
  const cl = []; run(cap, 1, T, 0, cl); run(cap, 30, 0, 0, cl);   // plain T: down + T with a bed out is Walk the roots
  const rep = traitEvents(cl, 0, 3).find((e) => e[5] === 3);
  check(rep && rep[4] === 1 && tvar(cap, 0, BEDS) === ru.maxBeds && tvar(cap, 0, BXV) === (-200 + ru.sowAhead) * 100,
    `at most ${ru.maxBeds} beds: a fourth replaces the oldest`);
}
// 3. burst
{
  const m = setup(-200, 100); bed(m, 0, 100);
  const h0 = pv(m, 1, P_HEALTH), log = []; run(m, 1, 0, 0, log);
  const b = traitEvents(log, 0, 4)[0];
  check(b && b[5] === 1 && h0 - pv(m, 1, P_HEALTH) === burst.damage, `burst: ${burst.damage} to a grounded opponent over an armed bed`, `${h0 - pv(m, 1, P_HEALTH)}`);
  check(b && traitEvents(log, 0, 3).some((e) => e[5] === 1) && tvar(m, 0, BEDS) === 0, 'burst: the bed is used up');
  let rose = false; for (let i = 0; i < 20; i++) { run(m, 1, 0, 0, log); if (pv(m, 1, P_Y) > 0) rose = true; }
  check(rose && eventsOf(log, HIT, 0).length === 1, 'burst: one hit, and it launches');
  const un = setup(-200, 100); bed(un, 0, 100, 30);
  const ul = []; run(un, 20, 0, 0, ul);
  check(traitEvents(ul, 0, 4).length === 0 && tvar(un, 0, BEDS) === 1, 'burst: an unarmed bed waits');
  const blk = setup(-200, 100); setOption(blk, 'dummyGuard', 'all'); bed(blk, 0, 100);
  const bl = []; run(blk, 2, 0, 0, bl);
  const bb = traitEvents(bl, 0, 4)[0];
  check(bb && bb[5] === 2 && eventsOf(bl, BLOCK, 0).length === 1 && tvar(blk, 0, BEDS) === 0, 'burst: blocking low blocks it (and uses it up)');
  const air = setup(-200, 100);
  run(air, 1, 0, UP); for (let i = 0; i < 10 && pv(air, 1, P_Y) === 0; i++) run(air, 1);
  bed(air, 0, pv(air, 1, P_X) / 100);
  const al = []; let burstInAir = false;
  // the burst launches, so look at their height on the frame before it
  for (let i = 0; i < 80; i++) {
    const y = pv(air, 1, P_Y), l = []; run(air, 1, 0, 0, l); al.push(...l);
    if (traitEvents(l, 0, 4).length && y > 3000) burstInAir = true;
  }
  check(!burstInAir && traitEvents(al, 0, 4).length === 1, 'burst: an airborne opponent passes over (it bursts once they land on it)');
}
// 4. walk the roots
{
  const walk = (beds, x2 = 200) => {
    const m = setup(-200, x2); beds.forEach((x, k) => bed(m, k, x, 30));
    run(m, 1, DOWN); const f0 = frame(m) + 1, log = []; run(m, 1, DOWN | T, 0, log);
    let n = 1;
    while (moveIdOf(m, 0) === '2T' && n < 80) { run(m, 1, DOWN, 0, log); n++; }
    return { m, log, f0, n };
  };
  const st = mvOf('2T').startup, ac = mvOf('2T').active;
  const a = walk([-100, 150]);
  const sink = traitEvents(a.log, 0, 5)[0], rise = traitEvents(a.log, 0, 6)[0];
  check(sink && sink[1] - a.f0 + 1 === st + 1, `Walk the roots: sinks on frame ${st + 1}`, sink ? `${sink[1] - a.f0 + 1}` : 'none');
  check(rise && rise[1] - a.f0 + 1 === st + ac + 1 && rise[4] === 1, 'Walk the roots: rises at the bed nearest the opponent', rise ? `slot ${rise[4]} frame ${rise[1] - a.f0 + 1}` : 'none');
  check(rise && pv(a.m, 0, P_X) <= 15000 && pv(a.m, 0, P_X) > 10000 && pv(a.m, 0, P_FACING) === 1 && tvar(a.m, 0, BEDS) === 1, 'Walk the roots: that bed is used up, she faces them', `x ${pv(a.m, 0, P_X)}`);
  // n counts the move's frames plus the first frame after it
  check(a.n === st + ac + ru.emergeRecovery + 1, `Walk the roots: ${ru.emergeRecovery} frames of recovery`, `${a.n - 1} frames in all`);
  const b = walk([300], 100);
  check(pv(b.m, 0, P_FACING) === -1 && pv(b.m, 0, P_X) > pv(b.m, 1, P_X), 'Walk the roots: rising past them she turns round', `x ${pv(b.m, 0, P_X)} vs ${pv(b.m, 1, P_X)}`);
  const none = setup(-200, 200); const nl = [];
  run(none, 1, DOWN); run(none, 1, DOWN | T, 0, nl); run(none, 10, DOWN, 0, nl);
  check(traitEvents(nl, 0, 5).length === 0, 'Walk the roots needs a bed');
  const hit = setup(-200, -120); bed(hit, 0, 150, 30); setOption(hit, 'dummy', 0);
  run(hit, 1, DOWN); run(hit, 1, DOWN | T);
  run(hit, st + 1, DOWN); const h0 = pv(hit, 0, P_HEALTH), under = tvar(hit, 0, UNDER); const hl = []; press(hit, DOWN, 1, 8, hl, L);
  check(under === 1 && pv(hit, 0, P_HEALTH) === h0 && eventsOf(hl, HIT, 1).length === 0, 'Walk the roots: nothing touches her under the moss');
}
// 5. charm
{
  // Charm pollen is a slow cloud (1.5 cm a frame): stand close
  const m = setup(-150, 0); setOption(m, 'dummy', 0);
  const log = []; run(m, 1, DOWN); run(m, 1, DOWN | RIGHT); run(m, 1, RIGHT | L, 0, log); run(m, 60, 0, 0, log);
  const ch = traitEvents(log, 0, 7)[0];
  check(eventsOf(log, HIT, 0).length >= 1 && ch && ch[4] === ru.charm.frames, `charm: Charm pollen that hits charms them for ${ru.charm.frames} frames`);
  const b = setup(-150, 0); setOption(b, 'dummyGuard', 'all');
  const bl = []; run(b, 1, DOWN); run(b, 1, DOWN | RIGHT); run(b, 1, RIGHT | L, 0, bl); run(b, 60, 0, 0, bl);
  check(eventsOf(bl, BLOCK, 0).length >= 1 && traitEvents(bl, 0, 7).length === 0, 'charm: not on block');
  const walkBy = (charmed) => {
    const w = setup(-200, 100); if (charmed) setVar(w, 0, CHARM_T, ru.charm.frames);
    const x0 = pv(w, 1, P_X); run(w, 20, 0, RIGHT); return pv(w, 1, P_X) - x0;
  };
  const plain = walkBy(false), swapped = walkBy(true);
  check(plain > 0 && swapped < 0, 'charm: their left and right are swapped', `${plain} vs ${swapped}`);
  const e = setup(-200, 100); setVar(e, 0, CHARM_T, 10); const el = []; run(e, 12, 0, 0, el);
  check(tvar(e, 0, CHARM_T) === 0 && traitEvents(el, 0, 8).length === 1, 'charm: wears off');
  const self = setup(-200, 100); setVar(self, 0, CHARM_T, 30); const x0 = pv(self, 0, P_X); run(self, 20, RIGHT);
  check(pv(self, 0, P_X) > x0, 'charm: her own input is untouched');
}
done();
