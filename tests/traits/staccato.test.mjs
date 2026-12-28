// Staccato's trait "Tempo" does what data/fighters/staccato.json says. Owner: traits.
import {
  match, run, press, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter,
  HIT, BLOCK, L, T, DOWN, UP, LEFT, RIGHT, P_X, P_VX, P_VY, P_AIR, P_BLOCKSTUN, G_HALFW,
} from './_lib.mjs';

const { check, done } = makeChecker();
const GROOVE = 0, DOUBLE_T = 2, SINCE = 6, PERIOD = 9;
const F = fighter('staccato');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
const total = (id) => { const mv = F.json.moves.find((x) => x.id === id); return mv.startup + mv.active + mv.recovery; };

// a close c5L pressed after `wait` idle frames; returns { m, log }
function jab(wait, groove = -1, opts = {}) {
  const m = match('staccato');
  if (opts.guard) setOption(m, 'dummyGuard', 'all');
  resetPositions(m, 'close');
  run(m, wait);
  if (groove >= 0) { setVar(m, 0, GROOVE, groove); setVar(m, 0, SINCE, 0); }
  const log = [];
  press(m, L, 1, 30, log);
  return { m, log };
}

// 1. the beat
{
  const m = match('staccato'); const log = [];
  run(m, 30 * 10 + 1, 0, 0, log);
  const beats = traitEvents(log, 0, 1).map((e) => e[1]);
  const gaps = beats.slice(1).map((f, i) => f - beats[i]);
  check(beats.length === 10 && gaps.every((g) => g === pr.beatFrames), `a beat every ${pr.beatFrames} frames`, JSON.stringify(gaps));
}
// 2. on the beat vs off the beat
{
  let onWait = -1, offWait = -1;
  for (let w = 0; w < 32 && (onWait < 0 || offWait < 0); w++) {
    const { m, log } = jab(w);
    const hit = eventsOf(log, HIT, 0)[0];
    if (!hit) continue;
    const ph = hit[1] % pr.beatFrames;    // first beat at frame beatFrames: the clock is in phase with the frame count
    const dist = Math.min(ph, pr.beatFrames - ph);
    if (dist === 0 && onWait < 0) { onWait = w; check(tvar(m, 0, GROOVE) === 1 && traitEvents(log, 0, 2).length === 1, 'a hit on the beat gains 1 groove'); }
    if (dist > pr.window + 2 && offWait < 0) { offWait = w; check(tvar(m, 0, GROOVE) === 0 && traitEvents(log, 0, 2).length === 0, 'a hit off the beat gains nothing'); }
    if (dist === pr.window) check(tvar(m, 0, GROOVE) === 1, `a hit ${pr.window} frames from the beat still counts`);
    if (dist === pr.window + 1) check(tvar(m, 0, GROOVE) === 0, `a hit ${pr.window + 1} frames from the beat does not`);
  }
  check(onWait >= 0 && offWait >= 0, 'found on- and off-beat timings');
  // a blocked hit on the beat counts too
  const { m } = jab(onWait, -1, { guard: true });
  check(tvar(m, 0, GROOVE) === 1, 'a blocked hit on the beat gains groove');
  // damage: +3% per groove
  const base = eventsOf(jab(offWait).log, HIT, 0)[0][3];
  const boosted = eventsOf(jab(offWait, 4).log, HIT, 0)[0][3];
  const want = Math.floor(base * (100 + 4 * ru.damagePercentPerGroove) / 100);
  check(boosted === want, `4 groove: damage ${base} -> ${want}`, `got ${boosted}`);
  // pocket: blocked hits add blockstun at 4 groove
  const stunAt = (g) => {
    const m = match('staccato'); setOption(m, 'dummyGuard', 'all'); resetPositions(m, 'close'); run(m, offWait);
    setVar(m, 0, GROOVE, g); setVar(m, 0, SINCE, 0);
    for (let i = 0; i < 20; i++) { run(m, 1, i === 0 ? L : 0); if (pv(m, 1, P_BLOCKSTUN) > 0) return pv(m, 1, P_BLOCKSTUN); }
    return -1;
  };
  const s0 = stunAt(0), s4 = stunAt(ru.pocketGroove);
  check(s0 > 0 && s4 === s0 + ru.pocketBlockstun, `in the pocket: blockstun +${ru.pocketBlockstun}`, `${s0} -> ${s4}`);
}
// 3. groove fades
{
  const m = match('staccato'); run(m, 5); setVar(m, 0, GROOVE, 3); setVar(m, 0, SINCE, 0);
  run(m, pr.decayFrames - 1);
  const before = tvar(m, 0, GROOVE);
  run(m, 1);
  check(before === 3 && tvar(m, 0, GROOVE) === 2, `${pr.decayFrames} frames without an on-beat contact cost 1 groove`, `${before} -> ${tvar(m, 0, GROOVE)}`);
}
// 4. walk speed
{
  const walk = (g) => {
    const m = match('staccato'); resetPositions(m, [-300, 200]); setVar(m, 0, GROOVE, g); setVar(m, 0, SINCE, 0);
    const x0 = pv(m, 0, P_X); run(m, 30, RIGHT); return pv(m, 0, P_X) - x0;
  };
  const d0 = walk(0), d4 = walk(4);
  const pct = Math.round(d4 * 100 / d0);
  check(pct === 100 + 4 * ru.movePercentPerGroove, `4 groove: walk +${4 * ru.movePercentPerGroove}%`, `${d0} -> ${d4} (${pct}%)`);
}
// 5. count in
{
  const m = match('staccato'); run(m, 7);
  const log = []; press(m, T, 1, 60, log);
  const start = traitEvents(log, 0, 4)[0], end = traitEvents(log, 0, 5)[0];
  const beat = traitEvents(log, 0, 1).find((e) => start && e[1] > start[1]);
  check(start && end && tvar(m, 0, GROOVE) === 1, 'count in: +1 groove when not hit');
  check(start && end && end[1] - start[1] === total('T') - 1, 'count in: done on its last frame', start && end ? `${end[1] - start[1]}` : '');
  check(beat && beat[1] - (start[1] + total('T') - 1) === ru.countInLead, `count in: next beat ${ru.countInLead} frames after the move`, beat ? `${beat[1] - start[1]}` : 'no beat');
  // hit out of it: no groove
  const m2 = match('staccato'); resetPositions(m2, 'close'); run(m2, 7);
  const log2 = []; press(m2, T, 1, 60, log2, L);
  check(eventsOf(log2, HIT, 1).length > 0 && traitEvents(log2, 0, 5).length === 0 && tvar(m2, 0, GROOVE) === 0, 'count in: hit out of it, no groove');
}
// 6. double time
{
  const m = match('staccato'); run(m, 3); setVar(m, 0, GROOVE, 2); setVar(m, 0, SINCE, 0);
  const log = []; press(m, DOWN | T, 1, pr.doubleFrames + 70, log);
  const dt = traitEvents(log, 0, 6)[0], end = traitEvents(log, 0, 7)[0];
  const beats = traitEvents(log, 0, 1).map((e) => e[1]);
  const during = beats.filter((f) => dt && end && f > dt[1] && f <= end[1]);
  const gaps = during.slice(1).map((f, i) => f - during[i]);
  check(dt && tvar(m, 0, GROOVE) <= 2 && log.some((e) => e[0] === 5 && e[2] === 0), 'double time starts (2 groove spent)');
  check(dt && end && end[1] - dt[1] === pr.doubleFrames, `double time lasts ${pr.doubleFrames} frames`, dt && end ? `${end[1] - dt[1]}` : '');
  check(gaps.length > 5 && gaps.every((g) => g === pr.doubleBeatFrames), `double time: a beat every ${pr.doubleBeatFrames}`, JSON.stringify(gaps));
  check(tvar(m, 0, PERIOD) === pr.beatFrames && tvar(m, 0, DOUBLE_T) === 0, 'double time ends: back to the normal beat');
  const m2 = match('staccato'); run(m2, 3);
  const log2 = []; press(m2, DOWN | T, 1, 10, log2);
  check(traitEvents(log2, 0, 6).length === 0, 'double time needs 2 groove');
}
// 7. wall jump
{
  const m = match('staccato');
  const hw = m.S[G_HALFW] / 100;
  resetPositions(m, [hw, hw - 250]);          // Staccato against the right wall, the opponent to his left
  const log = [];
  run(m, 1, UP | RIGHT, 0, log); run(m, 12, 0, 0, log);   // a back jump: toward the wall behind him
  const air = pv(m, 0, P_AIR);
  run(m, 1, UP | LEFT, 0, log);                // left is away from the right wall
  const vx = pv(m, 0, P_VX), vy = pv(m, 0, P_VY);
  run(m, 3, 0, 0, log); run(m, 1, UP | LEFT, 0, log);
  const jumps = traitEvents(log, 0, 8);
  check(air && jumps.length === 1 && jumps[0][4] === 1, 'wall jump: up-away near the wall springs off it once', `${jumps.length}`);
  // VX was set before physics; gravity has already acted once on VY
  check(vx === -ru.wallJump.vx * 100 && vy > 0 && vy <= ru.wallJump.vy * 100, 'wall jump: away from the wall and up', `vx ${vx} vy ${vy}`);
  const m3 = match('staccato'); resetPositions(m3, [hw, hw - 250]);
  const log3 = []; run(m3, 1, UP, 0, log3); run(m3, 12, 0, 0, log3); run(m3, 1, UP | LEFT, 0, log3);
  check(traitEvents(log3, 0, 8).length === 0, 'no wall jump unless moving toward the wall');
  const m2 = match('staccato'); resetPositions(m2, [-100, 200]);
  const log2 = []; run(m2, 1, UP, 0, log2); run(m2, 12, 0, 0, log2); run(m2, 1, UP | LEFT, 0, log2);
  check(traitEvents(log2, 0, 8).length === 0, 'no wall jump away from walls');
}
done();
