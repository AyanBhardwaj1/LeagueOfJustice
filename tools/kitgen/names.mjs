// Cross-fighter checks for kits. Owner: combat2 (slots 9-16).
//   node tools/kitgen/names.mjs [ids...]    (default: every fighter in data/fighters, checked against every other)
// Prints "NAME CLASH" for named moves (special, oath, super, trait, command, vow) whose names two fighters share
// (tests/qa/data.test.mjs fails on those), "twins A B n%" when more than 10% of two kits' moves have the same
// frame-data signature (qa fails above 25%), and "normal-name overlap" for any other shared move name (allowed).
// Exit code 1 if there is a clash or a twin share above 25%.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const D = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/fighters');
const all = fs.readdirSync(D).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')));
const mine = new Set(process.argv.slice(2).length ? process.argv.slice(2) : all.map((f) => f.id));
const sig = (m) => [m.input, m.kind, m.startup, m.active, m.recovery, ...(m.hits || []).map((h) => `${h.damage}/${h.guard}/${h.hitstun}/${h.blockstun}`)].join('|');
const named = (m) => ['special', 'oath', 'super', 'trait', 'command', 'vow'].includes(m.kind);
const base = (s) => s.toLowerCase().replace(/, oath$/, '');
let bad = 0;
for (const A of all) for (const B of all) {
  if (A.id >= B.id || !(mine.has(A.id) || mine.has(B.id))) continue;
  const sb = new Set(B.moves.map(sig));
  const twins = A.moves.filter((m) => sb.has(sig(m)));
  const share = twins.length / Math.min(A.moves.length, B.moves.length);
  if (share > 0.1) console.log('twins', A.id, B.id, (share * 100).toFixed(0) + '%', twins.map((m) => m.id).join(' '));
  if (share > 0.25) bad++;
  const nb = new Set(B.moves.filter(named).map((m) => m.name.toLowerCase()));
  const same = A.moves.filter(named).filter((m) => nb.has(m.name.toLowerCase())).map((m) => m.name);
  if (same.length) { console.log('NAME CLASH', A.id, B.id, same.join(', ')); bad++; }
  const nbAll = new Set(B.moves.map((m) => base(m.name)));
  const sameAll = [...new Set(A.moves.filter((m) => !named(m) && nbAll.has(base(m.name))).map((m) => m.name))];
  if (sameAll.length) console.log('normal-name overlap', A.id, B.id, sameAll.join(', '));
}
console.log(bad ? `${bad} problem(s)` : 'no clashes, no twins above 25%');
process.exitCode = bad ? 1 : 0;
