// Carillon's (id glasswing) trait "Bell-rope" does what data/fighters/glasswing.json (trait block, rules._note) says.
// Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, T, UP, DOWN, LEFT, RIGHT, P_X,
} from './_lib.mjs';
import { P_Y, P_VX, P_VY, P_AIR, P_HELPLESS, P_GRAV, G_HALFW, pOff } from '../../src/sim/layout.js';
import { PROJECTILE_SPAWN } from '../../src/sim/events.js';

const { check, done } = makeChecker();
const ZIP = 0, PITCH = 1, CLING_T = 2, CLING = 3, SLOW_T = 4;
const F = fighter('glasswing');
const tr = F.json.trait, pr = tr.params;
function setup(layout) { const m = match('glasswing'); resetPositions(m, layout); setOption(m, 'dummy', 0); return m; }
const pitch = (m, log, p1 = 0) => { run(m, 1, DOWN | T, p1, log); };
const halfOf = (m) => { const P = m.F[0].push; return (P[2] - P[0]) >> 1; };

// 1. j.T once per jump; landing and wall jumps clear it
{
  const m = setup([-100, 100]);
  const log = []; run(m, 1, UP, 0, log); run(m, 8, 0, 0, log);
  run(m, 1, T, 0, log); const z1 = moveIdOf(m, 0);
  run(m, 24, 0, 0, log);
  // helpless after j.T: give the air actions back by hand, so only zipUsed keeps the second one out
  m.S[pOff(0) + P_HELPLESS] = 0;
  const air = pv(m, 0, P_AIR);
  run(m, 1, T, 0, log); const z2 = moveIdOf(m, 0);
  check(z1 === 'j.T' && tvar(m, 0, ZIP) === 1 && traitEvents(log, 0, 1).length === 1, 'j.T Zip up: zipUsed 1');
  check(air && z2 !== 'j.T', 'once per jump: a second j.T in the same jump does not come out', `${air} ${z2}`);
  run(m, 90, 0, 0);
  check(!pv(m, 0, P_AIR) && tvar(m, 0, ZIP) === 0, 'landing clears zipUsed');
  run(m, 1, UP); run(m, 8, 0, 0); run(m, 1, T);
  check(moveIdOf(m, 0) === 'j.T', 'the next jump zips again');
}
// 2. 2T Pitch line: the cooldown, and the slow on a hit
{
  const m = setup([-150, 150]);
  const log = []; pitch(m, log); run(m, 20, 0, 0, log);
  const thrown = traitEvents(log, 0, 2);
  check(thrown.length === 1 && thrown[0][4] === pr.pitchCooldown && eventsOf(log, PROJECTILE_SPAWN, 0)[0][1] === thrown[0][1], `the line thrown: pitchCd ${pr.pitchCooldown}`);
  // the cooldown: 1 a frame; the next line can come out on the 180th frame after the throw
  const c = setup([-150, 150]); const cl = []; pitch(c, cl);
  let sp = -1, ready = -1, f = 0, refused = '';
  for (; f < 400 && ready < 0; f++) {
    const l = []; run(c, 1, f === 60 ? DOWN | T : 0, 0, l); cl.push(...l);
    if (f === 60) refused = moveIdOf(c, 0);
    if (sp < 0 && eventsOf(l, PROJECTILE_SPAWN, 0).length) sp = l[0][1];
    if (traitEvents(l, 0, 8).length) ready = l[0][1];
  }
  run(c, 1, DOWN | T, 0);
  check(sp > 0 && ready - sp === pr.pitchCooldown - 1 && moveIdOf(c, 0) === '2T', `pitchCd counts down 1 a frame: the next line ${pr.pitchCooldown} frames after the last`, `${ready - sp}`);
  check(refused !== '2T', 'no second line while pitchCd > 0', refused);
  // the slow: walk, dash and jump at 70% for 120 frames
  const walk = (s) => { run(s, 2, 0, LEFT); return Math.abs(pv(s, 1, P_VX)); };
  const n = setup([-150, 150]); const w0 = walk(n);
  const s = setup([-150, 150]); const sl = []; pitch(s, sl); run(s, 40, 0, 0, sl);
  const hit = eventsOf(sl, HIT, 0)[0];
  check(hit && traitEvents(sl, 0, 3).length === 1 && tvar(s, 0, SLOW_T) > 0, 'a 2T hit slows them', `slowT ${tvar(s, 0, SLOW_T)}`);
  run(s, 30, 0, 0);
  const w1 = walk(s);
  check(w1 === ((w0 * pr.slowPercent) / 100 | 0), `slowed walk at ${pr.slowPercent}%`, `${w0} -> ${w1}`);
  const jx = (q) => { run(q, 1, 0, UP | LEFT); run(q, 6, 0, 0); return Math.abs(pv(q, 1, P_VX)); };
  const nj = setup([-150, 150]); const j0 = jx(nj);
  const sj = setup([-150, 150]); pitch(sj, []); run(sj, 70, 0, 0); const j1 = jx(sj);
  check(j1 === ((j0 * pr.slowPercent) / 100 | 0), `slowed jump at ${pr.slowPercent}% (horizontal)`, `${j0} -> ${j1}`);
  const left = tvar(s, 0, SLOW_T);
  const el = []; run(s, left, 0, 0, el); run(s, 20, 0, 0);
  const w2 = walk(s);
  check(traitEvents(el, 0, 4).length === 1 && w2 === w0, `after ${pr.slowFrames} frames they walk at full speed`, `${w2}`);
  const sh = (eventsOf(sl, HIT, 0)[0] || [])[1], ev = (traitEvents(sl, 0, 3)[0] || [])[1];
  const lasted = traitEvents(el, 0, 4)[0] ? traitEvents(el, 0, 4)[0][1] - ev : -1;
  check(sh === ev && lasted === pr.slowFrames, `the slow lasts ${pr.slowFrames} frames`, `${lasted}`);
  // blocked: no slow
  const b = setup([-150, 150]); setOption(b, 'dummy', 1); setOption(b, 'dummyGuard', 'all');
  const bl = []; pitch(b, bl); run(b, 40, 0, 0, bl);
  check(eventsOf(bl, BLOCK, 0).length === 1 && tvar(b, 0, SLOW_T) === 0, 'a blocked line does not slow');
}
// 3. wall cling
{
  // straight up near the left wall, holding toward it: she sticks at the top of the jump
  const m = setup([-560, -300]);
  const log = []; run(m, 1, UP, 0, log);
  let start = -1, y0 = 0, x0 = 0;
  for (let i = 0; i < 60 && start < 0; i++) { const l = []; run(m, 1, LEFT, 0, l); log.push(...l); if (traitEvents(l, 0, 5).length) { start = i; y0 = pv(m, 0, P_Y); x0 = pv(m, 0, P_X); } }
  check(start > 0 && tvar(m, 0, CLING) === -1, 'in the air near a wall, holding toward it: she clings (cling -1, the left wall)', `${start}`);
  run(m, 10, LEFT, 0, log);
  const slid = y0 - pv(m, 0, P_Y);
  check(slid === 10 * 100 && pv(m, 0, P_X) <= x0, 'she slides down 1 cm a frame, drawn to the wall', `${slid} x ${x0} -> ${pv(m, 0, P_X)}`);
  // let go: she drops
  const g = []; run(m, 1, 0, 0, g);
  check(tvar(m, 0, CLING) === 0 && traitEvents(g, 0, 6).length === 1 && traitEvents(g, 0, 6)[0][4] === 1, 'letting go of toward drops her');
  // time up after clingMax frames
  const t = setup([-560, -300]); const tl = []; run(t, 1, UP, 0, tl); run(t, 200, LEFT, 0, tl);
  const on = traitEvents(tl, 0, 5)[0], off = traitEvents(tl, 0, 6)[0];
  check(on && off && off[4] === 2 && off[1] - on[1] === pr.clingMax && tvar(t, 0, CLING_T) === 0, `she clings at most ${pr.clingMax} frames, then drops; landing resets clingT`,
    `${on && off ? off[1] - on[1] : -1}`);
  // too far from the wall: nothing
  const f = setup([-500, -250]); const fl = []; run(f, 1, UP, 0, fl); run(f, 80, LEFT, 0, fl);
  check(traitEvents(fl, 0, 5).length === 0, `more than ${pr.clingReach} cm from the wall: no cling`);
  // holding away: nothing
  const a = setup([-560, -300]); const al = []; run(a, 1, UP, 0, al); run(a, 80, RIGHT, 0, al);
  check(traitEvents(al, 0, 5).length === 0, 'holding away from the wall: no cling');
  // a back jump at the wall rises as usual before it sticks
  const r = setup([-560, -300]); const rl = []; run(r, 1, UP | LEFT, 0, rl); run(r, 20, LEFT, 0, rl);
  check(pv(r, 0, P_Y) > 100 * 100, 'a back jump at the wall still rises (the cling waits for the top)', `${pv(r, 0, P_Y)}`);
}
// 4. wall jump: up or up-away, a new jump (zip back), clingT kept
{
  for (const [bits, name] of [[UP, 'up'], [UP | RIGHT, 'up-away']]) {
    const m = setup([-560, -300]);
    const log = []; run(m, 1, UP, 0, log); run(m, 35, LEFT, 0, log);
    setVar(m, 0, ZIP, 1);
    const ct = tvar(m, 0, CLING_T);
    const x0 = pv(m, 0, P_X);
    run(m, 1, bits, 0, log);
    const vx = pv(m, 0, P_VX), vy = pv(m, 0, P_VY);
    const wj = traitEvents(log, 0, 7);
    check(wj.length === 1 && wj[0][4] === -1 && vx === pr.wallJump[0] * 100 && vy === pr.wallJump[1] * 100 - m.S[pOff(0) + P_GRAV],
      `${name} off the wall: a wall jump away from it`, `vx ${vx} vy ${vy}`);
    run(m, 10, 0, 0, log);
    check(pv(m, 0, P_X) > x0 + 50 * 100 && tvar(m, 0, ZIP) === 0 && tvar(m, 0, CLING_T) === ct, `${name}: she moves off, zipUsed is clear, clingT kept`, `${(pv(m, 0, P_X) - x0) / 100} cm`);
  }
  // up-toward keeps her on the wall
  const k = setup([-560, -300]); const kl = []; run(k, 1, UP, 0, kl); run(k, 35, LEFT, 0, kl); run(k, 5, UP | LEFT, 0, kl);
  check(tvar(k, 0, CLING) === -1 && traitEvents(kl, 0, 7).length === 0, 'up-toward keeps her on the wall');
  // after a wall jump she may cling again while clingT < clingMax (once she is falling near a wall again:
  // here she is put back by hand, as an air move toward the wall would)
  const c = setup([-560, -300]); const cl = []; run(c, 1, UP, 0, cl); run(c, 30, LEFT, 0, cl);
  const used = tvar(c, 0, CLING_T); run(c, 1, UP, 0, cl);
  let fall = 0; while (pv(c, 0, P_VY) > 0 && fall < 60) { run(c, 1, 0, 0, cl); fall++; }
  const wx = pv(c, 0, P_X);
  c.S[pOff(0) + P_X] = -(c.S[G_HALFW] - halfOf(c)) + 1000;
  run(c, 200, LEFT, 0, cl);
  const ons = traitEvents(cl, 0, 5), offs = traitEvents(cl, 0, 6);
  check(ons.length === 2 && offs.length === 1 && offs[0][4] === 2, 'after a wall jump she can cling again, near a wall and falling', `${ons.length} clings from x ${wx}`);
  const second = offs[0] && ons[1] ? offs[0][1] - ons[1][1] : -1;
  check(second === pr.clingMax - used, `the ${pr.clingMax} frames are shared between clings until she lands`, `${used} + ${second}`);
}
// 5. clinging gives her air actions back
{
  const m = setup([-560, -300]);
  const log = []; run(m, 1, UP, 0, log); run(m, 8, 0, 0, log);
  run(m, 1, L, 0, log); const j1 = moveIdOf(m, 0);
  run(m, 30, 0, 0, log);
  const helpless = m.S[pOff(0) + P_HELPLESS];
  run(m, 1, LEFT, 0, log); run(m, 3, LEFT, 0, log);
  const clinging = tvar(m, 0, CLING) === -1;
  run(m, 1, LEFT | L, 0, log);
  check(j1 === 'j.L' && helpless === 1 && clinging && moveIdOf(m, 0) === 'j.L', 'after an air normal she is spent, but clinging lets her use another',
    JSON.stringify({ j1, helpless, clinging, now: moveIdOf(m, 0) }));
  check(tvar(m, 0, CLING) === 0, 'attacking off the wall ends the cling');
}
done();
