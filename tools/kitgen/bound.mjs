// The best combo a kit allows, with and without meter, at the roster's most generous corner (widest defender
// hurtbox, nearest start, lowest health), the same check as tests/combat/combos.test.mjs. Owner: combat.
//   node tools/kitgen/bound.mjs [ids...]     (default: every fighter in data/fighters)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bestCombo } from '../../tests/combat/bound.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rules = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/rules.json'), 'utf8'));
const dir = path.join(ROOT, 'data/fighters');
const roster = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')));
const half = (f) => Math.max(...f.hurt.stand.map((b) => Math.max(-b[0], b[0] + b[2])));
const pushHalf = (f) => Math.max(-f.push.stand[0], f.push.stand[0] + f.push.stand[2]);
const widest = Math.max(...roster.map(half)), lowest = Math.min(...roster.map((f) => f.health)), nearest = Math.min(...roster.map(pushHalf));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : roster.map((f) => f.id).sort();
let over = 0;
for (const id of ids) {
  const f = roster.find((x) => x.id === id);
  if (!f) { console.error(`no data/fighters/${id}.json`); over++; continue; }
  for (const allowMeter of [false, true]) {
    const b = bestCombo(f, rules, { allowMeter, defHalf: widest, startDist: pushHalf(f) + nearest });
    const pct = (100 * b.damage) / lowest;
    if (!allowMeter && pct > 55) over++;
    console.log(`${id.padEnd(16)} ${allowMeter ? 'meter   ' : 'no meter'} ${String(b.damage).padStart(5)} ${pct.toFixed(1).padStart(5)}% of ${lowest}${!allowMeter && pct > 55 ? '  OVER 55%' : ''}  ${b.raw !== undefined && b.raw !== b.damage ? `(raw ${b.raw}) ` : ''}${b.counter ? 'CH ' : ''}${b.stance !== undefined ? 'stance ' + b.stance + ' ' : ''}${b.route.join(' > ')}`);
  }
}
process.exitCode = over ? 1 : 0;
