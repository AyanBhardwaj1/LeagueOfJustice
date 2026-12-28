// Caber's trait "The Muir temper" does what data/fighters/caber.json (trait block, rules._note) says. Owner: traits.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, BLOCK, L, H, T, DOWN, LEFT, P_HEALTH,
} from './_lib.mjs';
import { P_SIZE_PCT } from '../../src/sim/layout.js';
import { createView, fillView } from '../../src/sim/view.js';

const { check, done } = makeChecker();
const RAGE = 0, TIER = 1, DMG_REM = 3;
const F = fighter('caber');
const tr = F.json.trait, pr = tr.params;
const SIZE_STEP = Math.round(pr.sizePerTier * 100);
function setup(layout) { const m = match('caber'); resetPositions(m, layout || 'close'); setOption(m, 'dummy', 0); return m; }
const withRage = (m, r) => { setVar(m, 0, RAGE, r); run(m, 1, 0, 0); };

// 1. rage from damage taken, blocked hits, Grit teeth and soaked hits
{
  const m = setup();
  const h0 = pv(m, 0, P_HEALTH), log = []; run(m, 1, 0, H, log); run(m, 40, 0, 0, log);
  const lost = h0 - pv(m, 0, P_HEALTH);
  check(lost > 0 && tvar(m, 0, RAGE) === ((lost / pr.perDamageTaken) | 0) && tvar(m, 0, DMG_REM) === lost % pr.perDamageTaken,
    `+1 rage per ${pr.perDamageTaken} damage taken (the rest carries over)`, `lost ${lost} rage ${tvar(m, 0, RAGE)}`);
  // a blocked hit: +1 per 20 of its damage, and its chip counts as damage taken
  const b = setup(); const bl = []; run(b, 1, LEFT, H, bl); run(b, 40, LEFT, 0, bl);
  const blk = eventsOf(bl, BLOCK, 1)[0];
  const hitDmg = fighter('meridian').json.moves.find((x) => x.id === 'c5H').hits[0].damage;
  const want = (((F.health - pv(b, 0, P_HEALTH)) / pr.perDamageTaken) | 0) + ((hitDmg / pr.perBlockedDamage) | 0);
  check(blk && tvar(b, 0, RAGE) === want, `+1 rage per ${pr.perBlockedDamage} damage of a hit he blocks`, `rage ${tvar(b, 0, RAGE)} want ${want}`);
  // Grit teeth
  const g = setup([-200, 100]); run(g, 30, T, 0);
  check(moveIdOf(g, 0) === 'T' && tvar(g, 0, RAGE) === 30 * pr.holdPerFrame, `Grit teeth: +${pr.holdPerFrame} rage a frame held`, `${tvar(g, 0, RAGE)}`);
  run(g, 20, 0, 0);
  const after = tvar(g, 0, RAGE);
  run(g, 20, 0, 0);
  check(moveIdOf(g, 0) === '' && tvar(g, 0, RAGE) === after, 'let go: no more rage');
  const s = setup(); run(s, 12, T, 0); const r0 = tvar(s, 0, RAGE);
  const sl = []; run(s, 1, T, H, sl); run(s, 25, T, 0, sl);
  const soak = traitEvents(sl, 0, 4);
  check(soak.length === 1 && moveIdOf(s, 0) === 'T' && pv(s, 0, P_HEALTH) < F.health && tvar(s, 0, RAGE) >= r0 + pr.perSoakedHit,
    `a hit Grit teeth soaks: +${pr.perSoakedHit} rage, and he holds on`, `rage ${r0} -> ${tvar(s, 0, RAGE)}`);
}
// 2. tiers: floor(rage / stepSize), at most max.tier; rage capped at max.rage
{
  const m = setup();
  const log = []; setVar(m, 0, RAGE, pr.stepSize * 2 - 1); run(m, 1, 0, 0, log);
  const t1 = tvar(m, 0, TIER);
  setVar(m, 0, RAGE, pr.stepSize * 2); run(m, 1, 0, 0, log);
  check(t1 === 1 && tvar(m, 0, TIER) === 2 && traitEvents(log, 0, 1).length === 2, `tier = rage / ${pr.stepSize}`, `${t1} ${tvar(m, 0, TIER)}`);
  setVar(m, 0, RAGE, 5000); run(m, 1, 0, 0);
  check(tvar(m, 0, TIER) === tr.max.tier && tvar(m, 0, RAGE) === tr.max.rage, `tier stops at ${tr.max.tier}, rage at ${tr.max.rage}`);
  run(m, 300, 0, 0);
  check(tvar(m, 0, RAGE) === tr.max.rage, 'rage never drains by itself');
  resetPositions(m, 'close');   // resetFighter, as at round start
  check(tvar(m, 0, RAGE) === 0 && tvar(m, 0, TIER) === 0 && pv(m, 0, P_SIZE_PCT) === 100, 'a fighter reset (round start) clears rage, tier and size');
}
// 3. +5% damage per tier
{
  const dmgAt = (rage) => { const m = setup(); withRage(m, rage); const l = []; run(m, 1, L, 0, l); run(m, 30, 0, 0, l); const h = eventsOf(l, HIT, 0)[0]; return h ? h[3] : -1; };
  const d0 = dmgAt(0), d2 = dmgAt(pr.stepSize * 2), d3 = dmgAt(pr.stepSize * 3);
  check(d0 > 0 && d2 === ((d0 * (100 + 2 * pr.damagePercentPerTier)) / 100 | 0) && d3 === ((d0 * (100 + 3 * pr.damagePercentPerTier)) / 100 | 0),
    `+${pr.damagePercentPerTier}% damage per tier`, `${d0} ${d2} ${d3}`);
}
// 4. size: hurt and push boxes grow 10% a tier (the sim's P_SIZE_PCT)
{
  const m = setup([-100, 100]); const v = createView();
  fillView(m, v); const h0 = v.p[0].hurt[3] - v.p[0].hurt[1], w0 = v.p[0].push[2] - v.p[0].push[0];
  withRage(m, pr.stepSize * 3); fillView(m, v);
  const h3 = v.p[0].hurt[3] - v.p[0].hurt[1], w3 = v.p[0].push[2] - v.p[0].push[0];
  const want = 100 + 3 * SIZE_STEP;
  check(pv(m, 0, P_SIZE_PCT) === want && v.p[0].size === want && Math.abs(h3 / h0 - want / 100) < 0.02 && Math.abs(w3 / w0 - want / 100) < 0.03,
    `tier 3: size ${want}%, hurt and push boxes with it`, `size ${pv(m, 0, P_SIZE_PCT)} hurt ${(h3 / h0).toFixed(3)} push ${(w3 / w0).toFixed(3)}`);
  const tall = Math.round((F.json.body.height * want) / 100);
  check(tall >= 275 && tall <= 281, `${F.json.body.height} cm grows to about 280 cm`, `${tall}`);
  // a hit that misses him small reaches him big: Meridian's 5L from just out of reach
  const reach = (rage) => {
    const n = setup([-100, 100]); withRage(n, rage);
    for (let gap = 60; gap <= 160; gap += 2) {
      resetPositions(n, [-100, -100 + gap]); setVar(n, 0, RAGE, rage); run(n, 1, 0, 0);
      const l = []; run(n, 1, 0, L, l); run(n, 20, 0, 0, l);
      if (eventsOf(l, HIT, 1).length === 0) return gap;
    }
    return -1;
  };
  const r0 = reach(0), r3 = reach(pr.stepSize * 3);
  check(r0 > 0 && r3 > r0, 'bigger is harder to miss: the same jab reaches him from further away', `${r0} cm -> ${r3} cm`);
}
// 5. from tier 2: heavies and specials armour 1 hit from frame 1 to their first active frame
{
  const trade = (rage) => {
    const m = setup(); withRage(m, rage);
    const log = []; run(m, 1, H, L, log);
    let kept = true;
    for (let i = 0; i < 12; i++) { const l = []; run(m, 1, 0, 0, l); log.push(...l); if (moveIdOf(m, 0) !== 'c5H' && i < 9) kept = false; }
    run(m, 30, 0, 0, log);
    return { kept, armor: traitEvents(log, 0, 3).length, hit: eventsOf(log, HIT, 0).length };
  };
  const t1 = trade(pr.stepSize), t2 = trade(pr.stepSize * 2);
  check(!t1.kept && t1.armor === 0, 'tier 1: a jab stops his c5H', JSON.stringify(t1));
  check(t2.kept && t2.armor === 1 && t2.hit >= 1, 'tier 2: c5H armours the jab and lands', JSON.stringify(t2));
  // one hit only: a second jab in its startup still stops it
  const m = setup(); withRage(m, pr.stepSize * 3);
  const log = []; run(m, 1, H, L, log); run(m, 7, 0, 0, log); run(m, 1, 0, L, log); run(m, 20, 0, 0, log);
  check(traitEvents(log, 0, 3).length === 1 && eventsOf(log, HIT, 0).length === 0 && eventsOf(log, HIT, 1).length === 2, 'the tier armour takes one hit, not two',
    `${traitEvents(log, 0, 3).length} ${eventsOf(log, HIT, 0).length} ${eventsOf(log, HIT, 1).length}`);
  // light normals don't get it
  const n = setup(); withRage(n, pr.stepSize * 3);
  const nl = []; run(n, 1, DOWN | L, L, nl); run(n, 20, 0, 0, nl);
  check(traitEvents(nl, 0, 3).length === 0, 'light normals have no tier armour');
}
// 6. Boil over spends a step: he shrinks a tier
{
  const m = setup([-100, 100]); withRage(m, pr.stepSize * 2 + 10);
  const log = []; run(m, 1, DOWN, 0, log); run(m, 1, DOWN | T, 0, log); run(m, 40, 0, 0, log);
  check(tvar(m, 0, RAGE) === pr.stepSize + 10 && tvar(m, 0, TIER) === 1 && traitEvents(log, 0, 2).length === 1 && pv(m, 0, P_SIZE_PCT) === 100 + SIZE_STEP,
    'Boil over spends 250 rage: tier and size drop a step', `rage ${tvar(m, 0, RAGE)} tier ${tvar(m, 0, TIER)}`);
  const n = setup([-100, 100]); withRage(n, pr.stepSize - 1);
  run(n, 1, DOWN); run(n, 1, DOWN | T); run(n, 4, 0, 0);
  check(moveIdOf(n, 0) !== '2T' && tvar(n, 0, RAGE) >= pr.stepSize - 1, 'Boil over needs a full step (short of it, 2T is Grit teeth)', `${moveIdOf(n, 0)} ${tvar(n, 0, RAGE)}`);
}
done();
