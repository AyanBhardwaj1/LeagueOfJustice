// Redline's trait "Redline" does what docs/combat/traits.md section 18 and data/fighters/redline.json say. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, M, T, DOWN, RIGHT, P_X,
} from './_lib.mjs';
import { P_VX, P_METER, P_STATE, ST_DASH_F, G_FRAME } from '../../src/sim/layout.js';

const { check, done } = makeChecker();
const HEAT = 0, OVER = 1, HOT = 3;
const F = fighter('redline');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
function setup(layout) { const m = match('redline'); resetPositions(m, layout || [-300, 200]); setOption(m, 'dummy', 0); return m; }
const dash = (m, log) => { run(m, 1, RIGHT, 0, log); run(m, 1, 0, 0, log); run(m, 1, RIGHT, 0, log); };
const qcf = (m, btn, log) => { run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | btn, 0, log); };
const hold = (m, h) => { setVar(m, 0, HEAT, h); run(m, 1, 0, 0); };
const dashDist = (m) => { const x0 = pv(m, 0, P_X); dash(m); run(m, 40, 0, 0); return pv(m, 0, P_X) - x0; };
const walkVx = (m) => { run(m, 3, RIGHT, 0); const v = pv(m, 0, P_VX); run(m, 1, 0, 0); return v; };

// 1. heat in
{
  const m = setup(); const log = []; dash(m, log);
  let frames = 0; for (let i = 0; i < 40; i++) { run(m, 1, 0, 0, log); if (pv(m, 0, P_STATE) === ST_DASH_F) frames++; }
  const dh = tvar(m, 0, HEAT);
  check(frames > 0 && dh >= (frames - 1) * pr.dashHeatPerFrame && dh <= (frames + 1) * pr.dashHeatPerFrame, `dash: +${pr.dashHeatPerFrame} heat a frame`, `${dh} over ${frames} frames`);
  const s = setup(); qcf(s, L); const sh = tvar(s, 0, HEAT);
  check(moveIdOf(s, 0) === '236L' && sh === pr.specialHeat, `a special: +${pr.specialHeat}`, `${sh}`);
  const r = setup(); run(r, 1, T); const rh = tvar(r, 0, HEAT);
  check(moveIdOf(r, 0) === 'T' && rh === pr.revHeat, `T Rev it: +${pr.revHeat}`);
  const o = setup(); setOption(o, 'infiniteMeter', 1); qcf(o, L | M); const oh = tvar(o, 0, HEAT);
  check(moveIdOf(o, 0) === '236LM' && oh === pr.oathHeat, `an Oath: +${pr.oathHeat}`, `${moveIdOf(o, 0)} ${oh}`);
  // the pair press: L, then M a frame later: the special becomes the Oath, and only the Oath counts
  const pp = setup(); setOption(pp, 'infiniteMeter', 1); run(pp, 1, DOWN); run(pp, 1, DOWN | RIGHT); run(pp, 1, RIGHT | L); run(pp, 1, RIGHT | L | M);
  check(moveIdOf(pp, 0) === '236LM' && tvar(pp, 0, HEAT) === pr.oathHeat, 'a special upgraded into the Oath by a staggered press counts as the Oath only', `${moveIdOf(pp, 0)} ${tvar(pp, 0, HEAT)}`);
}
// 2. cooling: after coolDelay quiet frames, -coolPerFrame a frame
{
  const m = setup(); run(m, 1, T); const h0 = tvar(m, 0, HEAT);
  run(m, pr.coolDelay, 0, 0); const h1 = tvar(m, 0, HEAT);
  run(m, 10, 0, 0); const h2 = tvar(m, 0, HEAT);
  check(h1 === h0 && h2 === h0 - 10 * pr.coolPerFrame, `cools ${pr.coolPerFrame} a frame after ${pr.coolDelay} frames without heat`, `${h0} ${h1} ${h2}`);
}
// 3. hot: walk 120%, dash 125%, specials 108%
{
  const n = setup(), h = setup(); hold(h, pr.hotAt);
  check(tvar(h, 0, HOT) === 1, `hot from ${pr.hotAt}`);
  const w0 = walkVx(n), w1 = walkVx(h);
  check(w1 === ((w0 * ru.hotWalkPercent) / 100 | 0), `hot: walk ${ru.hotWalkPercent}%`, `${w0} -> ${w1}`);
  const d0 = dashDist(setup()), dh = setup(); hold(dh, 900); const d1 = dashDist(dh);
  check(Math.abs(d1 / d0 - ru.hotDashPercent / 100) < 0.03, `hot: dash distance ${ru.hotDashPercent}%`, `${d0} -> ${d1}`);
  const sp = (heat) => { const m = setup([-100, 50]); if (heat) hold(m, heat); const l = []; qcf(m, L, l); run(m, 40, 0, 0, l); const e = eventsOf(l, HIT, 0)[0]; return e ? e[3] : -1; };
  const s0 = sp(0), s1 = sp(900);
  check(s0 > 0 && s1 === ((s0 * ru.hotSpecialDamagePercent) / 100 | 0), `hot: specials deal ${ru.hotSpecialDamagePercent}%`, `${s0} -> ${s1}`);
  const nm = (heat) => { const m = setup('close'); if (heat) hold(m, heat); const l = []; run(m, 1, L, 0, l); run(m, 30, 0, 0, l); const e = eventsOf(l, HIT, 0)[0]; return e ? e[3] : -1; };
  check(nm(0) === nm(900) && nm(0) > 0, 'normals get no hot bonus');
}
// 4. overheat
{
  const m = setup(); hold(m, pr.overheatAt - 10);
  const log = []; run(m, 1, T, 0, log);
  check(traitEvents(log, 0, 1).length === 1 && tvar(m, 0, OVER) > 0 && tvar(m, 0, HOT) === 0, `at ${pr.overheatAt}: overheat ("Too hot")`);
  run(m, 20, 0, 0, log);
  const w = setup(); const w0 = walkVx(w);
  const w1 = walkVx(m);
  check(w1 === ((w0 * ru.overheatWalkPercent) / 100 | 0), `overheat: walk ${ru.overheatWalkPercent}%`, `${w0} -> ${w1}`);
  const x0 = pv(m, 0, P_X); dash(m); run(m, 5, 0, 0);
  check(pv(m, 0, P_STATE) !== ST_DASH_F && Math.abs(pv(m, 0, P_X) - x0) < 30 * 100, 'overheat: no dash');
  run(m, 1, T, 0); run(m, 1, DOWN, 0); run(m, 1, DOWN | T, 0);
  check(moveIdOf(m, 0) !== 'T' && moveIdOf(m, 0) !== '2T', 'overheat: no trait moves');
  const h0 = tvar(m, 0, HEAT); qcf(m, L); run(m, 30, 0, 0);
  check(tvar(m, 0, HEAT) < h0, 'overheat: no heat comes in, it drains');
  const ol = []; run(m, pr.overheatFrames, 0, 0, ol);
  const on = traitEvents(log, 0, 1)[0], off = traitEvents(ol, 0, 4)[0];
  check(off && off[1] - on[1] === pr.overheatFrames && tvar(m, 0, HEAT) === 0 && tvar(m, 0, OVER) === 0, `after ${pr.overheatFrames} frames heat is 0 and she is herself again`, `${off ? off[1] - on[1] : -1}`);
  run(m, 1, T, 0);
  check(moveIdOf(m, 0) === 'T', 'trait moves are back');
}
// 5. 2T Pit stop: the vent hit, meter = heat x 30%, heat 0
{
  const n = setup('close'); hold(n, pr.ventMin - 1); run(n, 1, DOWN); run(n, 1, DOWN | T);
  check(moveIdOf(n, 0) !== '2T', `Pit stop needs ${pr.ventMin} heat`);
  const m = setup('close'); hold(m, 600); const m0 = pv(m, 0, P_METER);
  const log = []; run(m, 1, DOWN, 0, log); run(m, 1, DOWN | T, 0, log); const mv = moveIdOf(m, 0), f0 = m.S[G_FRAME]; run(m, 30, 0, 0, log);
  const v = traitEvents(log, 0, 2)[0], hit = eventsOf(log, HIT, 0)[0];
  const got = pv(m, 0, P_METER) - m0;
  check(mv === '2T' && v && v[4] === 600 && v[6] === 1 && hit && hit[3] === tr.hits.vent.damage && tvar(m, 0, HEAT) === 0,
    `Pit stop: the vent hits (${tr.hits.vent.damage}) and heat goes to 0`, JSON.stringify({ mv, v: v && v.slice(3, 7), dmg: hit && hit[3] }));
  check(v && v[5] === ((600 * ru.ventMeterPercent) / 100 | 0) && got >= v[5], `she gains heat x ${ru.ventMeterPercent}% meter`, `${got}`);
  const fr = v ? v[1] - f0 + 1 : -1;
  check(fr === pr.ventAt, `the vent is on move frame ${pr.ventAt}`, `${fr}`);
}
done();
