// Shared rules (data/rules.json) match the brief and the design goals; docs/combat.md stays in step with the data.
import fs from 'node:fs';
import path from 'node:path';
import { runner, rules as loadRules, fighterIds, fighter, ROOT } from './lib.mjs';
import { validateRules, borrowedIn, totalOf, sharedClips } from '../../tools/framedata.mjs';
const SHARED = sharedClips();

const { test, check, done } = runner();
const r = loadRules();
const doc = fs.readFileSync(path.join(ROOT, 'docs', 'combat.md'), 'utf8');

test('validateRules passes', () => { const e = validateRules(r); return e.length ? e.join('; ') : true; });
check(r.round.seconds === 90 && r.round.frames === 5400 && r.round.winsNeeded === 2, 'best of three, 90-second rounds at 60 Hz');
check(r.hitstop.hitByStrength[0] >= 4 && r.hitstop.hitByStrength[4] === 14 && r.hitstop.max === 14, 'hit stop runs 4..14 by strength (light 5, super 14)');
check(r.hitstop.hitByStrength[2] >= 2 * r.hitstop.hitByStrength[0], 'a heavy freezes at least twice as long as a light');
check(r.input.buffer === 8 && r.input.linkWindow === 5, '8-frame buffer, 5-frame link window');
check(r.perfectGuard.window <= 4 && r.perfectGuard.window >= 3, 'Perfect Guard is tight: 3-4 frames');
check(r.perfectGuard.rewards.defenderBlockstun === 0 && r.perfectGuard.rewards.attackerLockMin >= 8 && r.perfectGuard.rewards.attackerCancels === 'superOnly', 'Perfect Guard returns the turn');
check(r.perfectGuard.whiff.recovery >= 12 && r.perfectGuard.whiff.punishable && r.perfectGuard.whiff.lockout > r.perfectGuard.whiff.recovery, 'a whiffed Perfect Guard is punishable and cannot be mashed');
check(r.breakaway.cost === 2000 && r.breakaway.name === 'Unbind', 'Unbind (combo escape) costs 2 bars');
check(r.breakaway.attackerStunFrames - r.breakaway.totalFrames > 0 && r.breakaway.attackerStunFrames - r.breakaway.totalFrames <= 10, 'Unbind resets to a small advantage, not a free punish');
check(r.meter.max === 4000 && r.meter.oathCost === 1000 && r.meter.superCost === 4000, 'Oath meter: 4 bars, Oath 1, super 4');
check(r.vow.oncePerMatch && r.vow.input === 'IX' && r.vow.rewardMax <= 3000 && r.vow.strikeCanKo === false, 'Vow: once per match, capped reward, cannot KO');
check(r.vow.rewardBase + r.vow.rewardPerBarStaked * 6 >= r.vow.rewardMax, 'Vow reward cap is reachable at 3+3 bars');
check(r.throw.escapeWindow === 7 && r.throw.cannotGrab.includes('hitstun') && r.throw.cannotGrab.includes('blockstun'), 'throws: 7-frame escape, no grabbing stunned fighters');
check(r.juggle.limit >= 3 && r.juggle.limit <= 8 && r.juggle.gravityPerHitPercent > 0, 'juggles are limited and gravity grows');
check(r.damage.comboScaling.at(-1) <= 25 && r.damage.minimumPercent.normal <= 10, 'long combos scale hard');
check(r.transition.damageMax <= 1000, 'stage transitions deal at most 10%');
check(r.interact && r.interact.heavyMass > 1 && r.transition && r.transition.scaled === true, 'stage hooks the stage file uses exist (interact.heavyMass, transition)');
test('rules prose has no borrowed names', () => {
  const words = JSON.stringify(r).match(/"[^"]{3,}"/g) || [];
  const bad = words.filter((w) => borrowedIn(w).length && !w.includes('breakaway') && !w.includes('BREAKAWAY'));
  return bad.length ? bad.slice(0, 5).join(', ') : true;
});

// docs stay in step
check(doc.includes('<!-- framedata:begin') && doc.includes('<!-- framedata:end -->'), 'docs/combat.md has the generated move list markers');
for (const id of fighterIds()) {
  const f = fighter(id);
  test(`docs/combat.md lists every ${id} move (run node tools/framedata.mjs --doc)`, () => {
    const missing = f.moves.filter((m) => !doc.includes(`| ${m.id} | ${m.input} | ${m.name} |`));
    return missing.length ? missing.map((m) => m.id).join(',') : true;
  });
  test(`docs/combat.md shows current ${id} frame numbers`, () => {
    const bad = f.moves.filter((m) => !doc.includes(`| ${m.id} | ${m.input} | ${m.name} | ${m.kind} | ${m.startup + 1} | ${m.active} | ${m.recovery} | ${totalOf(m)} |`));
    return bad.length ? bad.map((m) => m.id).join(',') : true;
  });
  test(`every ${id} anim clip is described for render`, () => {
    // a real motion description: the shared table in section 22, or the fighter's own animNotes (the generated index does not count)
    const missing = [...new Set(f.moves.map((m) => m.anim))].filter((a) => !SHARED.has(a) && !(f.animNotes && /[a-z]/i.test(f.animNotes[a] || '')));
    return missing.length ? missing.join(',') : true;
  });
}
check(doc.includes('Unbind') && !/\bBreakaway\b/.test(doc.replace(/`breakaway`|`BREAKAWAY`/g, '')), 'docs use the player-facing name Unbind');
for (const n of ['5400', '4 frames', '18 frames', '2 bars', '600 + 400', '55%', '120 frames']) check(doc.includes(n), `docs/combat.md states "${n}"`);
done();
