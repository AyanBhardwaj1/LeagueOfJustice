// Every fighter file passes tools/framedata.mjs: schema, kit, chains, originality, stored onHit/onBlock.
import { runner, rules as loadRules, fighterIds, fighter, readJson } from './lib.mjs';
import { validateFighter, validateRules, computeAdvantage, derive, totalOf } from '../../tools/framedata.mjs';

const { test, check, done } = runner();
const rules = loadRules();
test('rules.json passes validateRules', () => { const e = validateRules(rules); return e.length ? e.join('; ') : true; });
const ids = fighterIds();
check(ids.includes('meridian') && ids.includes('gravel_saint'), 'grey box fighters meridian and gravel_saint exist', ids.join(','));
for (const id of ids) {
  const f = fighter(id);
  const res = validateFighter(f, rules, `data/fighters/${id}.json`);
  check(res.errors.length === 0, `${id}: framedata validation has no errors`, () => res.errors.slice(0, 8).join('; '));
  check(res.counts.normals >= 45, `${id}: at least 45 normal attacks and strings (${res.counts.normals})`);
  check(res.counts.groups >= 6 && res.counts.oath >= 6, `${id}: 6 specials, each with an Oath version (${res.counts.groups}, ${res.counts.oath} oath)`);
  check(res.counts.throws >= 2, `${id}: forward and back throw`);
  check(res.counts.supers >= 1 && res.counts.vows === 1 && res.counts.traits >= 1, `${id}: super, trait and Vow move`);
  test(`${id}: stored onHit/onBlock equal the computed values`, () => {
    const bad = f.moves.filter((m) => { const a = computeAdvantage(m, rules); return a.onHit !== m.onHit || a.onBlock !== m.onBlock; });
    return bad.length ? bad.map((m) => m.id).join(',') : true;
  });
  test(`${id}: derive() without rules gives the same values`, () => {
    const bad = f.moves.filter((m) => { const a = derive(m, f); return a.onHit !== m.onHit || a.onBlock !== m.onBlock; });
    return bad.length ? bad.map((m) => m.id).join(',') : true;
  });
  // known values, worked by hand (docs/combat.md): c5L 3 startup, 2 active, 8 recovery, hit on frame 4
  const c5L = f.moves.find((m) => m.id === 'c5L');
  check(c5L && c5L.onBlock === c5L.hits[0].blockstun - (totalOf(c5L) - c5L.hits[0].at), `${id}: c5L advantage matches the hand formula`);
  // feel: heavy hits really are heavier than lights
  test(`${id}: hitstop grows with strength (light < medium < heavy <= special <= super)`, () => {
    const by = [[], [], [], [], []];
    for (const m of f.moves) for (const h of m.hits) if (h.guard !== 'throw') by[h.strength].push(h.hitstop);
    const avg = by.map((a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null));
    for (let i = 1; i < 5; i++) if (avg[i] !== null && avg[i - 1] !== null && avg[i] < avg[i - 1]) return `strength ${i} average ${avg[i]} < strength ${i - 1} average ${avg[i - 1]}`;
    return true;
  });
  test(`${id}: lights are fast (first active <= 6) and plus or near even on block`, () => {
    const bad = f.moves.filter((m) => m.kind === 'normal' && !m.chainOnly && m.hits.length && m.hits[0].strength === 0 && (m.startup + 1 > 6 || m.onBlock < -2));
    return bad.length ? bad.map((m) => `${m.id} st ${m.startup + 1} onBlock ${m.onBlock}`).join(', ') : true;
  });
  test(`${id}: every reversal has invulnerability or armour from frame 1`, () => {
    const bad = f.moves.filter((m) => (m.tags || []).includes('reversal') && !m.invuln.some((r) => r[0] === 1) && !m.armor.some((r) => r[0] === 1));
    return bad.length ? bad.map((m) => m.id).join(',') : true;
  });
  test(`${id}: reversals are punishable on block (-12 or worse)`, () => {
    const bad = f.moves.filter((m) => (m.tags || []).includes('reversal') && m.kind !== 'super' && m.onBlock !== null && m.onBlock > -12);
    return bad.length ? bad.map((m) => `${m.id} ${m.onBlock}`).join(', ') : true;
  });
  test(`${id}: lows hit low, overheads hit overhead (tags agree with guard)`, () => {
    const bad = [];
    for (const m of f.moves) {
      const g = (m.hits.length ? m.hits : m.projectile ? [m.projectile.hit] : []).filter(Boolean).map((h) => h.guard);
      if ((m.tags || []).includes('low') && !g.includes('low')) bad.push(m.id);
      if ((m.tags || []).includes('overhead') && !g.includes('overhead')) bad.push(m.id);
    }
    return bad.length ? bad.join(',') : true;
  });
  test(`${id}: the Vow move is a mid strike with no chip`, () => {
    const v = f.moves.find((m) => m.kind === 'vow');
    return v && v.hits.length === 1 && v.hits[0].guard === 'mid' && v.hits[0].chip === 0 && v.vow === true ? true : 'bad vow move';
  });
}
test('versus lines name real roster fighters', () => {
  const roster = new Set(readJson('data/roster.json').fighters.map((x) => x.id));
  const bad = [];
  for (const id of ids) for (const k of Object.keys(fighter(id).lines.versus || {})) if (!roster.has(k)) bad.push(`${id}: ${k}`);
  return bad.length ? bad.join(', ') : true;
});
done();
