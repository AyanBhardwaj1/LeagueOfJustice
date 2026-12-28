// Svalla's trait "Verglas" does what docs/combat/traits.md section 21 and data/fighters/svalla.json say. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, H, T, DOWN, LEFT, RIGHT, P_X, P_HEALTH,
} from './_lib.mjs';
import { P_VX, P_STATE, P_HITSTUN, G_FRAME, G_HALFW, ST_KNOCKDOWN } from '../../src/sim/layout.js';

const { check, done } = makeChecker();
const RIME = 0, PATCHES = 1, ARMOUR = 2, IA = 3, IB = 4, AL = 5, BL = 6, ON = 9;
const F = fighter('svalla');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
function setup(layout) { const m = match('svalla'); resetPositions(m, layout || [-200, 200]); setOption(m, 'dummy', 0); return m; }
const spread = (m, log) => { run(m, 1, T, 0, log); run(m, 30, 0, 0, log); };
const iceAt = (m, xcm, slot = 0) => { setVar(m, 0, slot ? IB : IA, xcm); setVar(m, 0, slot ? BL : AL, 500); run(m, 1, 0, 0); };
const walkVx = (m, p, bits) => { run(m, 3, p ? 0 : bits, p ? bits : 0); return pv(m, p, P_VX); };
const dashVx = (m) => { run(m, 1, RIGHT); run(m, 1, 0); run(m, 1, RIGHT); run(m, 3, 0, 0); return pv(m, 0, P_VX); };

// 1. T Spread ice: a patch 90 cm ahead on frame 14, for 600 frames; two at most, the oldest melts first
{
  const m = setup(); const f0 = m.S[G_FRAME] + 1, x0 = pv(m, 0, P_X) / 100;
  const log = []; spread(m, log);
  const e = traitEvents(log, 0, 1)[0];
  check(e && e[1] - f0 + 1 === pr.iceAt && tvar(m, 0, IA) === x0 + ru.iceAhead && tvar(m, 0, PATCHES) === 1,
    `T: a patch ${ru.iceAhead} cm ahead on frame ${pr.iceAt}`, JSON.stringify({ at: e && e[1] - f0 + 1, x: tvar(m, 0, IA), x0 }));
  const a = tvar(m, 0, IA);
  run(m, 20, RIGHT, 0); spread(m); const b = tvar(m, 0, IB);
  run(m, 20, RIGHT, 0); const ml = []; spread(m, ml);
  check(tvar(m, 0, PATCHES) === 2 && tvar(m, 0, IA) === b && traitEvents(ml, 0, 4)[0] && traitEvents(ml, 0, 4)[0][4] === a,
    `at most ${ru.maxPatches}: the third melts the oldest`, JSON.stringify([a, b, tvar(m, 0, IA), tvar(m, 0, IB)]));
  const l = setup(); const ll = []; spread(l, ll); run(l, pr.iceLife, 0, 0, ll);
  const on = traitEvents(ll, 0, 1)[0], off = traitEvents(ll, 0, 4)[0];
  check(off && off[1] - on[1] === pr.iceLife && tvar(l, 0, PATCHES) === 0, `a patch lasts ${pr.iceLife} frames`, `${off ? off[1] - on[1] : -1}`);
  const w = setup([480, 560]); spread(w);
  const lim = w.S[G_HALFW] / 100 - Math.max(20, ru.iceWidth / 2);
  check(Math.abs(tvar(w, 0, IA)) <= lim, 'patches stay inside the stage', `${tvar(w, 0, IA)} (${lim})`);
}
// 2. on her ice: walk 150%, dash 140%, rime 4 a frame
{
  const n = setup(), m = setup(); iceAt(m, pv(m, 0, P_X) / 100 + 40);
  const w0 = walkVx(n, 0, RIGHT), w1 = walkVx(m, 0, RIGHT);
  check(w1 === ((w0 * ru.ownWalkPercent) / 100 | 0), `on her ice she walks at ${ru.ownWalkPercent}%`, `${w0} -> ${w1}`);
  const d = setup(); iceAt(d, pv(d, 0, P_X) / 100 + 40);
  const d0 = dashVx(setup()), d1 = dashVx(d);
  check(Math.abs(d1 - ((d0 * ru.ownDashPercent) / 100 | 0)) <= 1, `and dashes at ${ru.ownDashPercent}%`, `${d0} -> ${d1}`);
  const r = setup(); iceAt(r, pv(r, 0, P_X) / 100); const r0 = tvar(r, 0, RIME); run(r, 10, 0, 0);
  check((tvar(r, 0, ON) & 1) && tvar(r, 0, RIME) - r0 === 10 * pr.rimePerFrameOnIce, `rime +${pr.rimePerFrameOnIce} a frame on her ice`);
  const off = setup(); run(off, 10, 0, 0);
  check(tvar(off, 0, RIME) === 0 && !(tvar(off, 0, ON) & 1), 'off it, nothing');
}
// 3. the opponent on her ice: walk 70%, dash 75%, and a knockdown slides them 60 cm further
{
  const n = setup(), m = setup(); iceAt(m, pv(m, 1, P_X) / 100 - 40);
  const w0 = walkVx(n, 1, LEFT), w1 = walkVx(m, 1, LEFT);
  check(w1 === -(((-w0) * ru.foeWalkPercent) / 100 | 0) && (tvar(m, 0, ON) & 2), `the opponent on her ice walks at ${ru.foeWalkPercent}%`, `${w0} -> ${w1}`);
  const dd = (ice) => { const q = setup(); if (ice) iceAt(q, pv(q, 1, P_X) / 100 - 40); run(q, 1, 0, LEFT); run(q, 1, 0, 0); run(q, 1, 0, LEFT); run(q, 3, 0, 0); return pv(q, 1, P_VX); };
  const e0 = dd(false), e1 = dd(true);
  check(Math.abs(e1 - -(((-e0) * ru.foeDashPercent) / 100 | 0)) <= 1, `and dashes at ${ru.foeDashPercent}%`, `${e0} -> ${e1}`);
  const sweep = (ice) => {
    const q = setup('close'); if (ice) iceAt(q, pv(q, 1, P_X) / 100);
    const x0 = pv(q, 1, P_X), l = []; run(q, 1, DOWN | H, 0, l);
    let down = false; for (let i = 0; i < 60; i++) { run(q, 1, 0, 0, l); if (pv(q, 1, P_STATE) === ST_KNOCKDOWN) down = true; }
    return [(pv(q, 1, P_X) - x0) / 100, down, traitEvents(l, 0, 6).length];
  };
  const [s0, k0, e0s] = sweep(false), [s1, k1, e1s] = sweep(true);
  check(k0 && k1 && e0s === 0 && e1s === 1 && Math.abs(s1 - s0 - ru.foeKnockdownSlide) <= 1, `a knockdown on her ice slides them ${ru.foeKnockdownSlide} cm further`, `${s0} -> ${s1}`);
}
// 4. rime from hits
{
  const m = setup('close'); const log = []; run(m, 1, L, 0, log); run(m, 20, 0, 0, log);
  check(eventsOf(log, HIT, 0).length === 1 && tvar(m, 0, RIME) === pr.rimePerHit, `+${pr.rimePerHit} rime per hit she lands`);
}
// 5. 2T Rime armour: two hits, no stun, half damage, within 360 frames
{
  const n = setup('close'); setVar(n, 0, RIME, tr.max.rime - 1); run(n, 1, DOWN); run(n, 1, DOWN | T);
  check(moveIdOf(n, 0) !== '2T', `2T needs ${tr.max.rime} rime`);
  const m = setup('close'); setVar(m, 0, RIME, tr.max.rime);
  const log = []; run(m, 1, DOWN, 0, log); run(m, 1, DOWN | T, 0, log); run(m, 40, 0, 0, log);
  check(traitEvents(log, 0, 3).length === 1 && tvar(m, 0, ARMOUR) === ru.armourHits && tvar(m, 0, RIME) === 0, `Rime armour: ${ru.armourHits} plates`);
  const ref = setup('close'); const rl = []; run(ref, 1, 0, L, rl); run(ref, 20, 0, 0, rl);
  const full = eventsOf(rl, HIT, 1)[0][3];
  const hl = []; const h0 = pv(m, 0, P_HEALTH); run(m, 1, 0, L, hl); let stun = 0; for (let i = 0; i < 20; i++) { run(m, 1, 0, 0, hl); if (pv(m, 0, P_HITSTUN) > 0) stun++; }
  const taken = h0 - pv(m, 0, P_HEALTH);
  check(traitEvents(hl, 0, 2).length === 1 && tvar(m, 0, ARMOUR) === ru.armourHits - 1 && stun === 0 && taken === ((full * ru.armourDamagePercent) / 100 | 0),
    `standing: a hit breaks a plate, no hit stun, ${ru.armourDamagePercent}% damage`, JSON.stringify({ taken, full, stun }));
  const h2 = []; run(m, 1, 0, L, h2); run(m, 20, 0, 0, h2);
  const h3 = []; run(m, 1, 0, L, h3); let stun3 = 0; for (let i = 0; i < 10; i++) { run(m, 1, 0, 0, h3); if (pv(m, 0, P_HITSTUN) > 0) stun3++; }
  check(tvar(m, 0, ARMOUR) === 0 && traitEvents(h2, 0, 2).length === 1 && traitEvents(h3, 0, 2).length === 0 && stun3 > 0, 'the third hit lands as usual');
  const t = setup('close'); setVar(t, 0, RIME, tr.max.rime); const tl = []; run(t, 1, DOWN, 0, tl); run(t, 1, DOWN | T, 0, tl); run(t, pr.armourFrames + 5, 0, 0, tl);
  check(tvar(t, 0, ARMOUR) === 0 && traitEvents(tl, 0, 5).length === 1, `unused plates fade after ${pr.armourFrames} frames`);
}
done();
