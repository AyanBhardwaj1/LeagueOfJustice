// Kiln's trait "Eclipse" does what data/fighters/kiln.json and docs/combat/traits.md say. Owner: traits.
import {
  match, run, press, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, T, DOWN, UP, LEFT, RIGHT, P_X, P_Y, P_AIR, P_STATE, ST_ATTACK,
} from './_lib.mjs';

const { check, done } = makeChecker();
const STANCE = 0, LIGHT = 1, DASH_T = 3;
const F = fighter('kiln');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
const mvOf = (id) => F.json.moves.find((x) => x.id === id);
const total = (id) => { const mv = mvOf(id); return mv.startup + mv.active + mv.recovery; };
const pct = (v, p) => Math.floor(v * p / 100);

function kiln(stance, light = 1000, layout = null, foe = 'meridian') {
  const m = match('kiln', foe);
  if (layout) resetPositions(m, layout);
  setVar(m, 0, STANCE, stance); setVar(m, 0, LIGHT, light);
  return m;
}

// 1. light
{
  const m = kiln(0); run(m, 100);
  check(tvar(m, 0, LIGHT) === 1000 - 100 * pr.radiantDrain, `radiant: light burns ${pr.radiantDrain} a frame`, `${tvar(m, 0, LIGHT)}`);
  const v = kiln(1, 500); run(v, 50);
  check(tvar(v, 0, LIGHT) === 500 + 50 * pr.voidRegen, `void: light returns ${pr.voidRegen} a frame`, `${tvar(v, 0, LIGHT)}`);
  const g = kiln(0, 500); const log = [];
  run(g, 20, DOWN | T, 0, log);
  check(traitEvents(log, 0, 4).length === 1 && moveIdOf(g, 0) === '2T', 'gather light: crouch + Trait held');
  const l0 = tvar(g, 0, LIGHT); run(g, 10, DOWN | T);
  check(tvar(g, 0, LIGHT) - l0 === 10 * pr.gatherGain, `gather light: +${pr.gatherGain} a frame while held`, `${tvar(g, 0, LIGHT) - l0}`);
  run(g, 30, 0, 0, log);
  check(traitEvents(log, 0, 5).length === 1, 'gather light: ends when released');
  // light out: Fall to void at the next free frame
  const z = kiln(0, pr.radiantDrain); const zl = [];
  run(z, 1, 0, 0, zl);
  const forced = traitEvents(zl, 0, 6).length === 1 && moveIdOf(z, 0) === 'T';
  run(z, total('T'), 0, 0, zl);
  const ev = traitEvents(zl, 0, 1)[0];
  check(forced && tvar(z, 0, STANCE) === 1 && ev && ev[4] === 1 && ev[5] === 1, 'light runs out: she plays Fall to void at once when free');
  const za = kiln(0, 40, [-200, 200]); const zal = [];
  run(za, 1, UP, 0, zal); run(za, 25, 0, 0, zal);
  const midAir = traitEvents(zal, 0, 6).length;
  run(za, 80, 0, 0, zal);
  check(midAir === 0 && traitEvents(zal, 0, 6).length === 1 && tvar(za, 0, STANCE) === 1, 'light runs out in the air: Fall to void after landing');
}
// 2. stance switching
{
  const m = kiln(0); const log = [];
  press(m, T, 1, total('T') + 5, log);
  const st = eventsOf(log, 5, 0)[0], ev = traitEvents(log, 0, 1)[0];
  check(ev && st && ev[1] - st[1] === total('T') - 1 && tvar(m, 0, STANCE) === 1, 'Fall to void: stance 1 on its last frame', ev && st ? `${ev[1] - st[1]}` : 'none');
  const low = kiln(1, pr.riseMin - 50); press(low, T, 1, 3);
  check(pv(low, 0, P_STATE) !== ST_ATTACK && tvar(low, 0, STANCE) === 1, `Rise to light needs ${pr.riseMin} light`);
  const ok = kiln(1, 600);
  press(ok, T, 1, 2);
  const id = moveIdOf(ok, 0);
  run(ok, total('T.r'));
  check(id === 'T.r' && tvar(ok, 0, STANCE) === 0, 'Rise to light: void to radiant on its last frame', id);
  const far = [-150, 150];
  const r = kiln(0, 1000, far); press(r, L, 1, 1); const rid = moveIdOf(r, 0);
  const v = kiln(1, 1000, far); press(v, L, 1, 1); const vid = moveIdOf(v, 0);
  check(rid === 'f5L' && vid === 'f5L.q', 'far 5L: radiant Light thread, void Hollow flick', `${rid} / ${vid}`);
}
// 3. void damage, taken damage, chip, pull
{
  const hitDmg = (stance, guard, layout = 'close', btn = L) => {
    const m = kiln(stance, 1000, layout); if (guard) setOption(m, 'dummyGuard', 'all');
    const log = []; press(m, btn, 1, 30, log);
    const e = eventsOf(log, guard ? BLOCK : HIT, 0)[0];
    return { dmg: e ? e[3] : -1, x: pv(m, 1, P_X) - pv(m, 0, P_X) };
  };
  const base = mvOf('c5L').hits[0].damage;
  const r = hitDmg(0), v = hitDmg(1);
  check(r.dmg === base && v.dmg === pct(base, ru.voidDamagePercent), `void: her damage x${ru.voidDamagePercent}%`, `${r.dmg} / ${v.dmg}`);
  const rp = hitDmg(0, false, [-38, 38], 4), vp = hitDmg(1, false, [-38, 38], 4);   // c5H, a gap left between them
  check(rp.dmg > 0 && rp.x - vp.x === ru.voidPullOnHit * 100, `void: a hit pulls them ${ru.voidPullOnHit} cm in`, `${(rp.x - vp.x) / 100} cm`);
  const rc = hitDmg(0, true), vc = hitDmg(1, true);
  check(rc.dmg === 0 && vc.dmg === pct(base, ru.voidChipPercent), `void: blocked normals chip ${ru.voidChipPercent}%`, `${rc.dmg} / ${vc.dmg}`);
  const taken = (stance) => {
    const m = kiln(stance, 1000, 'close'); setOption(m, 'dummy', 0);
    const log = []; press(m, 0, 1, 25, log, L);
    const e = eventsOf(log, HIT, 1)[0]; return e ? e[3] : -1;
  };
  const tr0 = taken(0), tr1 = taken(1);
  check(tr0 > 0 && tr1 === pct(tr0, ru.voidTakenPercent), `void: she takes x${ru.voidTakenPercent}%`, `${tr0} / ${tr1}`);
}
// 4. dread
{
  const walk = (stance) => {
    const m = kiln(stance, 1000, [-70, 70]); const log = [];
    const x0 = pv(m, 1, P_X); run(m, 10, 0, LEFT, log);
    return { d: x0 - pv(m, 1, P_X), on: traitEvents(log, 0, 3).length };
  };
  const r = walk(0), v = walk(1);
  const want = Math.floor(Math.round(fighter('meridian').json.walk.forward * 100) * ru.dreadWalkPercent / 100) * 10;
  check(r.on === 0 && v.on === 1 && v.d === want, `void dread: the opponent walks at ${ru.dreadWalkPercent}%`, `${r.d} -> ${v.d} (want ${want})`);
}
// 5. floating jump, air dash
{
  const air = (stance) => { const m = kiln(stance, 1000, [-250, 250]); run(m, 1, UP); let n = 0; for (let i = 0; i < 200; i++) { run(m, 1); if (pv(m, 0, P_AIR)) n++; } return n; };
  const ra = air(0), va = air(1);
  // same take-off speed, less gravity: airtime goes with 1 / gravity
  check(Math.abs(Math.round(ra * ru.radiantJumpGravityPercent / 100) - va) <= 1, `radiant: floating jump (${ru.radiantJumpGravityPercent}% gravity)`, `${va} -> ${ra} frames`);
  const dash = (stance, dirBits, attack = 0) => {
    const m = kiln(stance, 1000, [-100, 300]); const log = [];
    run(m, 1, UP, 0, log); run(m, 12, 0, 0, log);
    run(m, 1, dirBits, 0, log); run(m, 1, 0, 0, log); run(m, 1, dirBits | attack, 0, log);
    const y0 = pv(m, 0, P_Y), x0 = pv(m, 0, P_X), moving = moveIdOf(m, 0);
    run(m, 4, 0, 0, log);
    return { ev: traitEvents(log, 0, 2).length, dy: pv(m, 0, P_Y) - y0, dx: pv(m, 0, P_X) - x0, move: moving, later: moveIdOf(m, 0) };
  };
  const sp = ru.radiantAirDash.speed * 100;
  const rd = dash(0, RIGHT), bd = dash(0, LEFT), vd = dash(1, RIGHT);
  check(rd.ev === 1 && rd.dy === 0 && rd.dx === 4 * sp, 'radiant air dash 66: level and fast', JSON.stringify(rd));
  check(bd.ev === 1 && bd.dy === 0 && bd.dx === -4 * sp, 'radiant air dash 44: backwards', JSON.stringify(bd));
  check(vd.ev === 0 && vd.dy !== 0, 'no air dash in void', JSON.stringify(vd));
  // an air normal pressed on dash frame 2 waits in the buffer and comes out on dash frame `cancelFrom`
  {
    const m = kiln(0, 1000, [-100, 300]); const log = [];
    run(m, 1, UP, 0, log); run(m, 12, 0, 0, log);
    run(m, 1, RIGHT, 0, log); run(m, 1, 0, 0, log); run(m, 1, RIGHT, 0, log);
    const d0 = traitEvents(log, 0, 2)[0];
    run(m, 1, L, 0, log);
    let first = -1;
    for (let i = 0; i < 10 && first < 0; i++) { run(m, 1, 0, 0, log); if (moveIdOf(m, 0)) first = m.S[0] - d0[1] + 1; }
    const from = ru.radiantAirDash.cancelFrom || 6;
    check(d0 && first === from, `air normals cancel the dash from its frame ${from}`, `came out on dash frame ${first}`);
  }
}
done();
